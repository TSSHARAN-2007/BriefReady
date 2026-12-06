import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, FileText, Quote } from 'lucide-react'

function buildHighlightedSegments(rawText, activeQuote, vagueTerms) {
  const ranges = []

  if (activeQuote) {
    const idx = rawText.toLowerCase().indexOf(activeQuote.toLowerCase())
    if (idx !== -1) {
      ranges.push({
        start: idx,
        end: idx + activeQuote.length,
        type: 'active-quote',
        meta: 'Selected requirement citation',
      })
    }
  }

  for (const v of vagueTerms || []) {
    if (!v.term) continue
    const lowerText = rawText.toLowerCase()
    const lowerTerm = v.term.toLowerCase()
    let searchFrom = 0
    while (searchFrom < lowerText.length) {
      const idx = lowerText.indexOf(lowerTerm, searchFrom)
      if (idx === -1) break
      const overlapsActive = ranges.some(
        (r) => idx < r.end && idx + v.term.length > r.start
      )
      if (!overlapsActive) {
        ranges.push({
          start: idx,
          end: idx + v.term.length,
          type: 'vague',
          meta: v.why_ambiguous,
        })
      }
      searchFrom = idx + v.term.length
    }
  }

  ranges.sort((a, b) => a.start - b.start)

  const segments = []
  let cursor = 0
  for (const r of ranges) {
    if (r.start > cursor) {
      segments.push({ text: rawText.slice(cursor, r.start), type: 'plain' })
    }
    if (r.start >= cursor) {
      segments.push({
        text: rawText.slice(r.start, r.end),
        type: r.type,
        meta: r.meta,
      })
      cursor = r.end
    }
  }
  if (cursor < rawText.length) {
    segments.push({ text: rawText.slice(cursor), type: 'plain' })
  }
  return segments
}

export default function OriginalRequestPanel({
  rawRequest,
  activeQuote,
  vagueTerms,
}) {
  const segments = useMemo(
    () => buildHighlightedSegments(rawRequest, activeQuote, vagueTerms),
    [rawRequest, activeQuote, vagueTerms]
  )

  return (
    <motion.div
      layout
      className="rounded-2xl border border-[#E0A33A]/25 bg-[#141418] p-4 shadow-lg shadow-black/40"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#E0A33A]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">
            Original Pasted Request
          </h3>
        </div>
        {activeQuote ? (
          <span className="flex items-center gap-1 rounded-full border border-[#E0A33A]/40 bg-[#E0A33A]/15 px-2 py-0.5 text-[10px] font-medium text-[#F5C56B]">
            <Quote className="h-2.5 w-2.5" />
            Highlighting citation
          </span>
        ) : (
          <span className="text-[10px] text-zinc-500">
            Hover items to highlight quotes
          </span>
        )}
      </div>

      <div className="rounded-xl border border-white/8 bg-[#0c0c0f] p-3.5 text-sm leading-relaxed text-zinc-200">
        {segments.map((seg, i) => {
          if (seg.type === 'active-quote') {
            return (
              <mark
                key={i}
                className="rounded bg-[#E0A33A]/30 px-1 py-0.5 text-[#FFE3A3] ring-1 ring-[#E0A33A]/60 transition-all"
              >
                {seg.text}
              </mark>
            )
          }
          if (seg.type === 'vague') {
            return (
              <span
                key={i}
                title={`Vague term: ${seg.meta}`}
                className="cursor-help rounded bg-amber-500/12 px-1 text-amber-300 underline decoration-amber-400/70 decoration-wavy underline-offset-4"
              >
                {seg.text}
              </span>
            )
          }
          return <span key={i}>{seg.text}</span>
        })}
      </div>

      {vagueTerms?.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[11px] font-medium text-amber-300">
            <AlertTriangle className="h-3 w-3" />
            Vague terms flagged:
          </span>
          {vagueTerms.map((v, i) => (
            <span
              key={`${v.term}-${i}`}
              title={v.why_ambiguous}
              className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200"
            >
              “{v.term}”
            </span>
          ))}
        </div>
      )}
    </motion.div>
  )
}
