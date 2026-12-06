import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  Plus,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react'

function toMarkdown(analysis, approved) {
  const b = analysis.brief
  const checklist = analysis.deliverables_checklist
    .map(
      (d) =>
        `- [${d.checked ? 'x' : ' '}] ${d.title} (${
          d.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'
        })`
    )
    .join('\n')

  return [
    `# Project Brief — ${analysis.project_type}`,
    `**Readiness Score:** ${analysis.readiness_score}/100 (${analysis.readiness_label})`,
    `**Human Approval:** ${approved ? 'Approved' : 'Draft / Pending Review'}`,
    '',
    `## Overview\n${b.overview}`,
    '',
    `## Objectives\n${b.objectives.map((o) => `- ${o}`).join('\n')}`,
    '',
    `## Scope\n${b.scope.map((s) => `- ${s}`).join('\n')}`,
    '',
    `## Deliverables Checklist\n${checklist}`,
    '',
    `## Timeline\n${b.timeline}`,
    '',
    `## Budget\n${b.budget}`,
    '',
    `## Stakeholders & Responsibilities\n${b.stakeholders_and_responsibilities}`,
    '',
    `## Technical Preferences\n${b.technical_preferences}`,
    '',
    `## Risks & Out-of-Scope Notes\n${b.out_of_scope_or_risks.map((r) => `- ${r}`).join('\n')}`,
    '',
    `## Original Request\n> ${analysis.raw_request}`,
  ].join('\n')
}

