import { useEffect, useRef, useState } from 'react'
import { Download, FileUp, MessageSquare, RotateCcw, Send } from 'lucide-react'
import {
  isReviewPackage,
  mergeReviewComments,
  readReviewComments,
  REVIEW_PACKAGE_FORMAT,
  writeReviewComments,
} from '../reviews'

const SECTIONS = ['General', 'Overview', 'Objectives', 'Scope', 'Timeline', 'Budget', 'Stakeholders', 'Technical preferences', 'Deliverables']

export default function ReviewPanel({ analysis }) {
  const [comments, setComments] = useState(() => readReviewComments(analysis.analysis_id))
  const [name, setName] = useState('')
  const [section, setSection] = useState('General')
  const [draft, setDraft] = useState('')
  const [message, setMessage] = useState('')
  const importRef = useRef(null)

  useEffect(() => {
    setComments(readReviewComments(analysis.analysis_id))
    setMessage('')
  }, [analysis.analysis_id])

  const persist = (next) => {
    setComments(next)
    try {
      writeReviewComments(analysis.analysis_id, next)
      setMessage('Review comments saved on this device.')
    } catch {
      setMessage('Browser storage is unavailable. Export your review package to keep a copy.')
    }
  }

  const addComment = (event) => {
    event.preventDefault()
    const comment = draft.trim()
    if (!comment) return
    persist([...comments, {
      id: `review-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: name.trim() || 'Reviewer',
      section,
      comment,
      resolved: false,
      createdAt: new Date().toISOString(),
    }])
    setDraft('')
  }

  const toggleResolved = (id) => persist(comments.map((item) => item.id === id ? { ...item, resolved: !item.resolved, updatedAt: new Date().toISOString() } : item))

  const exportPackage = () => {
    const data = {
      format: REVIEW_PACKAGE_FORMAT,
      exported_at: new Date().toISOString(),
      instructions: 'Share this file with teammates using your preferred channel. Reviewers can import it, add comments, and export an updated file for you to import.',
      analysis,
      comments,
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `briefready-review-${analysis.analysis_id}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage('Review package exported. Send it to your teammate, then import their updated package here.')
  }

  const importFeedback = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!isReviewPackage(data)) throw new Error('This is not a valid BriefReady review package.')
      if (data.analysis.analysis_id !== analysis.analysis_id) throw new Error('This review package belongs to a different brief.')
      persist(mergeReviewComments(comments, data.comments))
      setMessage(`Imported ${data.comments.length} review comment(s).`)
    } catch (error) {
      setMessage(error.message || 'Could not import this review package.')
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-[#141418] p-4" aria-labelledby="team-review-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="team-review-heading" className="flex items-center gap-2 text-sm font-bold text-white"><MessageSquare className="h-4 w-4 text-[#E0A33A]" /> Team review</h3>
          <p className="mt-1 max-w-2xl text-[11px] text-zinc-400">Add section notes, then export a review package for teammates. Import their updated package to merge comments back into this brief.</p>
        </div>
        <button type="button" onClick={exportPackage} className="flex items-center gap-1.5 rounded-xl border border-[#E0A33A]/40 bg-[#E0A33A]/10 px-3 py-1.5 text-xs font-semibold text-[#F5C56B]"><Download className="h-3.5 w-3.5" /> Export review package</button>
      </div>

      <input ref={importRef} className="sr-only" type="file" accept=".json,application/json" onChange={importFeedback} aria-label="Import teammate review package" />
      <button type="button" onClick={() => importRef.current?.click()} className="mt-3 flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0e0e12] px-3 py-1.5 text-xs text-zinc-300 hover:border-[#E0A33A]/40"><FileUp className="h-3.5 w-3.5" /> Import teammate feedback</button>

      <form onSubmit={addComment} className="mt-4 grid gap-2 md:grid-cols-[1fr_180px]">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Reviewer name (optional)" aria-label="Reviewer name" className="rounded-xl border border-white/10 bg-[#0e0e12] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#E0A33A] focus:outline-none" />
        <select value={section} onChange={(event) => setSection(event.target.value)} aria-label="Review section" className="rounded-xl border border-white/10 bg-[#0e0e12] px-3 py-2 text-xs text-white focus:border-[#E0A33A] focus:outline-none">{SECTIONS.map((item) => <option key={item}>{item}</option>)}</select>
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} required rows={3} placeholder="Add a question, suggestion, or approval note…" aria-label="Review comment" className="md:col-span-2 rounded-xl border border-white/10 bg-[#0e0e12] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:border-[#E0A33A] focus:outline-none" />
        <button type="submit" disabled={!draft.trim()} className="md:col-span-2 ml-auto flex items-center gap-1.5 rounded-xl bg-[#E0A33A] px-3 py-2 text-xs font-bold text-[#0b0b0d] disabled:opacity-50"><Send className="h-3.5 w-3.5" /> Add comment</button>
      </form>

      {message && <p role="status" className="mt-3 text-xs text-zinc-400">{message}</p>}
      <ul className="mt-4 space-y-2">
        {comments.map((item) => <li key={item.id} className="rounded-xl border border-white/8 bg-[#0d0d10] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-400"><strong className="text-white">{item.author || 'Reviewer'}</strong> · {item.section} · {new Date(item.createdAt).toLocaleString()}</span>
            <button type="button" onClick={() => toggleResolved(item.id)} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] ${item.resolved ? 'text-emerald-300' : 'text-zinc-400 hover:text-white'}`}><RotateCcw className="h-3 w-3" />{item.resolved ? 'Reopen' : 'Resolve'}</button>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-zinc-200">{item.comment}</p>
        </li>)}
        {comments.length === 0 && <li className="py-3 text-center text-xs text-zinc-500">No review comments yet.</li>}
      </ul>
    </section>
  )
}
