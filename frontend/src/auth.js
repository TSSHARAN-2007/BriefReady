const SESSION_KEY = 'briefready.auth.session'

let configPromise

async function getConfig() {
  if (!configPromise) {
    configPromise = fetch('/api/supabase-config').then(async (response) => {
      if (!response.ok) throw new Error('Could not load Supabase configuration.')
      const config = await response.json()
      if (!config.url || !config.publishable_key) {
        throw new Error('Login is not configured yet. Add the Supabase URL and publishable key to backend/.env.')
      }
      return config
    })
  }
  return configPromise
}

async function requestSupabase(path, { method = 'POST', body, accessToken } = {}) {
  const config = await getConfig()
  const response = await fetch(`${config.url}${path}`, {
    method,
    headers: {
      apikey: config.publishable_key,
      Authorization: `Bearer ${accessToken || config.publishable_key}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.msg || data?.message || data?.error_description || 'Supabase request failed.')
  }
  return data
}

function storeSession(data) {
  if (!data?.access_token || !data?.refresh_token) return null
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user,
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

export function getStoredSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null')
    if (session?.access_token && session?.refresh_token) return session
  } catch {
    // Discard a malformed or expired browser session.
  }
  sessionStorage.removeItem(SESSION_KEY)
  return null
}

export function consumeAuthRedirect() {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const accessToken = fragment.get('access_token')
  const refreshToken = fragment.get('refresh_token')
  if (!accessToken || !refreshToken) return null
  const session = storeSession({
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_in: Number(fragment.get('expires_in') || 3600),
    user: null,
  })
  window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`)
  return session
}

export async function signUp(email, password) {
  const redirectTo = encodeURIComponent(window.location.origin)
  const data = await requestSupabase(`/auth/v1/signup?redirect_to=${redirectTo}`, {
    body: { email, password },
  })
  return { ...data, session: storeSession(data) }
}

export async function signIn(email, password) {
  const data = await requestSupabase('/auth/v1/token?grant_type=password', {
    body: { email, password },
  })
  const session = storeSession(data)
  if (!session) throw new Error('Sign-in did not return a session. Check your email verification and try again.')
  return session
}

export async function getValidSession(existing = getStoredSession()) {
  if (!existing) return null
  if (existing.expires_at > Math.floor(Date.now() / 1000) + 60) return existing
  try {
    const data = await requestSupabase('/auth/v1/token?grant_type=refresh_token', {
      body: { refresh_token: existing.refresh_token },
    })
    return storeSession(data)
  } catch (error) {
    sessionStorage.removeItem(SESSION_KEY)
    throw error
  }
}

export async function getCurrentUser(session) {
  const validSession = await getValidSession(session)
  if (!validSession) return null
  const user = await requestSupabase('/auth/v1/user', {
    method: 'GET',
    accessToken: validSession.access_token,
  })
  const refreshedSession = { ...validSession, user }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(refreshedSession))
  return refreshedSession
}

export async function signOut(session) {
  try {
    if (session?.access_token) {
      await requestSupabase('/auth/v1/logout', { accessToken: session.access_token })
    }
  } finally {
    sessionStorage.removeItem(SESSION_KEY)
  }
}

async function requestMemory(path, session, { method = 'GET', body } = {}) {
  const validSession = await getValidSession(session)
  if (!validSession) throw new Error('Sign in to access saved memory.')
  const config = await getConfig()
  const response = await fetch(`${config.url}/rest/v1/saved_analyses${path}`, {
    method,
    headers: {
      apikey: config.publishable_key,
      Authorization: `Bearer ${validSession.access_token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(method === 'POST' ? { Prefer: 'resolution=merge-duplicates,return=minimal' } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message || 'Could not access saved memory.')
  }
  if (response.status === 204) return []
  return response.json()
}

export function listSavedAnalyses(session) {
  return requestMemory('?select=analysis_id,title,analysis,chat_messages,created_at,updated_at&order=updated_at.desc&limit=50', session)
}

export function saveAnalysis(session, analysis, chatMessages) {
  const title = analysis.raw_request.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled analysis'
  return requestMemory('?on_conflict=analysis_id', session, {
    method: 'POST',
    body: {
      analysis_id: analysis.analysis_id,
      title,
      analysis,
      chat_messages: chatMessages,
      updated_at: new Date().toISOString(),
    },
  })
}

export function deleteSavedAnalysis(session, analysisId) {
  return requestMemory(`?analysis_id=eq.${encodeURIComponent(analysisId)}`, session, { method: 'DELETE' })
}