export default function EditableBriefPanel({ analysis, onUpdateAnalysis }) {
  const [copied, setCopied] = useState(false)
  const [approved, setApproved] = useState(false)
  const [newDeliverable, setNewDeliverable] = useState('')

  const updateBriefField = (field, value) => {
    onUpdateAnalysis({
      ...analysis,
      brief: { ...analysis.brief, [field]: value },
    })
  }

  const updateListField = (field, textValue) => {
    const items = textValue
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    updateBriefField(field, items)
  }

  const toggleChecklist = (id) => {
    onUpdateAnalysis({
      ...analysis,
      deliverables_checklist: analysis.deliverables_checklist.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    })
  }

  const updateChecklistTitle = (id, title) => {
    onUpdateAnalysis({
      ...analysis,
      deliverables_checklist: analysis.deliverables_checklist.map((item) =>
        item.id === id ? { ...item, title } : item
      ),
    })
  }

  const removeChecklistItem = (id) => {
    onUpdateAnalysis({
      ...analysis,
      deliverables_checklist: analysis.deliverables_checklist.filter(
        (item) => item.id !== id
      ),
    })
  }

  const addChecklistItem = (e) => {
    e.preventDefault()
    if (!newDeliverable.trim()) return
    onUpdateAnalysis({
      ...analysis,
      deliverables_checklist: [
        ...analysis.deliverables_checklist,
        {
          id: `del-user-${Date.now()}`,
          title: newDeliverable.trim(),
          status: 'confirmed',
          quote: 'Added manually by user',
          checked: false,
        },
      ],
    })
    setNewDeliverable('')
  }

  const handleCopyMarkdown = async () => {
    await navigator.clipboard.writeText(toMarkdown(analysis, approved))
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleDownload = () => {
    const md = toMarkdown(analysis, approved)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `briefready-${analysis.analysis_id}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const isTbc = (val) => val.toLowerCase().includes('to be confirmed')

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E0A33A]/25 bg-[#141418] p-3.5">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setApproved(!approved)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              approved
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-white/15 bg-white/5 text-zinc-300 hover:border-[#E0A33A]/40'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {approved ? 'Human Approved ✓' : 'Mark Human Approved'}
          </button>
          <span className="hidden text-[11px] text-zinc-400 sm:inline">
            All fields inline-editable · Unresolved items marked{' '}
            <strong className="text-amber-300">To be confirmed</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyMarkdown}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0e0e12] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#E0A33A]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#E0A33A]" />
            )}
            {copied ? 'Copied Brief!' : 'Copy Brief'}
          </button>
          <button
            onClick={handleDownload}
            className="flex items-center gap-1.5 rounded-xl bg-[#E0A33A] px-3.5 py-1.5 text-xs font-bold text-[#0b0b0d] transition hover:bg-[#f2bd5c]"
          >
            <Download className="h-3.5 w-3.5" />
            Export .MD
          </button>
        </div>
      </div>

      {/* Deliverables Checklist */}
      <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            Deliverables Checklist
          </h3>
          <span className="font-mono text-[11px] text-zinc-400">
            {analysis.deliverables_checklist.filter((d) => d.checked).length}/
            {analysis.deliverables_checklist.length} checked
          </span>
        </div>

        <div className="space-y-2">
          {analysis.deliverables_checklist.map((item) => (
            <motion.div
              layout
              key={item.id}
              className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-[#0d0d10] px-3 py-2"
            >
              <button
                onClick={() => toggleChecklist(item.id)}
                className="text-[#E0A33A] transition hover:scale-110"
              >
                {item.checked ? (
                  <CheckSquare className="h-4 w-4" />
                ) : (
                  <Square className="h-4 w-4 text-zinc-500" />
                )}
              </button>
              <input
                type="text"
                value={item.title}
                onChange={(e) => updateChecklistTitle(item.id, e.target.value)}
                className={`w-full bg-transparent text-xs focus:outline-none ${
                  item.checked ? 'text-zinc-500 line-through' : 'text-zinc-100'
                }`}
              />
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  item.status === 'confirmed'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {item.status === 'confirmed' ? 'Confirmed' : 'To be confirmed'}
              </span>
              <button
                onClick={() => removeChecklistItem(item.id)}
                className="text-zinc-500 transition hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </div>

        <form onSubmit={addChecklistItem} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newDeliverable}
            onChange={(e) => setNewDeliverable(e.target.value)}
            placeholder="Add deliverable item..."
            className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-[#E0A33A] focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1 rounded-xl border border-[#E0A33A]/40 bg-[#E0A33A]/15 px-3 py-1.5 text-xs font-semibold text-[#F5C56B] hover:bg-[#E0A33A] hover:text-[#0b0b0d]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </div>

      {/* Editable Brief Fields */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#141418] p-4">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            Overview
          </label>
          <textarea
            rows={3}
            value={analysis.brief.overview}
            onChange={(e) => updateBriefField('overview', e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] p-3 text-xs leading-relaxed text-zinc-100 focus:border-[#E0A33A] focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            Confirmed Objectives (one per line)
          </label>
          <textarea
            rows={4}
            value={analysis.brief.objectives.join('\n')}
            onChange={(e) => updateListField('objectives', e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] p-3 text-xs leading-relaxed text-zinc-100 focus:border-[#E0A33A] focus:outline-none"
          />
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#141418] p-4">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
            Scope Breakdown (one per line)
          </label>
          <textarea
            rows={4}
            value={analysis.brief.scope.join('\n')}
            onChange={(e) => updateListField('scope', e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] p-3 text-xs leading-relaxed text-zinc-100 focus:border-[#E0A33A] focus:outline-none"
          />
        </div>

        {[
          { key: 'timeline', label: 'Timeline' },
          { key: 'budget', label: 'Budget' },
          {
            key: 'stakeholders_and_responsibilities',
            label: 'Stakeholders & Responsibilities',
          },
          { key: 'technical_preferences', label: 'Technical Preferences' },
        ].map(({ key, label }) => {
          const val = analysis.brief[key] || ''
          return (
            <div
              key={key}
              className="rounded-2xl border border-white/10 bg-[#141418] p-4"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-[#E0A33A]">
                  {label}
                </label>
                {isTbc(val) && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    To be confirmed
                  </span>
                )}
              </div>
              <input
                type="text"
                value={val}
                onChange={(e) => updateBriefField(key, e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] px-3 py-2 text-xs text-zinc-100 focus:border-[#E0A33A] focus:outline-none"
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
