import { ArrowLeft, ArrowRight, KeyRound, LoaderCircle, Phone, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../context/AdminAuthContext'
import { getApiError } from '../lib/api'

export function AdminLoginPage() {
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('+94769716121')
  const [code, setCode] = useState('')
  const [previewCode, setPreviewCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const { admin, loading: authLoading, requestOtp, verifyOtp } = useAdminAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const sendCode = async (event?: FormEvent) => {
    event?.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await requestOtp(phone)
      setPreviewCode(result.previewCode || '')
      setMessage(result.message)
      setCooldown(45)
      setStep('code')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setLoading(false)
    }
  }

  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await verifyOtp(phone, code)
      navigate('/admin')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setLoading(false)
    }
  }

  if (authLoading) return <main className="page-loading"><LoaderCircle className="spin" /> Loading control panel…</main>
  if (admin) return <Navigate to="/admin" replace />

  return (
    <main className="admin-login">
      <div className="admin-login__brand">
        <Link to="/"><img src="/icons/icon.svg" alt="" /><span><strong>CORONA</strong><small>CONTROL CENTER</small></span></Link>
        <div><ShieldCheck size={25} /><h1>Every stay,<br />beautifully managed.</h1><p>Reservations, availability, guests and notifications—together in one secure workspace.</p></div>
        <small>Authorized Hotel Corona staff only.</small>
      </div>
      <div className="admin-login__form-wrap">
        <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to website</Link>
        {step === 'phone' ? (
          <form className="admin-login__card" onSubmit={sendCode}>
            <span className="eyebrow">Secure staff access</span>
            <h2>Welcome back.</h2>
            <p>Choose your hotel phone number. We’ll email a one-time sign-in code to the hotel inbox.</p>
            <label className="field"><span>Hotel phone number</span><div className="input-with-icon"><Phone size={17} /><select value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" required><option value="+94769716121">+94 76 971 6121</option><option value="+94770805462">+94 77 080 5462</option></select></div></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button--gold button--full" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> Sending code…</> : <>Send sign-in code <ArrowRight size={17} /></>}</button>
            <div className="admin-login__secure"><ShieldCheck size={15} /> Password-free, role-restricted access</div>
          </form>
        ) : (
          <form className="admin-login__card" onSubmit={submitCode}>
            <button type="button" className="admin-login__back" onClick={() => { setStep('phone'); setCode(''); setError('') }}><ArrowLeft size={15} /> Change number</button>
            <span className="eyebrow">Check the hotel inbox</span>
            <h2>Enter your code.</h2>
            <p>{message || 'A six-digit sign-in code was emailed to the hotel inbox.'}</p>
            {previewCode && <div className="otp-preview"><KeyRound size={18} /><div><strong>Local preview code</strong><span>{previewCode}</span><small>Shown only while notifications are in safe dry-run mode.</small></div></div>}
            <label className="field"><span>Six-digit code</span><input className="otp-input" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="000000" autoFocus /></label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button--gold button--full" disabled={loading || code.length !== 6}>{loading ? <><LoaderCircle className="spin" size={17} /> Verifying…</> : <>Open dashboard <ArrowRight size={17} /></>}</button>
            <button type="button" className="admin-login__resend" disabled={loading || cooldown > 0} onClick={() => void sendCode()}>{cooldown > 0 ? <><RotateCcw size={15} /> Resend in {cooldown}s</> : <><RotateCcw size={15} /> Resend code</>}</button>
            <div className="admin-login__secure"><ShieldCheck size={15} /> Codes expire after 5 minutes and can be used once</div>
          </form>
        )}
      </div>
    </main>
  )
}
