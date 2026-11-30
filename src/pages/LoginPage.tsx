import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getApiError } from '../lib/api'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/account'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate(redirect.startsWith('/') ? redirect : '/account')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-page__visual">
        <img src="/images/hotel2.jpg" alt="Hotel Corona garden welcome" />
        <div className="auth-page__visual-overlay" />
        <Link to="/" className="back-link back-link--light"><ArrowLeft size={16} /> Back to Hotel Corona</Link>
        <div className="auth-page__quote"><span>HIKKADUWA · SRI LANKA</span><h1>Your stay,<br /><em>all in one place.</em></h1><p>Manage reservations, keep your details handy and get back to planning the good part.</p></div>
      </div>
      <div className="auth-page__form-wrap">
        <div className="auth-card">
          <span className="eyebrow">Guest portal</span>
          <h2>Welcome back.</h2>
          <p>Sign in to view and manage your reservations.</p>
          <form onSubmit={submit}>
            <label className="field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required placeholder="you@example.com" /></label>
            <label className="field"><span>Password</span><div className="password-input"><input type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required placeholder="Your password" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button--dark button--full" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> Signing in…</> : <>Sign in <ArrowRight size={17} /></>}</button>
          </form>
          <div className="auth-card__divider"><span>New to Hotel Corona?</span></div>
          <Link to={`/register?redirect=${encodeURIComponent(redirect)}`} className="button button--outline button--full">Create guest account</Link>
          <div className="auth-card__secure"><LockKeyhole size={15} /> Your details are private and secure.</div>
        </div>
        <Link to="/admin/login" className="staff-link">Hotel staff? Open the control dashboard</Link>
      </div>
    </main>
  )
}
