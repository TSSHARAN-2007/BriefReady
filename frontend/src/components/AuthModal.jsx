import { useState } from 'react'
import {
  createOrganization, joinOrganization, requestPasswordReset, resendSignupOtp,
  sendOrganizationCode, signIn, signUp, updatePassword, verifySignup,
} from '../auth'

const OPTIONS = [
  ['login', 'Sign in'], ['signup', 'Sign up'], ['createOrg', 'Create organization'], ['joinOrg', 'Join organization'],
]

export default function AuthModal({ onClose, onAuthenticated, session, recovery = false }) {
  const [mode, setMode] = useState(recovery ? 'reset' : 'login')
  const [email, setEmail] = useState(session?.user?.email || '')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [orgName, setOrgName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [step, setStep] = useState('form')

  const changeMode = (next) => { setMode(next); setError(''); setNotice(''); setStep('form') }
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    const cleanEmail = email.trim()
    try {
      if (mode === 'signup') {
        if (step === 'verify') {
          const result = await verifySignup(cleanEmail, otp)
          onAuthenticated(result)
          return
        }
        const result = await signUp(cleanEmail, password)
        if (result.session) {
          onAuthenticated(result.session)
          return
        }
        setStep('verify')
        setNotice('A verification code was sent to your email. Enter the code to finish creating your account.')
      } else if (mode === 'login') {
        const result = await signIn(cleanEmail, password)
        onAuthenticated(result)
      } else if (mode === 'forgot') {
        await requestPasswordReset(cleanEmail)
        setNotice('If an account exists for that address, Supabase will send a password reset link. Open it here to choose your new password.')
      } else if (mode === 'reset') {
        if (!session?.access_token) throw new Error('Open the password reset link from your email in this browser, then choose a new password.')
        onAuthenticated(await updatePassword(session, password))
      } else if (mode === 'createOrg') {
        if (!session?.access_token) throw new Error('Sign in first, then create your organization.')
        const created = await createOrganization(session, orgName)
        try {
          await sendOrganizationCode(session, created)
          setNotice(`Organization “${created.organization_name}” is ready. Its six-character join code was emailed to ${session.user.email}.`)
        } catch (mailError) {
          setNotice(`Organization “${created.organization_name}” is ready, but the email could not be sent. Share this code securely: ${created.invite_code}. Configure the organization email sender to send it automatically.`)
          setError(mailError.message || 'Email delivery is not configured.')
        }
      } else if (mode === 'joinOrg') {
        if (!session?.access_token) throw new Error('Sign in first, then join your organization.')
        const joined = await joinOrganization(session, joinCode)
        setNotice(`You joined “${joined.organization_name}”. Shared projects are available from Team workspace.`)
      }
    } catch (err) {
      setError(err.message || 'Please check your details and try again.')
    } finally { setBusy(false) }
  }

  const resend = async () => {
    setBusy(true); setError(''); setNotice('')
    try { await resendSignupOtp(email.trim()); setNotice('A new verification code was sent.') }
    catch (err) { setError(err.message || 'Could not resend the code.') }
    finally { setBusy(false) }
  }

  const accountMode = ['login', 'signup', 'forgot', 'reset'].includes(mode)
  const signedIn = Boolean(session?.access_token)
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="w-full max-w-lg rounded-2xl border border-[#E0A33A]/30 bg-[#141418] p-5 shadow-2xl shadow-black/60">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-extrabold text-white">{accountMode ? 'Your BriefReady workspace' : 'Team collaboration'}</h2><p className="mt-1 text-xs leading-relaxed text-zinc-400">{accountMode ? 'Sign in or create an account to save briefs. Guest work remains available.' : 'Organization members can share and edit project briefs together.'}</p></div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Close sign-in">✕</button>
        </div>
        {mode !== 'forgot' && mode !== 'reset' && <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0b0b0d] p-1 sm:grid-cols-4">
          {OPTIONS.map(([value, label]) => <button key={value} type="button" onClick={() => changeMode(value)} className={`rounded-lg px-2 py-2 text-[10px] font-bold sm:text-xs ${mode === value ? 'bg-[#E0A33A] text-[#0b0b0d]' : 'text-zinc-400 hover:text-white'}`}>{label}</button>)}
        </div>}
        {(mode === 'forgot' || mode === 'reset') && <button type="button" onClick={() => changeMode('login')} className="mt-4 text-xs text-[#F5C56B] hover:underline">← Back to sign in</button>}

        <form onSubmit={submit} className="mt-4 space-y-3">
          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && <label className="block text-xs font-semibold text-zinc-300">Email
            <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E0A33A]" placeholder="you@example.com" />
          </label>}
          {(mode === 'login' || mode === 'signup' || mode === 'reset') && <label className="block text-xs font-semibold text-zinc-300">{mode === 'reset' ? 'New password' : 'Password'}
            <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={4} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E0A33A]" placeholder="At least 4 characters" />
          </label>}
          {mode === 'signup' && step === 'verify' && <label className="block text-xs font-semibold text-zinc-300">Email verification code
            <input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={8} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\s/g, ''))} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm tracking-[.25em] text-white outline-none focus:border-[#E0A33A]" placeholder="Enter code from email" />
          </label>}
          {mode === 'createOrg' && <label className="block text-xs font-semibold text-zinc-300">Organization name
            <input required minLength={2} maxLength={80} value={orgName} onChange={(event) => setOrgName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E0A33A]" placeholder="Your team or organization" />
          </label>}
          {mode === 'joinOrg' && <label className="block text-xs font-semibold text-zinc-300">Six-character organization code
            <input required minLength={6} maxLength={6} autoCapitalize="characters" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ''))} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm tracking-[.25em] text-white outline-none focus:border-[#E0A33A]" placeholder="ABC234" />
          </label>}
          {!accountMode && !signedIn && <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs text-amber-100">You can browse as a guest. Sign in with the first tab before creating or joining an organization.</p>}
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
          {notice && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{notice}</p>}
          <button type="submit" disabled={busy || (mode === 'signup' && step === 'verify' && otp.length < 6)} className="w-full rounded-xl bg-gradient-to-r from-[#D4932A] to-[#F0B949] px-4 py-2.5 text-sm font-extrabold text-[#0b0b0d] disabled:opacity-60">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'signup' ? step === 'verify' ? 'Verify email code' : 'Send verification code' : mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Save new password' : mode === 'createOrg' ? 'Create organization' : 'Join organization'}
          </button>
          {mode === 'login' && <button type="button" className="w-full text-center text-xs text-[#F5C56B] hover:underline" onClick={() => changeMode('forgot')}>Forgot password?</button>}
          {mode === 'signup' && step === 'verify' && <button type="button" disabled={busy} className="w-full text-center text-xs text-[#F5C56B] hover:underline disabled:opacity-50" onClick={resend}>Resend verification code</button>}
        </form>
        <p className="mt-4 text-center text-[10px] leading-relaxed text-zinc-500">Organizations support up to 25 members. Only organization members can access that organization’s projects.</p>
      </section>
    </div>
  )
}

