import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import PasswordInput from './PasswordInput.jsx'

const MESSAGES = {
  'Invalid login credentials': 'Λάθος email ή κωδικός.',
  'Email not confirmed': 'Δεν έχει επιβεβαιωθεί το email. Ανοίξτε το μήνυμα που σας ήρθε.',
  'User already registered': 'Υπάρχει ήδη λογαριασμός με αυτό το email. Πατήστε «Σύνδεση».',
}

export default function Login() {
  const [mode, setMode] = useState('login') // login | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    const redirectTo = window.location.origin + window.location.pathname
    let res
    if (mode === 'login') res = await supabase.auth.signInWithPassword({ email, password })
    else if (mode === 'signup') res = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
    else res = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    setBusy(false)
    if (res.error) return setError(MESSAGES[res.error.message] || res.error.message)
    if (mode === 'signup' && !res.data.session) setMsg('Σας στείλαμε email επιβεβαίωσης. Πατήστε τον σύνδεσμο και μετά συνδεθείτε.')
    if (mode === 'reset') setMsg('Σας στείλαμε email για αλλαγή κωδικού.')
  }

  return (
    <div className="login">
      <div className="card login-card">
        <div className="logo" aria-hidden>💶</div>
        <h1>Χαρτζιλίκι</h1>
        <p className="muted">Καταγραφή χρημάτων για τα παιδιά</p>
        <form onSubmit={submit}>
          <label className="field">
            <span className="label">Email</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {mode !== 'reset' && (
            <label className="field">
              <span className="label">Κωδικός</span>
              <PasswordInput autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
          )}
          {error && <p className="error">{error}</p>}
          {msg && <p className="ok-text">{msg}</p>}
          <button className="btn primary full" disabled={busy}>
            {mode === 'login' ? 'Σύνδεση' : mode === 'signup' ? 'Δημιουργία λογαριασμού' : 'Αποστολή email'}
          </button>
        </form>
        <div className="login-links">
          {mode !== 'login' && <button className="link" onClick={() => setMode('login')}>Έχω λογαριασμό</button>}
          {mode !== 'signup' && <button className="link" onClick={() => setMode('signup')}>Νέος λογαριασμός</button>}
          {mode !== 'reset' && <button className="link" onClick={() => setMode('reset')}>Ξέχασα τον κωδικό</button>}
        </div>
      </div>
    </div>
  )
}
