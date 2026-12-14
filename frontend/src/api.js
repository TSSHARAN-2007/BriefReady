const API_BASE = ''

async function request(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { ...(isFormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const err = await res.json()
      detail = err.detail || detail
    } catch {
      // ignore json parse error
    }
    throw new Error(detail)
  }
  return res.json()
}

export const api = {
  health: () => request('/api/health'),
  samples: () => request('/api/samples'),
  analyze: (payload) =>
    request('/api/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  applyMcqs: (payload) =>
    request('/api/mcq-apply', { method: 'POST', body: JSON.stringify(payload) }),
  chat: (payload) =>
    request('/api/chat', { method: 'POST', body: JSON.stringify(payload) }),
  helpChat: (payload) =>
    request('/api/help-chat', { method: 'POST', body: JSON.stringify(payload) }),
  applySuggestion: (payload) =>
    request('/api/apply-suggestion', { method: 'POST', body: JSON.stringify(payload) }),
  rewriteQuestions: (payload) =>
    request('/api/rewrite-questions', { method: 'POST', body: JSON.stringify(payload) }),
  extractDocument: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/api/extract-document', { method: 'POST', body: form })
  },
}

