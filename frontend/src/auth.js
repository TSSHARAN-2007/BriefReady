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
    throw new Error(data?.msg || data?.message || data?.error_description || data?.error || 'Supabase request failed.')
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
    recovery: Boolean(data.recovery),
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
    recovery: fragment.get('type') === 'recovery',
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

export async function verifySignup(email, token) {
  const data = await requestSupabase('/auth/v1/verify', { body: { email, token: token.trim(), type: 'signup' } })
  const session = storeSession(data)
  if (!session) throw new Error('The code was accepted but no session was returned. Please sign in.')
  return session
}

export function resendSignupOtp(email) {
  return requestSupabase('/auth/v1/resend', { body: { email, type: 'signup' } })
}

export async function signIn(email, password) {
  const data = await requestSupabase('/auth/v1/token?grant_type=password', {
    body: { email, password },
  })
  const session = storeSession(data)
  if (!session) throw new Error('Sign-in did not return a session. Check your email verification and try again.')
  return session
}

export function requestPasswordReset(email) {
  const redirectTo = encodeURIComponent(window.location.origin)
  return requestSupabase(`/auth/v1/recover?redirect_to=${redirectTo}`, { body: { email } })
}

export async function updatePassword(session, password) {
  const data = await requestSupabase('/auth/v1/user', { method: 'PUT', body: { password }, accessToken: session?.access_token })
  const next = { ...session, user: data, recovery: false }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
  return next
}

async function requestWorkspace(path, session, body) {
  const validSession = await getValidSession(session)
  if (!validSession) throw new Error('Sign in to use an organization workspace.')
  return requestSupabase(path, { body, accessToken: validSession.access_token })
}

export async function createOrganization(session, name) {
  const result = await requestWorkspace('/rest/v1/rpc/create_organization', session, { p_name: name })
  const organization = Array.isArray(result) ? result[0] : result
  if (!organization?.invite_code) throw new Error('Organization was created but no join code was returned.')
  return organization
}

export async function sendOrganizationCode(session, organization) {
  return requestWorkspace('/functions/v1/send-org-code', session, {
    email: session?.user?.email,
    organization_name: organization.organization_name,
    code: organization.invite_code,
  })
}

export async function joinOrganization(session, code) {
  const result = await requestWorkspace('/rest/v1/rpc/join_organization', session, { p_code: code })
  return Array.isArray(result) ? result[0] : result
}

export function listOrganizations(session) {
  return requestWorkspace('/rest/v1/rpc/my_organizations', session, {})
}

export function listProjects(session, organizationId = null) {
  return requestWorkspace('/rest/v1/rpc/my_projects', session, { p_organization_id: organizationId })
}

export async function createProject(session, organizationId, name) {
  return requestWorkspace('/rest/v1/rpc/create_project', session, { p_organization_id: organizationId, p_name: name })
}

export async function renameProject(session, projectId, name) {
  return requestWorkspace('/rest/v1/rpc/rename_project', session, { p_project_id: projectId, p_name: name })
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

export function listSavedAnalyses(session, projectId = null) {
  const projectFilter = projectId ? `&project_id=eq.${encodeURIComponent(projectId)}` : '&project_id=is.null'
  return requestMemory(`?select=analysis_id,user_id,title,analysis,chat_messages,project_id,created_at,updated_at${projectFilter}&order=updated_at.desc&limit=50`, session)
}

export function saveAnalysis(session, analysis, chatMessages, projectId = null) {
  const title = analysis.raw_request.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled analysis'
  return requestWorkspace('/rest/v1/rpc/save_project_analysis', session, {
    p_analysis_id: analysis.analysis_id,
    p_title: title,
    p_analysis: analysis,
    p_chat_messages: chatMessages,
    p_project_id: projectId,
  })
}

export function deleteSavedAnalysis(session, analysisId) {
  return requestMemory(`?analysis_id=eq.${encodeURIComponent(analysisId)}`, session, { method: 'DELETE' })
}

