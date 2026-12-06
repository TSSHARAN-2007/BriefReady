import { motion } from 'framer-motion'
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Quote,
  Users,
  XCircle,
} from 'lucide-react'

const COLUMNS = [
  {
    key: 'confirmed',
    title: 'CONFIRMED',
    subtitle: 'Well understood & agreed',
    icon: CheckCircle2,
    border: 'border-emerald-500/35',
    bg: 'bg-emerald-500/7',
    badge: 'bg-emerald-500/20 text-emerald-300',
    headerText: 'text-emerald-400',
  },
  {
    key: 'unclear',
    title: 'UNCLEAR',
    subtitle: 'Needs context or clarification',
    icon: HelpCircle,
    border: 'border-amber-500/35',
    bg: 'bg-amber-500/7',
    badge: 'bg-amber-500/20 text-amber-300',
    headerText: 'text-amber-400',
  },
  {
    key: 'missing',
    title: 'MISSING',
    subtitle: 'Not captured or defined',
    icon: XCircle,
    border: 'border-rose-500/35',
    bg: 'bg-rose-500/7',
    badge: 'bg-rose-500/20 text-rose-300',
    headerText: 'text-rose-400',
  },
]

export default function RequirementBoard({
  analysis,
  onHoverQuote,
  onJumpToQA,
}) {
  const grouped = {
    confirmed: analysis.requirements.filter((r) => r.status === 'confirmed'),
    unclear: analysis.requirements.filter((r) => r.status === 'unclear'),
    missing: analysis.requirements.filter((r) => r.status === 'missing'),
  }

  return (
    <div className="space-y-5">
      {/* Contradiction Review Alerts (Slide 4 & 7) */}
      {analysis.contradictions?.length > 0 && (
        <div className="space-y-2.5">
          {analysis.contradictions.map((alert) => (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-2xl border p-4 ${
                alert.severity === 'critical'
                  ? 'border-rose-500/50 bg-rose-500/10'
                  : 'border-amber-500/45 bg-amber-500/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertOctagon
                    className={`h-5 w-5 ${
                      alert.severity === 'critical'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Review Alert · {alert.title}
                  </span>
                </div>
                <span className="rounded-full bg-black/35 px-2.5 py-0.5 font-mono text-[10px] uppercase text-rose-200">
                  {alert.severity}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-200">
                {alert.summary}
              </p>
              {alert.conflicting_quotes?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {alert.conflicting_quotes.map((q, idx) => (
                    <span
                      key={idx}
                      onMouseEnter={() => onHoverQuote(q)}
                      onMouseLeave={() => onHoverQuote(null)}
                      className="cursor-pointer rounded-md border border-white/15 bg-black/35 px-2 py-0.5 font-mono text-[10px] text-amber-200 transition hover:border-[#E0A33A]"
                    >
                      “{q}”
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-zinc-300">
                <span>
                  <strong className="text-[#E0A33A]">Recommendation:</strong>{' '}
                  {alert.recommendation}
                </span>
                <button
                  onClick={onJumpToQA}
                  className="shrink-0 rounded-lg bg-[#E0A33A]/20 px-2.5 py-1 text-[11px] font-semibold text-[#F5C56B] transition hover:bg-[#E0A33A]/35"
                >
                  Resolve in Q&A →
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Requirement Board: CONFIRMED / UNCLEAR / MISSING (Slide 7) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const Icon = col.icon
          const items = grouped[col.key]
          return (
            <div
              key={col.key}
              className={`flex flex-col rounded-2xl border ${col.border} ${col.bg} p-3.5`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className={`flex items-center gap-1.5 text-xs font-extrabold tracking-wide ${col.headerText}`}>
                    <Icon className="h-4 w-4" />
                    <span>{col.title}</span>
                  </div>
                  <p className="text-[10px] text-zinc-400">{col.subtitle}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${col.badge}`}>
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[11px] text-zinc-500">
                    No items in this column
                  </div>
                ) : (
                  items.map((item, idx) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      onMouseEnter={() => item.quote && onHoverQuote(item.quote)}
                      onMouseLeave={() => onHoverQuote(null)}
                      className="group rounded-xl border border-white/10 bg-[#121216]/95 p-3 transition hover:border-[#E0A33A]/50 hover:bg-[#17171d]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-white">
                          {item.title}
                        </h4>
                        <span className="shrink-0 rounded bg-white/6 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-400">
                          {item.category}
                        </span>
                      </div>

                      {item.quote && (
                        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-[#E0A33A]/20 bg-[#E0A33A]/8 px-2 py-1.5 text-[11px] text-[#F7CF7C]">
                          <Quote className="mt-0.5 h-3 w-3 shrink-0 opacity-80" />
                          <span className="italic">“{item.quote}”</span>
                        </div>
                      )}

                      <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                        {item.rationale}
                      </p>

                      {item.vague_terms?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.vague_terms.map((vt) => (
                            <span
                              key={vt}
                              className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300"
                            >
                              vague: {vt}
                            </span>
                          ))}
                        </div>
                      )}

                      {item.status !== 'confirmed' && (() => {
                        const linkedQuestions = (analysis.adaptive_mcqs || []).filter(
                          (mcq) => mcq.requirement_id === item.id,
                        )
                        return linkedQuestions.length > 0 ? (
                          <button
                            type="button"
                            onClick={onJumpToQA}
                            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E0A33A]/35 bg-[#E0A33A]/10 px-3 py-2 text-[11px] font-semibold text-[#F6C873] transition hover:bg-[#E0A33A]/20"
                          >
                            Answer {linkedQuestions.length} question{linkedQuestions.length === 1 ? '' : 's'} to confirm
                          </button>
                        ) : null
                      })()}
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Stakeholder Alignment & Vague Terms Detail */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            <Users className="h-4 w-4" />
            <span>Stakeholder Alignment & Ownership</span>
          </div>
          <div className="space-y-2.5">
            {analysis.stakeholder_review?.map((st, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-xl border border-white/8 bg-[#0e0e12] p-3"
              >
                <div>
                  <div className="text-xs font-semibold text-white">
                    {st.role}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    {st.notes}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    st.status === 'confirmed'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : st.status === 'unclear'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {st.owner}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            <AlertTriangle className="h-4 w-4" />
            <span>Vague Wording Clarifications</span>
          </div>
          <div className="space-y-2.5">
            {analysis.vague_terms?.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No ambiguous terms detected.
              </p>
            ) : (
              analysis.vague_terms.map((v, idx) => (
                <div
                  key={`${v.term}-${idx}`}
                  onMouseEnter={() => onHoverQuote(v.term)}
                  onMouseLeave={() => onHoverQuote(null)}
                  className="rounded-xl border border-white/8 bg-[#0e0e12] p-3 transition hover:border-amber-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-amber-300">
                      “{v.term}”
                    </span>
                    <span className="text-[10px] text-zinc-500">Ambiguous</span>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    {v.why_ambiguous}
                  </p>
                  <p className="mt-1.5 text-[11px] text-emerald-300/90">
                    Ask: {v.suggested_clarification}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
