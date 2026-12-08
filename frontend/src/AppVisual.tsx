import { useMemo, useState } from 'react'

type AppVisualProps = {
  onAnalyze: (request: string) => void
  onOpenWorkspace: () => void
}

type IconProps = { className?: string }

const XMark = ({ className = 'h-5 w-5' }: IconProps) => (
  <img className={`x-mark ${className}`} src="/brand-x.png" alt="" aria-hidden="true" />
)

const GridIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6" />
    <rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const FileIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 2.8h8l4 4V21H6V2.8Z" stroke="currentColor" strokeWidth="1.6" />
    <path d="M14 3v4h4M9 12h6M9 16h6" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const ShieldIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2.8 20 6v5.5c0 4.8-3.4 8.2-8 9.7-4.6-1.5-8-4.9-8-9.7V6l8-3.2Z" stroke="currentColor" strokeWidth="1.6" />
    <path d="m8.8 12 2.1 2.1 4.5-4.7" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const ArrowIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5 12h14M14 7l5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
)

const examples = [
  'Design a fintech dashboard for small teams',
  'Launch a sustainable skincare brand in 6 weeks',
  'Build an AI onboarding flow for our SaaS',
]

const activity = [
  { name: 'Northstar redesign', score: 92, time: '14 min ago' },
  { name: 'Q3 launch campaign', score: 78, time: 'Yesterday' },
  { name: 'Mobile checkout flow', score: 64, time: '2 days ago' },
]

