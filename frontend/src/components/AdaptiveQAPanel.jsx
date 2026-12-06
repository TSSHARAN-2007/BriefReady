import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
  User,
  Zap,
} from 'lucide-react'

const QUICK_PROMPTS = [
  'What are the top 3 risks in this request?',
  'Budget is ₹85,000 and launch timeline is 5 weeks.',
  'Use responsive web for v1, no native mobile app yet.',
  'Draft a polite pushback for any unrealistic deadline.',
]

export default function AdaptiveQAPanel({
  analysis,
  onApplyMcqs,
  isApplyingMcq,
  chatMessages,
  onSendChat,
  isChatting,
  onApplySuggestion,
  appliedSuggestionIds,
}) {
  const [draftSelections, setDraftSelections] = useState({})
  const [customInputs, setCustomInputs] = useState({})
  const [chatInput, setChatInput] = useState('')

  const selectOption = (mcqId, option) => {
    setDraftSelections((prev) => ({ ...prev, [mcqId]: option }))
  }

  const pendingAnswers = Object.entries(draftSelections)
    .map(([mcq_id, selected]) => ({
      mcq_id,
      selected_option:
        selected === '__custom__' ? (customInputs[mcq_id] || '').trim() : selected,
    }))
    .filter((a) => a.selected_option.length > 0)

  const handleApplyAll = async () => {
    if (pendingAnswers.length === 0) return
    await onApplyMcqs(pendingAnswers)
    setDraftSelections({})
  }

  const handleChatSubmit = async (e) => {
    e.preventDefault()
    const trimmed = chatInput.trim()
    if (!trimmed || isChatting) return
    setChatInput('')
    await onSendChat(trimmed)
  }

  return (
    <div className="space-y-5">
      {/* Adaptive MCQs (Matching Slide 6) */}
      <div className="xl:col-span-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">
              Adaptive Discovery MCQs
            </h3>
            <p className="text-[11px] text-zinc-400">
              Select confirmed decisions to promote items & update your Readiness Score.
            </p>
          </div>
          <AnimatePresence>
            {pendingAnswers.length > 0 && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={handleApplyAll}
                disabled={isApplyingMcq}
                className="flex items-center gap-1.5 rounded-xl bg-[#E0A33A] px-3.5 py-2 text-xs font-bold text-[#0b0b0d] shadow-lg shadow-[#E0A33A]/20 transition hover:bg-[#f2bd5c] disabled:opacity-60"
              >
                {isApplyingMcq ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Apply ({pendingAnswers.length})
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <div className="space-y-3">
          {analysis.adaptive_mcqs?.map((mcq, idx) => {
            const currentSelection =
              draftSelections[mcq.id] ?? mcq.answered_value ?? null
            const isConfirmed = Boolean(mcq.answered_value)

            return (
              <motion.div
                key={mcq.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`rounded-2xl border p-4 transition ${
                  isConfirmed
                    ? 'border-emerald-500/35 bg-emerald-500/6'
                    : 'border-[#E0A33A]/25 bg-[#141418]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {mcq.question}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] uppercase ${
                      isConfirmed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : mcq.priority === 'critical'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-[#E0A33A]/20 text-[#F5C56B]'
                    }`}
                  >
                    {isConfirmed ? 'Confirmed' : mcq.priority}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-400">
                  {mcq.why_it_matters}
                </p>
                {mcq.requirement_id && (
                  <p className="mt-2 rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] text-zinc-300">
                    Resolves: <strong className="text-white">{analysis.requirements.find((r) => r.id === mcq.requirement_id)?.title || 'an open requirement'}</strong>
                  </p>
                )}

                <div className="mt-3 space-y-1.5">
                  {mcq.options.map((opt) => {
                    const selected = currentSelection === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => selectOption(mcq.id, opt)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          selected
                            ? 'border-[#E0A33A] bg-[#E0A33A]/15 font-semibold text-white shadow-sm shadow-[#E0A33A]/10'
                            : 'border-white/10 bg-[#0e0e12] text-zinc-300 hover:border-[#E0A33A]/40 hover:bg-white/5'
                        }`}
                      >
                        <span>{opt}</span>
                        {selected && (
                          <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="flex h-4 w-4 items-center justify-center rounded-full bg-[#E0A33A] text-[#0b0b0d]"
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </motion.span>
                        )}
                      </button>
                    )
                  })}

                  {mcq.allow_custom && (
                    <div className="pt-1">
                      <div
                        className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition ${
                          currentSelection === '__custom__'
                            ? 'border-[#E0A33A] bg-[#E0A33A]/10'
                            : 'border-white/10 bg-[#0e0e12]'
                        }`}
                      >
                        <input
                          type="text"
                          value={customInputs[mcq.id] || ''}
                          onFocus={() => selectOption(mcq.id, '__custom__')}
                          onChange={(e) => {
                            selectOption(mcq.id, '__custom__')
                            setCustomInputs((prev) => ({
                              ...prev,
                              [mcq.id]: e.target.value,
                            }))
                          }}
                          placeholder="Other / type custom client answer..."
                          className="w-full bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Optional conversation stays available without competing with the main questions */}
      <details className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
        <summary className="cursor-pointer px-4 py-3 text-xs font-semibold text-zinc-200 marker:text-[#E0A33A]">
          Optional: ask the AI assistant a follow-up
        </summary>
        <div className="flex h-[620px] flex-col overflow-hidden border-t border-white/10">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#101014] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E0A33A]/35 bg-[#E0A33A]/15 text-[#E0A33A]">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">
                AI Business Analyst Conversation
              </h3>
              <p className="text-[10px] text-zinc-400">
                Engine: Gemini 3.5 Flash-Lite
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full border border-[#E0A33A]/30 bg-[#E0A33A]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5C56B]">
            <Zap className="h-3 w-3" />
            {analysis.conversation_engine}
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {chatMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <Sparkles className="mb-2.5 h-8 w-8 text-[#E0A33A]/80" />
              <p className="text-xs font-semibold text-white">
                Clarify requirements conversationally
              </p>
              <p className="mt-1 max-w-sm text-[11px] text-zinc-400">
                Share client replies (budget, dates, tech choices) or ask for risk advice. When you confirm a detail, I’ll offer a 1-click{' '}
                <strong className="text-[#E0A33A]">Apply to Brief</strong> chip.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    onClick={() => onSendChat(qp)}
                    className="rounded-xl border border-white/10 bg-[#0d0d10] px-2.5 py-1.5 text-[11px] text-zinc-300 transition hover:border-[#E0A33A]/40 hover:text-white"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chatMessages.map((msg, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-2.5 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E0A33A]/15 text-[#E0A33A]">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#E0A33A] text-[#0b0b0d] font-medium'
                      : 'border border-white/10 bg-[#0e0e12] text-zinc-200'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {msg.engine && msg.role === 'assistant' && (
                    <div className="mt-1.5 flex items-center gap-2 font-mono text-[9px] text-zinc-500">
                      <span>{msg.engine}</span>
                      {msg.latency_ms ? <span>· {msg.latency_ms}ms</span> : null}
                    </div>
                  )}

                  {msg.suggested_updates?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                      {msg.suggested_updates.map((sug) => {
                        const alreadyApplied = appliedSuggestionIds.has(sug.id)
                        return (
                          <button
                            key={sug.id}
                            disabled={alreadyApplied}
                            onClick={() => onApplySuggestion(sug)}
                            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              alreadyApplied
                                ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                : 'border border-[#E0A33A]/40 bg-[#E0A33A]/15 text-[#F6C873] hover:bg-[#E0A33A] hover:text-[#0b0b0d]'
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            {alreadyApplied ? `Applied: ${sug.label}` : sug.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-zinc-200">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </motion.div>
            ))
          )}

          {isChatting && (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E0A33A]" />
              <span>AI Business Analyst is thinking...</span>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleChatSubmit}
          className="border-t border-white/10 bg-[#101014] p-3"
        >
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-1.5 focus-within:border-[#E0A33A]">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Reply with client details or ask BriefReady AI..."
              className="w-full bg-transparent py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || isChatting}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E0A33A] text-[#0b0b0d] transition hover:bg-[#f2bd5c] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
        </div>
      </details>
    </div>
  )
}
