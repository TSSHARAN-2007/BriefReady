export const REVIEW_PACKAGE_FORMAT = 'briefready-review-v1'

export function reviewStorageKey(analysisId) {
  return `briefready.reviews.${analysisId}`
}

export function readReviewComments(analysisId) {
  try {
    const comments = JSON.parse(localStorage.getItem(reviewStorageKey(analysisId)) || '[]')
    return Array.isArray(comments) ? comments : []
  } catch {
    return []
  }
}

export function writeReviewComments(analysisId, comments) {
  localStorage.setItem(reviewStorageKey(analysisId), JSON.stringify(comments))
}

export function isReviewPackage(value) {
  const analysis = value?.analysis
  const brief = analysis?.brief
  return value?.format === REVIEW_PACKAGE_FORMAT
    && typeof analysis?.analysis_id === 'string'
    && typeof analysis?.raw_request === 'string'
    && typeof analysis?.project_type === 'string'
    && typeof brief?.overview === 'string'
    && Array.isArray(brief?.objectives)
    && Array.isArray(brief?.scope)
    && Array.isArray(brief?.out_of_scope_or_risks)
    && Array.isArray(analysis?.requirements)
    && Array.isArray(analysis?.adaptive_mcqs)
    && Array.isArray(analysis?.deliverables_checklist)
    && Array.isArray(analysis?.client_questions)
    && Array.isArray(value.comments)
}

export function mergeReviewComments(existing, incoming) {
  const byId = new Map(existing.map((comment) => [comment.id, comment]))
  for (const comment of incoming) {
    if (
      comment && typeof comment.id === 'string' && comment.id.length <= 120
      && typeof comment.comment === 'string' && comment.comment.trim().length > 0
      && comment.comment.length <= 4000
    ) {
      const old = byId.get(comment.id)
      const createdAt = typeof comment.createdAt === 'string' && !Number.isNaN(Date.parse(comment.createdAt))
        ? comment.createdAt
        : old?.createdAt || new Date().toISOString()
      byId.set(comment.id, {
        id: comment.id,
        author: typeof comment.author === 'string' ? comment.author.slice(0, 80) : old?.author || 'Reviewer',
        section: typeof comment.section === 'string' ? comment.section.slice(0, 80) : old?.section || 'General',
        comment: comment.comment.trim(),
        resolved: Boolean(comment.resolved),
        createdAt,
        ...(typeof comment.updatedAt === 'string' && !Number.isNaN(Date.parse(comment.updatedAt)) ? { updatedAt: comment.updatedAt } : {}),
      })
    }
  }
  return [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
}
