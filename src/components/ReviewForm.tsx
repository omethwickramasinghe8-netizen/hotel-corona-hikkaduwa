import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2, LoaderCircle, Send, Star } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api, getApiError } from '../lib/api'
import type { Review } from '../lib/types'

const initialForm = { name: '', email: '', country: '', rating: 5, title: '', comment: '', website: '' }

export function ReviewForm({ onSubmitted }: { onSubmitted: (review: Review) => void }) {
  const [form, setForm] = useState(initialForm)
  const [hoverRating, setHoverRating] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const reduceMotion = useReducedMotion()

  const update = (key: keyof typeof initialForm, value: string | number) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await api<{ review: Review; message: string }>('/api/reviews', {
        method: 'POST',
        body: JSON.stringify(form),
      })
      onSubmitted(result.review)
      setSubmitted(true)
      setForm(initialForm)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="review-form-wrap">
      <AnimatePresence mode="wait">
        {submitted ? (
          <motion.div key="success" className="review-success" initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <CheckCircle2 size={34} /><h3>Thank you for your review.</h3><p>Your story has been sent to the hotel team and will appear here once approved.</p><button className="button button--outline-light button--small" onClick={() => setSubmitted(false)}>Write another review</button>
          </motion.div>
        ) : (
          <motion.form key="form" className="review-form" onSubmit={submit} initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <div className="review-form__intro"><span className="eyebrow eyebrow--light">Share your stay</span><h3>Been our guest?</h3><p>Tell future travellers what made your Hikkaduwa stay special.</p></div>
            <div className="review-form__fields">
              <div className="review-form__rating"><span>Your rating</span><div role="radiogroup" aria-label="Star rating">{[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" role="radio" aria-checked={form.rating === rating} aria-label={`${rating} star${rating === 1 ? '' : 's'}`} onMouseEnter={() => setHoverRating(rating)} onMouseLeave={() => setHoverRating(0)} onClick={() => update('rating', rating)}><Star size={25} fill={rating <= (hoverRating || form.rating) ? 'currentColor' : 'none'} /></button>)}</div></div>
              <div className="form-grid">
                <label className="field"><span>Your name</span><input value={form.name} onChange={(event) => update('name', event.target.value)} minLength={2} maxLength={100} required placeholder="e.g. Alex" /></label>
                <label className="field"><span>Email (not published)</span><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} maxLength={160} required placeholder="you@example.com" /></label>
                <label className="field field--full"><span>Country</span><input value={form.country} onChange={(event) => update('country', event.target.value)} maxLength={80} placeholder="e.g. United Kingdom" /></label>
                <label className="field field--full"><span>Review title</span><input value={form.title} onChange={(event) => update('title', event.target.value)} minLength={3} maxLength={120} required placeholder="Sum up your stay in a few words" /></label>
                <label className="field field--full"><span>Your review</span><textarea value={form.comment} onChange={(event) => update('comment', event.target.value)} minLength={20} maxLength={1500} rows={4} required placeholder="What did you enjoy? How was the room, location and team?" /><small>{form.comment.length}/1500</small></label>
                <label className="review-honeypot" aria-hidden="true">Website<input value={form.website} onChange={(event) => update('website', event.target.value)} tabIndex={-1} autoComplete="off" /></label>
              </div>
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="button button--gold" disabled={loading}>{loading ? <><LoaderCircle className="spin" size={17} /> Sending review…</> : <>Submit review <Send size={16} /></>}</button>
              <small className="review-form__note">Reviews are moderated by Hotel Corona before publication.</small>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
