import { useState } from 'react'
import { Clock3, Loader2, Trash2, X } from 'lucide-react'

export default function SavedMemoryPanel({ items, loading, error, onClose, onLoad, onDelete }) {
  const [deletingId, setDeletingId] = useState('')

  const remove = async (event, id) => {
    event.stopPropagation()
    setDeletingId(id)
    try {
      await onDelete(id)
    } finally {
      setDeletingId('')
    }
  }

  return (
    <div className="fixed inset-0 z-[65] flex justify-end bg-black/65 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#101014] shadow-2xl shadow-black/60">
        <header className="flex items-start justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-white">Saved memory</h2>
            <p className="mt-1 text-[11px] text-zinc-400">Your briefs and briefs shared in the selected project.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Close saved memory"><X className="h-4 w-4" /></button>
        </header>

        {error && <p role="alert" className="mx-4 mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400"><Loader2 className="h-4 w-4 animate-spin" />Loading saved briefs…</div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 px-5 py-8 text-center">
              <p className="text-sm font-bold text-white">No saved briefs yet</p>
              <p className="mt-1 text-xs text-zinc-400">Run an analysis while signed in and it will appear here.</p>
            </div>
          ) : items.map((item) => (
            <article key={item.analysis_id} className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#17171c] p-3 transition hover:border-[#E0A33A]/35">
              <button type="button" onClick={() => onLoad(item)} className="min-w-0 flex-1 text-left">
                <p className="line-clamp-2 text-xs font-semibold text-white">{item.title}</p>
                <span className="mt-2 flex items-center gap-1 text-[10px] text-zinc-500"><Clock3 className="h-3 w-3" />{item.project_id ? 'Team project · ' : 'Private · '}{new Date(item.updated_at || item.created_at).toLocaleString()}</span>
              </button>
              {item.can_delete && <button type="button" onClick={(event) => remove(event, item.analysis_id)} disabled={deletingId === item.analysis_id} className="rounded-lg p-2 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50" aria-label="Delete saved brief">
                {deletingId === item.analysis_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>}
            </article>
          ))}
        </div>
      </aside>
    </div>
  )
}

