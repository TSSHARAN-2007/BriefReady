import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Copy, Loader2, Mail, MessageSquare, Sparkles } from 'lucide-react'

export default function ClientQuestionsPanel({
  analysis,
  onRewriteQuestions,
}) {
  const [channel, setChannel] = useState('email')
  const [formattedMsg, setFormattedMsg] = useState('')
  const [engineUsed, setEngineUsed] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedList, setCopiedList] = useState(false)
  const [copiedMsg, setCopiedMsg] = useState(false)

  const handleCopyPlainList = async () => {
    const text = analysis.client_questions
      .map((q, idx) => `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`)
      .join('\n')
    await navigator.clipboard.writeText(text)
    setCopiedList(true)
    setTimeout(() => setCopiedList(false), 1800)
  }

  const handleFormatChannel = async (targetChannel) => {
    setChannel(targetChannel)
    setLoading(true)
    try {
      const res = await onRewriteQuestions(targetChannel)
      setFormattedMsg(res.formatted_message)
      setEngineUsed(res.engine_used)
    } finally {
      setLoading(false)
    }
  }

  const handleCopyFormatted = async () => {
    if (!formattedMsg) return
    await navigator.clipboard.writeText(formattedMsg)
    setCopiedMsg(true)
    setTimeout(() => setCopiedMsg(false), 1800)
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Prioritised Questions List */}
      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Prioritised Client Questions
            </h3>
            <p className="text-[11px] text-zinc-400">
              Short, high-impact questions ranked by delivery risk.
            </p>
          </div>
          <button
            onClick={handleCopyPlainList}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#E0A33A]"
          >
            {copiedList ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#E0A33A]" />
            )}
            {copiedList ? 'Copied!' : 'Copy Questions'}
          </button>
        </div>

        <div className="space-y-2.5">
          {analysis.client_questions?.map((q, idx) => (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="rounded-2xl border border-white/10 bg-[#141418] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold text-zinc-400">
                  Q{idx + 1} · {q.target_field}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    q.priority === 'critical'
                      ? 'bg-rose-500/20 text-rose-300'
                      : q.priority === 'high'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-zinc-700/60 text-zinc-300'
                  }`}
                >
                  {q.priority}
                </span>
              </div>
              <p className="mt-2 text-xs font-semibold leading-relaxed text-white">
                {q.question}
              </p>
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Why it matters: {q.reason}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Ready-to-Send Client Message Generator */}
      <div className="lg:col-span-6 flex flex-col rounded-2xl border border-[#E0A33A]/25 bg-[#141418] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
              <Sparkles className="h-4 w-4 text-[#E0A33A]" />
              Ready-to-Send Client Draft
            </h3>
            <p className="text-[11px] text-zinc-400">
              Generate a client-friendly message with Gemini.
            </p>
          </div>
          {engineUsed && (
            <span className="rounded-md border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              {engineUsed}
            </span>
          )}
        </div>

        <div className="mt-3 flex gap-2">
          {[
            { id: 'email', label: 'Email', icon: Mail },
            { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
            { id: 'slack', label: 'Slack', icon: MessageSquare },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => handleFormatChannel(id)}
              disabled={loading}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                channel === id && formattedMsg
                  ? 'border-[#E0A33A] bg-[#E0A33A]/15 text-[#F6C873]'
                  : 'border-white/10 bg-[#0d0d10] text-zinc-300 hover:border-[#E0A33A]/40'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex-1">
          {loading ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-white/8 bg-[#0c0c0f]">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#E0A33A]" />
                Formatting {channel} message...
              </div>
            </div>
          ) : formattedMsg ? (
            <textarea
              rows={11}
              value={formattedMsg}
              onChange={(e) => setFormattedMsg(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] p-3.5 text-xs leading-relaxed text-zinc-100 focus:border-[#E0A33A] focus:outline-none"
            />
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#0c0c0f] p-6 text-center">
              <p className="text-xs font-medium text-zinc-300">
                Pick <strong className="text-[#E0A33A]">Email</strong>,{' '}
                <strong className="text-[#E0A33A]">WhatsApp</strong>, or{' '}
                <strong className="text-[#E0A33A]">Slack</strong> above to generate a client-ready follow-up message.
              </p>
            </div>
          )}
        </div>

        {formattedMsg && (
          <div className="mt-3 flex justify-end">
            <button
              onClick={handleCopyFormatted}
              className="flex items-center gap-1.5 rounded-xl bg-[#E0A33A] px-4 py-2 text-xs font-bold text-[#0b0b0d] transition hover:bg-[#f2bd5c]"
            >
              {copiedMsg ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedMsg ? 'Copied Draft!' : 'Copy Client Message'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
