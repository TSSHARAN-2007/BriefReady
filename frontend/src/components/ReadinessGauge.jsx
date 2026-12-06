import { motion } from 'framer-motion'
import { Activity, Cpu, Layers } from 'lucide-react'

const DIMENSION_LABELS = [
  { key: 'scope_clarity', label: 'Scope Clarity' },
  { key: 'requirements', label: 'Requirements' },
  { key: 'stakeholders', label: 'Stakeholders' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'technical_fit', label: 'Technical Fit' },
]

export default function ReadinessGauge({ analysis }) {
  const score = analysis.readiness_score
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (score / 100) * circumference

  const scoreColor =
    score >= 80
      ? '#34D399'
      : score >= 60
        ? '#E0A33A'
        : score >= 40
          ? '#F59E0B'
          : '#F87171'

  return (
    <div className="space-y-4">
      {/* Readiness Score + Brief Overview (Matching Slide 3 & Slide 7) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#E0A33A]/25 bg-[#141418] p-4 text-center">
          <span className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Readiness Score
          </span>
          <div className="relative flex h-32 w-32 items-center justify-center">
            <svg className="h-32 w-32 -rotate-90 transform" viewBox="0 0 124 124">
              <circle
                cx="62"
                cy="62"
                r={radius}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="12"
                fill="transparent"
              />
              <motion.circle
                cx="62"
                cy="62"
                r={radius}
                stroke={scoreColor}
                strokeWidth="12"
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <motion.span
                key={score}
                initial={{ scale: 0.85, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-3xl font-extrabold tracking-tight text-white"
              >
                {score}
              </motion.span>
              <span className="text-[11px] font-medium text-zinc-400">/100</span>
            </div>
          </div>
          <span
            className="mt-1.5 text-xs font-semibold"
            style={{ color: scoreColor }}
          >
            {analysis.readiness_label}
          </span>
        </div>

        <div className="sm:col-span-7 flex flex-col justify-between rounded-2xl border border-[#E0A33A]/25 bg-[#141418] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Brief Overview</span>
            <span className="font-mono text-[10px] text-[#E0A33A]">
              5 Dimensions
            </span>
          </div>
          <div className="space-y-2.5">
            {DIMENSION_LABELS.map(({ key, label }) => {
              const val = analysis.dimensions[key] ?? 0
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-zinc-300">{label}</span>
                    <span className="font-mono text-zinc-400">{val}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-[#D4932A] to-[#F3C162]"
                      initial={{ width: 0 }}
                      animate={{ width: `${val}%` }}
                      transition={{ duration: 0.75, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Classification & Recommended Platforms */}
      <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E0A33A]">
            <Layers className="h-3.5 w-3.5" />
            <span>{analysis.project_type}</span>
          </div>
          <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
            {analysis.engine_used}
          </span>
        </div>

        {analysis.recommended_platforms?.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-medium text-zinc-400">
              Recommended Platforms (Advisory — confirm in Q&A)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {analysis.recommended_platforms.map((platform) => (
                <span
                  key={platform}
                  className="rounded-lg border border-[#E0A33A]/30 bg-[#E0A33A]/8 px-2.5 py-1 text-[11px] font-medium text-zinc-200"
                >
                  {platform}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Pipeline Trace */}
        {analysis.pipeline_trace?.length > 0 && (
          <div className="mt-3.5 border-t border-white/8 pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Cpu className="h-3.5 w-3.5 text-[#E0A33A]" />
              <span>Pipeline Execution Trace</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {analysis.pipeline_trace.map((trace) => (
                <div
                  key={trace.step}
                  title={trace.summary}
                  className="flex items-center justify-between rounded-lg border border-white/8 bg-[#0e0e12] px-2.5 py-1.5 text-[10px]"
                >
                  <span className="font-semibold text-zinc-200">{trace.step}</span>
                  <span className="flex items-center gap-1 font-mono text-zinc-400">
                    <Activity className="h-2.5 w-2.5 text-[#E0A33A]" />
                    {trace.duration_ms}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