export default function AppVisual({ onAnalyze, onOpenWorkspace }: AppVisualProps) {
  const [request, setRequest] = useState('')
  const [isScanning, setIsScanning] = useState(false)
  const [hasResult, setHasResult] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'briefs'>('overview')

  const words = useMemo(() => request.trim().split(/\s+/).filter(Boolean).length, [request])

  const runAnalysis = () => {
    if (request.trim().length < 10 || isScanning) return
    setIsScanning(true)
    window.setTimeout(() => onAnalyze(request.trim()), 250)
  }

  const chooseExample = (example: string) => {
    setRequest(example)
    setHasResult(false)
  }

  return (
    <div
      className="app-shell min-h-screen text-[#eaf7f5]"
      onMouseMove={(event) => {
        event.currentTarget.style.setProperty('--mouse-x', `${event.clientX}px`)
        event.currentTarget.style.setProperty('--mouse-y', `${event.clientY}px`)
      }}
    >
      <div className="noise" />
      <aside className="sidebar">
        <a className="brand-mark" href="#" aria-label="BriefReady home">
          <span className="brand-symbol"><XMark className="h-7 w-7" /></span>
          <span className="brand-word">BRIEF<span>READY</span></span>
        </a>

        <nav className="mt-10 space-y-2" aria-label="Primary navigation">
          <p className="nav-label">Workspace</p>
          <button className={activeTab === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveTab('overview')}>
            <GridIcon /> Overview <span className="nav-pip" />
          </button>
          <button className={activeTab === 'briefs' ? 'nav-item active' : 'nav-item'} onClick={() => { setActiveTab('briefs'); onOpenWorkspace() }}>
            <FileIcon /> My briefs <span className="count">03</span>
          </button>
        </nav>

        <div className="system-card">
          <div className="flex items-center justify-between">
            <span className="eyebrow">System</span>
            <span className="live-dot">Online</span>
          </div>
          <div className="mt-4 space-y-3">
            <div className="meter-label"><span>Analysis engine</span><span>98%</span></div>
            <div className="meter"><span style={{ width: '98%' }} /></div>
            <div className="meter-label"><span>Context memory</span><span>72%</span></div>
            <div className="meter purple"><span style={{ width: '72%' }} /></div>
          </div>
        </div>

        <div className="profile-row">
          <span className="avatar">AK</span>
          <span><strong>Alex Kim</strong><small>Free workspace</small></span>
          <button aria-label="Account settings">•••</button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="status-strip"><span className="pulse" /> AI analyst active <span className="slash">/</span> secure session</div>
          <div className="top-actions">
            <button className="ghost-button"><ShieldIcon /> Privacy</button>
            <button className="upgrade-button">Upgrade access <ArrowIcon /></button>
          </div>
        </header>

        <div className="content-wrap">
          {activeTab === 'overview' ? (
            <>
              <section className="hero">
                <div>
                  <div className="section-code">01 / INPUT PROTOCOL</div>
                  <h1>Turn vague ideas into<br /><em>execution-ready</em> briefs.</h1>
                  <p>Drop in any rough request. Our AI identifies gaps, asks the right questions, and structures a brief your team can act on.</p>
                </div>
                <div className="hero-orbit" aria-hidden="true">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <XMark className="h-10 w-10" />
                  <span className="orbit-node n1" /><span className="orbit-node n2" /><span className="orbit-node n3" />
                </div>
              </section>

              <section className="input-module">
                <div className="module-corners" />
                <div className="module-header">
                  <span><span className="terminal-caret">&gt;</span> REQUEST_INPUT</span>
                  <span className="mono-muted">{words} WORDS // ENCRYPTED</span>
                </div>
                <textarea
                  value={request}
                  onChange={(event) => { setRequest(event.target.value); setHasResult(false) }}
                  placeholder="Paste a project request, email, Slack message, or a half-formed idea..."
                  aria-label="Project request"
                />
                <div className="module-footer">
                  <span className="hint"><kbd>⌘</kbd><kbd>↵</kbd> to run analysis</span>
                  <button className="analyze-button" disabled={request.trim().length < 10 || isScanning} onClick={runAnalysis}>
                    {isScanning ? <><span className="spinner" /> Scanning request</> : <>Analyze request <XMark className="h-4 w-4" /></>}
                  </button>
                </div>
              </section>

              <div className="sample-row">
                <span className="eyebrow">Try a signal</span>
                {examples.map((example, index) => (
                  <button key={example} onClick={() => chooseExample(example)}><span>0{index + 1}</span>{example}</button>
                ))}
              </div>

              {hasResult ? (
                <section className="result-grid">
                  <article className="score-card">
                    <div className="section-code">ANALYSIS COMPLETE</div>
                    <div className="score-ring"><strong>74</strong><span>/100</span></div>
                    <h2>Promising, but not ready.</h2>
                    <p>We found enough context to build from. Resolve three critical gaps before assigning this request.</p>
                  </article>
                  <article className="signals-card">
                    <div className="signal"><span className="signal-icon cyan">01</span><div><strong>Goal is identifiable</strong><small>The core outcome is clear enough to frame.</small></div><b>CONFIRMED</b></div>
                    <div className="signal"><span className="signal-icon lime">02</span><div><strong>Audience needs definition</strong><small>Name the primary user and their context.</small></div><b>OPEN</b></div>
                    <div className="signal"><span className="signal-icon violet">03</span><div><strong>Success metric missing</strong><small>Add one measurable launch target.</small></div><b>OPEN</b></div>
                  </article>
                </section>
              ) : (
                <section className="dashboard-grid">
                  <article className="readiness-card">
                    <div className="card-topline">
                      <div><span className="section-code">READINESS INDEX</span><h2>Your brief signal</h2></div>
                      <span className="data-tag">LIVE</span>
                    </div>
                    <div className="empty-scan">
                      <div className="scan-visual">
                        <span className="scan-line" />
                        <XMark className="h-8 w-8" />
                      </div>
                      <div>
                        <strong>Awaiting input</strong>
                        <p>Run your first analysis to map clarity, constraints, risks, and missing decisions.</p>
                      </div>
                    </div>
                    <div className="metric-row">
                      {['Clarity', 'Scope', 'Constraints', 'Outcome'].map((metric) => <span key={metric}><i />{metric}<b>--</b></span>)}
                    </div>
                  </article>

                  <article className="activity-card">
                    <div className="card-topline">
                      <div><span className="section-code">RECENT SIGNALS</span><h2>Latest briefs</h2></div>
                      <button>View all <ArrowIcon /></button>
                    </div>
                    <div className="activity-list">
                      {activity.map((item, index) => (
                        <div className="activity-item" key={item.name}>
                          <span className="file-index">0{index + 1}</span>
                          <span><strong>{item.name}</strong><small>{item.time}</small></span>
                          <div className="mini-score"><i style={{ width: `${item.score}%` }} /><b>{item.score}</b></div>
                        </div>
                      ))}
                    </div>
                  </article>
                </section>
              )}
            </>
          ) : (
            <section className="briefs-view">
              <div className="section-code">02 / BRIEF ARCHIVE</div>
              <h1>Stored intelligence.</h1>
              <p>Your analyzed briefs, ordered by most recent activity.</p>
              <div className="brief-table">
                {activity.map((item, index) => (
                  <button key={item.name}>
                    <span className="file-index">0{index + 1}</span>
                    <span><strong>{item.name}</strong><small>Edited {item.time.toLowerCase()}</small></span>
                    <span className="readiness-badge">{item.score}% ready</span>
                    <ArrowIcon />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
