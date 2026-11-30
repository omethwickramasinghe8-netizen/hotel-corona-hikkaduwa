import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getApiError } from '../lib/api'

export function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/account'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await register(form)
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
        <img src="/images/hotel5.jpg" alt="Deluxe Apartment at Hotel Corona" />
        <div className="auth-page__visual-overlay" />
        <Link to="/" className="back-link back-link--light"><ArrowLeft size={16} /> Back to Hotel Corona</Link>
        <div className="auth-page__quote"><span>YOUR HIKKADUWA HOME</span><h1>Make yourself<br /><em>at home.</em></h1><p>Create a guest account for faster reservations and easy booking management.</p></div>
      </div>
      <div className="auth-page__form-wrap">
        <div className="auth-card">
          <span className="eyebrow">Guest portal</span>
          <h2>Create your account.</h2>
          <p>It only takes a moment.</p>
          <form onSubmit={submit}>
            <label className="field"><span>Full name</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoComplete="name" required placeholder="Your full name" /></label>
            <label className="field"><span>Email address</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" required placeholder="you@example.com" /></label>
            <label className="field"><span>Phone number</span><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" required placeholder="+94 77 123 4567" /></label>
            <label className="field"><span>Password</span><div className="password-input"><input type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} autoComplete="new-password" minLength={8} required placeholder="At least 8 characters" /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button--dark button--full" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> Creating account…</> : <>Create account <ArrowRight size={17} /></>}</button>
          </form>
          <div className="auth-card__divider"><span>Already have an account?</span></div>
          <Link to={`/login?redirect=${encodeURIComponent(redirect)}`} className="button button--outline button--full">Sign in</Link>
        </div>
      </div>
    </main>
  )
}
