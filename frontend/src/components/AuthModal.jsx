import { useState } from 'react'
import { signIn, signUp } from '../auth'

export default function AuthModal({ onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signup') {
        const result = await signUp(email.trim(), password)
        if (result.session) {
          onAuthenticated(result.session)
          return
        }
        setNotice('Check your email for a confirmation link, then return here to sign in.')
      } else {
        const session = await signIn(email.trim(), password)
        onAuthenticated(session)
      }
    } catch (err) {
      setError(err.message || 'Could not authenticate. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="w-full max-w-md rounded-2xl border border-[#E0A33A]/30 bg-[#141418] p-5 shadow-2xl shadow-black/60">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">Save your BriefReady memory</h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">Sign in to keep analyses and follow-up chats in your private history. Guest mode stays unsaved.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Close sign-in">✕</button>
        </div>

        <div className="mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-[#0b0b0d] p-1">
          {['login', 'signup'].map((item) => (
            <button key={item} type="button" onClick={() => { setMode(item); setError(''); setNotice('') }} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === item ? 'bg-[#E0A33A] text-[#0b0b0d]' : 'text-zinc-400 hover:text-white'}`}>
              {item === 'login' ? 'Log in' : 'Create account'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-zinc-300">
            Email
            <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E0A33A]" placeholder="you@example.com" />
          </label>
          <label className="block text-xs font-semibold text-zinc-300">
            Password
            <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white outline-none focus:border-[#E0A33A]" placeholder="At least 8 characters" />
          </label>
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
          {notice && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{notice}</p>}
          <button type="submit" disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-[#D4932A] to-[#F0B949] px-4 py-2.5 text-sm font-extrabold text-[#0b0b0d] disabled:opacity-60">
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
        <p className="mt-3 text-center text-[10px] leading-relaxed text-zinc-500">Your saved data is protected by Supabase row-level security and is only visible to your account.</p>
      </section>
    </div>
  )
}
