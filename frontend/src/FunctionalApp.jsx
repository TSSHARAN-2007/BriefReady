import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  FileCheck2,
  HelpCircle,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  Sparkles,
  BookOpen,
  Wand2,
} from 'lucide-react'
import { api } from './api'
import AdaptiveQAPanel from './components/AdaptiveQAPanel'
import AuthModal from './components/AuthModal'
import ClientQuestionsPanel from './components/ClientQuestionsPanel'
import EditableBriefPanel from './components/EditableBriefPanel'
import OriginalRequestPanel from './components/OriginalRequestPanel'
import ReadinessGauge from './components/ReadinessGauge'
import RequirementBoard from './components/RequirementBoard'
import SavedMemoryPanel from './components/SavedMemoryPanel'
import {
  consumeAuthRedirect,
  deleteSavedAnalysis,
  getCurrentUser,
  getStoredSession,
  getValidSession,
  listSavedAnalyses,
  saveAnalysis,
  signOut,
} from './auth'

const TABS = [
  { id: 'board', label: 'Requirements', icon: LayoutGrid },
  { id: 'qa', label: 'Resolve gaps', icon: MessageSquareText },
  { id: 'brief', label: 'Brief & checklist', icon: FileCheck2 },
  { id: 'questions', label: 'Questions', icon: HelpCircle },
]

