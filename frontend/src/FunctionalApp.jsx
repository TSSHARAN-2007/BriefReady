import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  FileCheck2,
  HelpCircle,
  LayoutGrid,
  Loader2,
  FileUp,
  Mic,
  MicOff,
  LogIn,
  LogOut,
  MessageSquareText,
  Sparkles,
  Upload,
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
import ReviewPanel from './components/ReviewPanel'
import { isReviewPackage, mergeReviewComments, writeReviewComments } from './reviews'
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

export default function App() {
  const [rawRequest, setRawRequest] = useState('')
  const [samples, setSamples] = useState([])
  const [envStatus, setEnvStatus] = useState({
    gemini_configured: false,
  })
  const [backendOnline, setBackendOnline] = useState(false)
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
  const [isExtracting, setIsExtracting] = useState(false)
  const [isDictating, setIsDictating] = useState(false)
  const [dictationSupported, setDictationSupported] = useState(false)
  const recognitionRef = useRef(null)
  const uploadRef = useRef(null)
  const reviewImportRef = useRef(null)

  const [isApplyingMcq, setIsApplyingMcq] = useState(false)
  const [chatMessages, setChatMessages] = useState([])
  const [isChatting, setIsChatting] = useState(false)
  const [appliedSuggestionIds, setAppliedSuggestionIds] = useState(new Set())

  useEffect(() => {
    api.health().then((d) => { setEnvStatus(d.env_keys || {}); setBackendOnline(d.status === 'ok') }).catch(() => setBackendOnline(false))
    api
      .samples()
      .then((d) => {
        const list = d.samples || []
        setSamples(list.slice(0, 3))
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    setDictationSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition))
    return () => recognitionRef.current?.stop()
  }, [])

  const handleDocumentUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setErrorMsg('')
    setIsExtracting(true)
    try {
      const result = await api.extractDocument(file)
      setRawRequest(result.text)
    } catch (err) {
      setErrorMsg(err.message || 'Could not extract text from this document.')
    } finally {
      setIsExtracting(false)
    }
  }

  const handleReviewPackageImport = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setErrorMsg('')
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error('Review packages must be 15 MB or smaller.')
      const data = JSON.parse(await file.text())
      if (!isReviewPackage(data)) throw new Error('This is not a valid BriefReady review package.')
      const comments = mergeReviewComments([], data.comments)
      writeReviewComments(data.analysis.analysis_id, comments)
      setAnalysis(data.analysis)
      setRawRequest(data.analysis.raw_request)
      setChatMessages([])
      setCurrentAnalysisOwner(null)
      setAppliedSuggestionIds(new Set())
      setActiveTab('brief')
    } catch (err) {
      setErrorMsg(err.message || 'Could not import this review package.')
    }
  }

  const toggleDictation = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
      setIsDictating(false)
      return
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return
    const recognition = new SpeechRecognition()
    recognition.lang = navigator.language || 'en-US'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim()
      if (spoken) setRawRequest((current) => `${current.trim()}${current.trim() ? '\n' : ''}${spoken}`)
    }
    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') setErrorMsg(`Dictation stopped: ${event.error}.`)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setIsDictating(false)
    }
    recognitionRef.current = recognition
    setIsDictating(true)
    recognition.start()
  }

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
    <div
      className="app-shell min-h-screen text-[#eaf7f5]"
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return
        event.currentTarget.style.setProperty('--mouse-x', `${event.clientX}px`)
        event.currentTarget.style.setProperty('--mouse-y', `${event.clientY}px`)
      }}
    >
      <div className="noise" />
      <aside className="sidebar">
        <a className="brand-mark" href="#" aria-label="BriefReady home">
          <span className="brand-symbol"><span className="brand-slash">/</span></span>
          <span className="brand-word">BRIEF<span>READY</span></span>
        </a>

        <nav className="mt-10 space-y-2" aria-label="Workspace navigation">
          <p className="nav-label">Workspace</p>
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <button key={tab.id} className={activeTab === tab.id ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab(tab.id)} disabled={!analysis}>
                <Icon className="h-4 w-4" /> {tab.label} {activeTab === tab.id && <span className="nav-pip" />}
              </button>
            )
          })}
          <button className="nav-item" onClick={() => authSession?.user ? handleOpenMemory() : setAuthModalOpen(true)}>
            <BookOpen className="h-4 w-4" /> My briefs
          </button>
        </nav>

        <div className="system-card">
          <div className="flex items-center justify-between">
            <span className="eyebrow">System</span>
            <span className="live-dot">{envStatus.gemini_configured ? 'AI ready' : 'Demo mode'}</span>
          </div>
          <div className="mt-4 space-y-3">
            <div className="meter-label"><span>Backend connection</span><span>{backendOnline ? 'Online' : 'Checking'}</span></div>
            <div className="meter"><span style={{ width: backendOnline ? '100%' : '35%' }} /></div>
            <div className="meter-label"><span>Saved workspace</span><span>{authSession?.user ? 'On' : 'Guest'}</span></div>
            <div className="meter purple"><span style={{ width: authSession?.user ? '100%' : '28%' }} /></div>
          </div>
        </div>

        <div className="profile-row">
          <span className="avatar">{authSession?.user?.email?.slice(0, 2).toUpperCase() || 'BR'}</span>
          <span><strong>{authSession?.user?.email || 'Guest workspace'}</strong><small>{authSession?.user ? 'Private memory on' : 'Sign in to save briefs'}</small></span>
          <button type="button" aria-label={authSession?.user ? 'Log out' : 'Sign in'} onClick={authSession?.user ? handleSignOut : () => setAuthModalOpen(true)}>{authSession?.user ? '↗' : '•••'}</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="status-strip"><span className="pulse" /> {envStatus.gemini_configured ? 'AI analyst active' : 'Demo analysis available'} <span className="slash">/</span> {authSession?.user ? 'private workspace' : 'guest session'}</div>
          <div className="top-actions">
            {authSession?.user ? (
              <>
                <button className="ghost-button" onClick={handleOpenMemory}><BookOpen className="h-4 w-4" /> Saved briefs</button>
                <button className="upgrade-button" onClick={handleSignOut}><LogOut className="h-4 w-4" /> Sign out</button>
              </>
            ) : (
              <>
                <span className="guest-label">Guest work is temporary</span>
                <button className="upgrade-button" onClick={() => setAuthModalOpen(true)} disabled={!authReady}><LogIn className="h-4 w-4" /> Sign in / Create account</button>
              </>
            )}
          </div>
        </header>

        <div className="content-wrap">
          {authSession?.user && (
            <div className="session-banner" role="status">
              {memorySaveState === 'saving' ? 'Saving this brief and conversation…' : memorySaveState === 'saved' ? 'This brief and conversation are saved to your account.' : memorySaveState === 'error' ? `Save failed: ${memoryError}` : 'Signed in: new briefs and conversations are saved privately.'}
            </div>
          )}
          <section className="hero">
            <div>
              <div className="section-code">01 / INPUT PROTOCOL</div>
              <h1>Turn vague ideas into<br /><em>execution-ready</em> briefs.</h1>
              <p>Paste a client request. BriefReady finds confirmed details, gaps, and decisions, then helps you resolve them.</p>
            </div>
            <div className="hero-orbit" aria-hidden="true">
              <div className="orbit orbit-one" /><div className="orbit orbit-two" />
              <span className="hero-slash">/</span>
              <span className="orbit-node n1" /><span className="orbit-node n2" /><span className="orbit-node n3" />
            </div>
          </section>

          <section className="input-module">
            <div className="module-corners" />
            <div className="module-header">
              <span><span className="terminal-caret">&gt;</span> REQUEST_INPUT</span>
              <span className="mono-muted">{rawRequest.trim().split(/\s+/).filter(Boolean).length} WORDS</span>
            </div>
            <div className="flex flex-wrap gap-2 px-4 pt-3">
              <input ref={reviewImportRef} type="file" accept=".json,application/json" className="sr-only" onChange={handleReviewPackageImport} aria-label="Import a BriefReady review package" />
              <button type="button" className="ghost-button" onClick={() => reviewImportRef.current?.click()}>
                <FileUp className="h-4 w-4" /> Import review package
              </button>
              <span className="self-center text-[10px] text-zinc-500">Continue a brief shared by a teammate</span>
            </div>
            <div className="flex flex-wrap gap-2 px-4 pt-3">
              <input ref={uploadRef} type="file" accept=".txt,.md,.pdf,.docx,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={handleDocumentUpload} aria-label="Upload a project request document" />
              <button type="button" className="ghost-button" onClick={() => uploadRef.current?.click()} disabled={isExtracting}>
                {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {isExtracting ? 'Extracting text…' : 'Upload document'}
              </button>
              {dictationSupported && <button type="button" className="ghost-button" onClick={toggleDictation} aria-pressed={isDictating}>
                {isDictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {isDictating ? 'Stop dictation' : 'Dictate request'}
              </button>}
              <span className="self-center text-[10px] text-zinc-500">TXT, MD, PDF or DOCX · 4 MB max</span>
            </div>
            <textarea
              value={rawRequest}
              onChange={(event) => setRawRequest(event.target.value)}
              onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') runAnalyze() }}
              placeholder="Paste a project request, client email, message, or early idea..."
              aria-label="Project request"
            />
            <div className="module-footer">
              <span className="hint"><kbd>⌘</kbd><kbd>↵</kbd> to run analysis</span>
              <button className="analyze-button" disabled={isAnalyzing || rawRequest.trim().length < 10} onClick={() => runAnalyze()}>
                {isAnalyzing ? <><span className="spinner" /> Analyzing request</> : <>Analyze request <Wand2 className="h-4 w-4" /> </>}
              </button>
            </div>
            {isAnalyzing && <div className="analysis-wait" role="status"><span className="spinner" /> BriefReady is analyzing the request and mapping its open decisions…</div>}
            {errorMsg && <div className="error-banner" role="alert"><AlertCircle className="h-4 w-4" />{errorMsg}</div>}
          </section>

          <div className="sample-row">
            <span className="eyebrow">Try an example</span>
            {samples.map((sample, index) => (
              <button key={sample.id || sample.label} onClick={() => handleLoadSample(sample)} disabled={isAnalyzing}>
                <span>0{index + 1}</span>{sample.label}
              </button>
            ))}
            {samples.length === 0 && <span className="sample-empty">Example prompts load when the backend is available.</span>}
          </div>

          {analysis?.is_demo_mode && !hasConfiguredApiKey && (
            <div className="demo-banner" role="status"><Sparkles className="h-4 w-4" /> Demo preview: add a Gemini API key to the backend environment to enable live AI analysis.</div>
          )}

          {analysis ? (
            <>
              <section className="dashboard-grid analysis-summary">
                <article className="score-card">
                  <div className="section-code">READINESS INDEX</div>
                  <div className="score-ring"><strong>{analysis.readiness_score}</strong><span>/100</span></div>
                  <h2>{analysis.readiness_label}</h2>
                  <p>{analysis.requirements.filter((item) => item.status !== 'confirmed').length} open decisions across {analysis.requirements.length} identified requirements.</p>
                </article>
                <article className="signals-card">
                  <div className="card-topline"><div><span className="section-code">ANALYSIS SIGNALS</span><h2>What needs attention</h2></div><span className="data-tag">{analysis.engine_used || 'BRIEFREADY'}</span></div>
                  <div className="activity-list">
                    {analysis.requirements.slice(0, 4).map((item, index) => (
                      <button className="activity-item signal-row" key={item.id} onClick={() => setActiveTab('board')}>
                        <span className={`signal-icon ${item.status === 'confirmed' ? 'cyan' : item.status === 'unclear' ? 'violet' : 'lime'}`}>0{index + 1}</span>
                        <span><strong>{item.title}</strong><small>{item.status.toUpperCase()} · {item.category}</small></span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ))}
                    {analysis.requirements.length === 0 && <p className="sample-empty">Analysis completed. Open the requirements board for the full result.</p>}
                  </div>
                </article>
              </section>

              <section className="analysis-workspace">
                <div className="workspace-heading"><div><div className="section-code">02 / BRIEF WORKSPACE</div><h2>{TABS.find((tab) => tab.id === activeTab)?.label || 'Requirements'}</h2></div><span className="data-tag">{analysis.project_type || 'PROJECT'}</span></div>
                <div className="workspace-tabs" role="tablist" aria-label="Brief workspace">
                  {TABS.map((tab) => {
                    const Icon = tab.icon
                    return <button key={tab.id} role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? 'workspace-tab active' : 'workspace-tab'} onClick={() => setActiveTab(tab.id)}><Icon className="h-4 w-4" />{tab.label}</button>
                  })}
                </div>
                <div className="workspace-content">
                  {activeTab === 'board' && <><OriginalRequestPanel rawRequest={analysis.raw_request} activeQuote={hoveredQuote} vagueTerms={analysis.vague_terms} /><ReadinessGauge analysis={analysis} /><RequirementBoard analysis={analysis} onHoverQuote={setHoveredQuote} onJumpToQA={() => setActiveTab('qa')} /></>}
                  {activeTab === 'qa' && <AdaptiveQAPanel analysis={analysis} onApplyMcqs={handleApplyMcqs} isApplyingMcq={isApplyingMcq} chatMessages={chatMessages} onSendChat={handleSendChat} isChatting={isChatting} onApplySuggestion={handleApplySuggestion} appliedSuggestionIds={appliedSuggestionIds} />}
                  {activeTab === 'brief' && <><EditableBriefPanel analysis={analysis} onUpdateAnalysis={setAnalysis} /><ReviewPanel analysis={analysis} /></>}
                  {activeTab === 'questions' && <ClientQuestionsPanel analysis={analysis} onRewriteQuestions={handleRewriteQuestions} />}
                </div>
              </section>
            </>
          ) : (
            <section className="dashboard-grid">
              <article className="readiness-card">
                <div className="card-topline"><div><span className="section-code">READINESS INDEX</span><h2>Your brief signal</h2></div><span className="data-tag">READY</span></div>
                <div className="empty-scan"><div className="scan-visual"><span className="scan-line" /><Sparkles className="h-7 w-7" /></div><div><strong>Waiting for your request</strong><p>Your real analysis will show here: readiness, confirmed details, unclear items, and missing decisions.</p></div></div>
                <div className="metric-row">{['Clarity', 'Scope', 'Constraints', 'Outcome'].map((metric) => <span key={metric}><i />{metric}<b>--</b></span>)}</div>
              </article>
              <article className="activity-card">
                <div className="card-topline"><div><span className="section-code">WORKFLOW</span><h2>Everything in one brief</h2></div><span className="data-tag">4 TOOLS</span></div>
                <div className="workflow-list">
                  {TABS.map((tab) => { const Icon = tab.icon; return <div className="workflow-item" key={tab.id}><Icon className="h-4 w-4" /><span><strong>{tab.label}</strong><small>{tab.id === 'board' ? 'Review confirmed, unclear, and missing requirements' : tab.id === 'qa' ? 'Answer adaptive questions and chat with the analyst' : tab.id === 'brief' ? 'Edit the brief and update its checklist' : 'Prepare prioritized client questions'}</small></span></div> })}
                </div>
              </article>
            </section>
          )}
        </div>
      </main>

      {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} onAuthenticated={handleAuthenticated} />}
      {memoryOpen && <SavedMemoryPanel items={savedAnalyses} loading={memoryLoading} error={memoryError} onClose={() => setMemoryOpen(false)} onLoad={handleLoadMemory} onDelete={handleDeleteMemory} />}
    </div>
  )
}

