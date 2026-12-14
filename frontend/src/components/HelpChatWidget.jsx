import { useState } from 'react'
import { Bot, Loader2, Send, X } from 'lucide-react'
import { api } from '../api'

export default function HelpChatWidget({ analysis }) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const send = async (event) => {
    event.preventDefault()
    const text = question.trim()
    if (!text || busy) return
    setQuestion('')
    setError('')
    setMessages((items) => [...items, { role: 'user', content: text }])
    setBusy(true)
    try {
      const context = analysis ? JSON.stringify({
        project_type: analysis.project_type,
        original_request: analysis.raw_request,
        brief: analysis.brief,
        requirements: analysis.requirements,
      }) : ''
      const response = await api.helpChat({ question: text, project_context: context })
      setMessages((items) => [...items, { role: 'assistant', content: response.reply }])
    } catch (err) {
      setError(err.message || 'Could not reach the Gemini assistant. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && <section className="flex h-[min(560px,75vh)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#00e5cc]/30 bg-[#101518] shadow-2xl shadow-black/60" aria-label="BriefReady Gemini help chat">
        <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2"><span className="relative grid h-9 w-9 place-items-center rounded-xl bg-[#00e5cc]/10 text-[#00e5cc]"><Bot className="h-5 w-5" /><b className="absolute -right-0.5 -top-1 text-xs">/</b></span><span><strong className="block text-sm text-white">BriefReady assistant</strong><small className="text-[10px] text-zinc-400">Gemini · project and site help</small></span></div>
          <button type="button" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close help chat"><X className="h-4 w-4" /></button>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
          {messages.length === 0 && <p className="rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-zinc-300">Ask me about your current project brief or how to use BriefReady.</p>}
          {messages.map((message, i) => <div key={`${i}-${message.role}`} className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-3 py-2 text-xs leading-relaxed ${message.role === 'user' ? 'ml-auto bg-[#00e5cc]/15 text-white' : 'bg-white/5 text-zinc-200'}`}>{message.content}</div>)}
          {busy && <div className="flex items-center gap-2 text-xs text-zinc-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Asking Gemini…</div>}
          {error && <p role="alert" className="rounded-lg bg-rose-500/10 p-2 text-[11px] text-rose-200">{error}</p>}
        </div>
        <form onSubmit={send} className="flex gap-2 border-t border-white/10 p-3">
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question…" aria-label="Ask the BriefReady assistant" maxLength={2000} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white outline-none focus:border-[#00e5cc]/50" />
          <button type="submit" disabled={!question.trim() || busy} aria-label="Send question" className="rounded-xl bg-[#00e5cc] px-3 text-[#07100f] disabled:opacity-40"><Send className="h-4 w-4" /></button>
        </form>
      </section>}
      <button type="button" onClick={() => setOpen((value) => !value)} className="relative grid h-14 w-14 place-items-center rounded-full border border-[#00e5cc]/40 bg-[#101a1c] text-[#00e5cc] shadow-lg shadow-black/40 transition hover:scale-105" aria-label={open ? 'Close help chat' : 'Open Gemini help chat'} aria-expanded={open}>
        {open ? <X className="h-6 w-6" /> : <><Bot className="h-7 w-7" /><b className="absolute right-3 top-1 text-lg leading-none">/</b></>}
      </button>
    </div>
  )
}