export default function App({ initialRequest = '', onReturn }) {
  const [rawRequest, setRawRequest] = useState(initialRequest)
  const [samples, setSamples] = useState([])
  const [envStatus, setEnvStatus] = useState({
    gemini_configured: false,
  })
  const [authSession, setAuthSession] = useState(() => getStoredSession())
  const [authReady, setAuthReady] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [savedAnalyses, setSavedAnalyses] = useState([])
  const [memoryLoading, setMemoryLoading] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [memorySaveState, setMemorySaveState] = useState('')
  const [currentAnalysisOwner, setCurrentAnalysisOwner] = useState(null)

  const [analysis, setAnalysis] = useState(null)
  const [activeTab, setActiveTab] = useState('board')
  const [hoveredQuote, setHoveredQuote] = useState(null)

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const [isApplyingMcq, setIsApplyingMcq] = useState(false)
  const [chatMessages, setChatMessages] = useState([])
  const [isChatting, setIsChatting] = useState(false)
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState(new Set())

  useEffect(() => {
    api.health().then((d) => setEnvStatus(d.env_keys || {})).catch(() => {})
    api
      .samples()
      .then((d) => {
        const list = d.samples || []
        setSamples(list.slice(0, 2))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    let active = true
    const initializeAuth = async () => {
      let session = consumeAuthRedirect() || getStoredSession()
      if (session) {
        try {
          session = await getCurrentUser(session)
        } catch {
          session = null
        }
      }
      if (active) {
        setAuthSession(session)
        setAuthReady(true)
      }
    }
    initializeAuth()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!authSession?.user?.id || !analysis || currentAnalysisOwner !== authSession.user.id) return undefined
    const timeout = window.setTimeout(async () => {
      setMemorySaveState('saving')
      try {
        const validSession = await getValidSession(authSession)
        if (validSession) setAuthSession(validSession)
        await saveAnalysis(validSession, analysis, chatMessages)
        setMemorySaveState('saved')
        if (memoryOpen) {
          const rows = await listSavedAnalyses(validSession)
          setSavedAnalyses(rows)
        }
      } catch (err) {
        setMemorySaveState('error')
        setMemoryError(err.message || 'Could not save this analysis.')
      }
    }, 700)
    return () => window.clearTimeout(timeout)
  }, [analysis, chatMessages, authSession, currentAnalysisOwner, memoryOpen])

  const hasConfiguredApiKey = Boolean(
    envStatus.gemini_configured,
  )

  const runAnalyze = async (overrideText) => {
    const textToAnalyze = (overrideText ?? rawRequest).trim()
    if (textToAnalyze.length < 10) {
      setErrorMsg('Please paste a project request (at least 10 characters).')
      return
    }
    setErrorMsg('')
    setIsAnalyzing(true)
    try {
      const result = await api.analyze({
        raw_request: textToAnalyze,
        allow_demo_fallback: true,
      })
      setAnalysis(result)
      setCurrentAnalysisOwner(authSession?.user?.id || null)
      setChatMessages([])
      setAppliedSuggestionIds(new Set())
      setActiveTab('board')
    } catch (err) {
      setErrorMsg(err.message || 'Analysis failed.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  useEffect(() => {
    if (initialRequest.trim()) runAnalyze(initialRequest)
  }, [])

  const handleLoadSample = (sample) => {
    setRawRequest(sample.text)
    runAnalyze(sample.text)
  }

  const handleApplyMcqs = async (answers) => {
    if (!analysis) return
    setIsApplyingMcq(true)
    try {
      const updated = await api.applyMcqs({ analysis, answers })
      setAnalysis(updated)
    } catch (err) {
      setErrorMsg(err.message)
    } finally {
      setIsApplyingMcq(false)
    }
  }

  const handleSendChat = async (text) => {
    if (!analysis) return
    const nextMessages = [...chatMessages, { role: 'user', content: text }]
    setChatMessages(nextMessages)
    setIsChatting(true)
    try {
      const res = await api.chat({
        analysis,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
      })
      setChatMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: res.reply,
          engine: res.engine_used,
          latency_ms: res.latency_ms,
          suggested_updates: res.suggested_updates || [],
        },
      ])
    } catch (err) {
      setChatMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: `Error: ${err.message}`,
          engine: 'Error',
        },
      ])
    } finally {
      setIsChatting(false)
    }
  }

  const handleApplySuggestion = async (suggestion) => {
    if (!analysis) return
    try {
      const updated = await api.applySuggestion({ analysis, suggestion })
      setAnalysis(updated)
      setAppliedSuggestionIds((prev) => new Set([...prev, suggestion.id]))
    } catch (err) {
      setErrorMsg(err.message)
    }
  }

  const handleRewriteQuestions = async (channel) => {
    return api.rewriteQuestions({
      raw_request: analysis.raw_request,
      questions: analysis.client_questions,
      channel,
    })
  }

  const handleAuthenticated = (session) => {
    setAuthSession(session)
    setAuthReady(true)
    setAuthModalOpen(false)
    setMemoryError('')
  }

  const handleSignOut = async () => {
    try {
      await signOut(authSession)
    } finally {
      setAuthSession(null)
      setSavedAnalyses([])
      setMemoryOpen(false)
      setMemorySaveState('')
    }
  }

  const handleOpenMemory = async () => {
    setMemoryOpen(true)
    setMemoryLoading(true)
    setMemoryError('')
    try {
      const session = await getValidSession(authSession)
      if (session) setAuthSession(session)
      setSavedAnalyses(await listSavedAnalyses(session))
    } catch (err) {
      setMemoryError(err.message || 'Could not load saved memory.')
    } finally {
      setMemoryLoading(false)
    }
  }

  const handleLoadMemory = (item) => {
    setAnalysis(item.analysis)
    setRawRequest(item.analysis?.raw_request || '')
    setChatMessages(item.chat_messages || [])
    setCurrentAnalysisOwner(authSession?.user?.id || null)
    setMemoryOpen(false)
    setActiveTab('board')
    setErrorMsg('')
  }

  const handleDeleteMemory = async (analysisId) => {
    await deleteSavedAnalysis(authSession, analysisId)
    setSavedAnalyses((items) => items.filter((item) => item.analysis_id !== analysisId))
  }

  return (
    <div className="min-h-screen gold-grid-bg text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b0b0d]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E0A33A]/40 bg-[#E0A33A]/15 text-[#E0A33A]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-base font-extrabold tracking-tight">
                <span className="text-white">Brief</span>
                <span className="text-[#E0A33A]">Ready</span>
                <span className="text-xs text-[#E0A33A]">✦</span>
                <span className="ml-1.5 hidden rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-400 sm:inline">
                  TEAM LE_HOPE
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Turning vague ideas into clear, grounded briefs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReturn && (
              <button type="button" onClick={onReturn} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/5">
                Back to overview
              </button>
            )}
            {authSession?.user ? (
              <>
                <span className="hidden max-w-[190px] truncate text-[10px] text-zinc-400 sm:inline">{authSession.user.email}</span>
                <button type="button" onClick={handleOpenMemory} className="flex items-center gap-1.5 rounded-lg border border-[#E0A33A]/35 bg-[#E0A33A]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#F5C56B] hover:bg-[#E0A33A]/20">
                  <BookOpen className="h-3.5 w-3.5" /> Saved memory
                </button>
                <button type="button" onClick={handleSignOut} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/5">
                  <LogOut className="h-3.5 w-3.5" /> Log out
                </button>
              </>
            ) : (
              <>
                <span className="text-[10px] text-zinc-500">Guest mode · not saved</span>
                <button type="button" disabled={!authReady} onClick={() => setAuthModalOpen(true)} className="flex items-center gap-1.5 rounded-lg border border-[#E0A33A]/40 bg-[#E0A33A] px-3 py-1.5 text-[11px] font-bold text-[#0b0b0d] hover:bg-[#F2BD5C] disabled:opacity-60">
                  <LogIn className="h-3.5 w-3.5" /> Log in / Create account
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {authSession?.user && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-[11px] text-emerald-200">
            <span>{memorySaveState === 'saving' ? 'Saving this brief and chat to your account…' : memorySaveState === 'saved' ? 'This brief and chat are saved to your account.' : memorySaveState === 'error' ? `Could not save this brief: ${memoryError}` : 'Signed-in memory is on. New briefs and chats are saved to your account.'}</span>
          </div>
        )}
        {!authSession?.user && (
          <div className="rounded-xl border border-white/10 bg-[#141418]/80 px-3.5 py-2 text-[11px] text-zinc-400">
            Guest mode includes all analysis tools. Briefs and chats stay temporary; log in to keep a private history.
          </div>
        )}
        {/* Raw Request Input Card */}
        <motion.section
          layout
          className="rounded-2xl border border-[#E0A33A]/25 bg-[#141418]/95 p-5 shadow-2xl shadow-black/50"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-extrabold text-white sm:text-lg">
                Paste Client Project Request
              </h1>
              <p className="text-xs text-zinc-400">
                Drop any raw email, WhatsApp message, or chat brief. BriefReady separates{' '}
                <span className="text-emerald-400 font-semibold">Confirmed</span> facts from{' '}
                <span className="text-amber-400 font-semibold">Unclear</span> wording and{' '}
                <span className="text-rose-400 font-semibold">Missing</span> decisions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 mr-1">Try sample:</span>
              {samples.map((s) => (
                <button
                  key={s.id}
                  onClick={() => handleLoadSample(s)}
                  className="rounded-lg border border-white/10 bg-[#0d0d10] px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-[#E0A33A]/50 hover:text-[#F6C873]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            value={rawRequest}
            onChange={(e) => setRawRequest(e.target.value)}
            placeholder="Describe the app, website, or project you want to plan..."
            className="w-full rounded-xl border border-white/10 bg-[#0b0b0d] p-4 text-sm leading-relaxed text-white placeholder-zinc-500 transition focus:border-[#E0A33A] focus:outline-none"
          />

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#E0A33A]" />
                Gemini 3.5 Flash-Lite: Fast AI analysis
              </span>
            </div>

            <button
              onClick={() => runAnalyze()}
              disabled={isAnalyzing}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#D4932A] to-[#F0B949] px-5 py-2.5 text-xs font-extrabold text-[#0b0b0d] shadow-lg shadow-[#E0A33A]/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
            >
              {isAnalyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              {isAnalyzing ? 'Running AI Pipeline...' : 'Analyze Request ✦'}
            </button>
          </div>

          {/* Clear wait state while the selected AI engine responds */}
          <AnimatePresence>
            {isAnalyzing && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-zinc-300"
              >
                <Loader2 className="h-4 w-4 animate-spin text-[#E0A33A]" />
                <span>Waiting for Gemini 3.5 Flash-Lite to analyze the request…</span>
              </motion.div>
            )}
          </AnimatePresence>

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </motion.section>

        {/* Demo Mode Notice */}
        <AnimatePresence>
          {analysis?.is_demo_mode && !hasConfiguredApiKey && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E0A33A]/40 bg-[#E0A33A]/10 px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-2 text-[#FFE1A3]">
                <Sparkles className="h-4 w-4 text-[#E0A33A]" />
                <span>
                  This is a <strong>Demo Preview</strong>. Add your keys to <code>backend/.env</code> and restart the server to enable live AI.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results Intelligence Workspace */}
        <AnimatePresence mode="wait">
          {analysis && (
            <motion.section
              key={analysis.analysis_id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* Sticky Left Column: Original Wording + Readiness Intelligence */}
              <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 lg:self-start">
                <OriginalRequestPanel
                  rawRequest={analysis.raw_request}
                  activeQuote={hoveredQuote}
                  vagueTerms={analysis.vague_terms}
                />
                <ReadinessGauge analysis={analysis} />
              </div>

              {/* Right Column: Interactive Tabbed Studio */}
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#141418] p-1.5">
                  {TABS.map((tab) => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                          isActive
                            ? 'text-[#0b0b0d]'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-workspace-tab"
                            transition={{
                              type: 'spring',
                              stiffness: 380,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-xl bg-[#E0A33A]"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" />
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    )
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    {activeTab === 'board' && (
                      <RequirementBoard
                        analysis={analysis}
                        onHoverQuote={setHoveredQuote}
                        onJumpToQA={() => setActiveTab('qa')}
                      />
                    )}
                    {activeTab === 'qa' && (
                      <AdaptiveQAPanel
                        analysis={analysis}
                        onApplyMcqs={handleApplyMcqs}
                        isApplyingMcq={isApplyingMcq}
                        chatMessages={chatMessages}
                        onSendChat={handleSendChat}
                        isChatting={isChatting}
                        onApplySuggestion={handleApplySuggestion}
                        appliedSuggestionIds={appliedSuggestionIds}
                      />
                    )}
                    {activeTab === 'brief' && (
                      <EditableBriefPanel
                        analysis={analysis}
                        onUpdateAnalysis={setAnalysis}
                      />
                    )}
                    {activeTab === 'questions' && (
                      <ClientQuestionsPanel
                        analysis={analysis}
                        onRewriteQuestions={handleRewriteQuestions}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {authModalOpen && (
        <AuthModal
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
      {memoryOpen && (
        <SavedMemoryPanel
          items={savedAnalyses}
          loading={memoryLoading}
          error={memoryError}
          onClose={() => setMemoryOpen(false)}
          onLoad={handleLoadMemory}
          onDelete={handleDeleteMemory}
        />
      )}

    </div>
  )
}
