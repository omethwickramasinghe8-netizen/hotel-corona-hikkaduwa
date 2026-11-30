import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, getApiError } from '../lib/api'
import { addDays, format } from 'date-fns'
import { defaultDates, nightsBetween, prettyDate } from '../lib/dates'
import { defaultSiteSettings, formatLKR, hotel } from '../lib/hotel'
import type { Reservation, Room, SiteSettings } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { AvailabilityCalendar } from '../components/AvailabilityCalendar'
import { Reveal } from '../components/Reveal'

interface AvailabilityResult {
  available: boolean
  nights: number
  originalNightlyRate: number
  discountPercent: number
  nightlyRate: number
  total: number
  availableRooms: number
  message?: string
  discount?: { id: string; name: string; percent: number } | null
}

export function BookingPage() {
  const [params] = useSearchParams()
  const initial = defaultDates()
  const [rooms, setRooms] = useState<Room[]>([])
  const [settings, setSettings] = useState<SiteSettings>(defaultSiteSettings)
  const [roomId, setRoomId] = useState(params.get('room') || 'deluxe-queen')
  const [checkIn, setCheckIn] = useState(params.get('checkIn') || initial.checkIn)
  const [checkOut, setCheckOut] = useState(params.get('checkOut') || initial.checkOut)
  const [adults, setAdults] = useState(Number(params.get('adults')) || 2)
  const [children, setChildren] = useState(0)
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [step, setStep] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [terms, setTerms] = useState(false)
  const { user, register } = useAuth()

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    passportNumber: '',
    password: '',
    country: 'Sri Lanka',
    notes: '',
  })

  const selectedRoom = rooms.find((room) => room.id === roomId) || rooms[0]
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0

  useEffect(() => {
    Promise.all([
      api<{ rooms: Room[] }>('/api/rooms'),
      api<{ settings: SiteSettings }>('/api/settings'),
    ]).then(([roomResult, settingsResult]) => {
      setRooms(roomResult.rooms)
      setSettings(settingsResult.settings)
      if (!roomResult.rooms.some((room) => room.id === roomId)) setRoomId(roomResult.rooms[0]?.id || '')
    }).catch((reason) => setError(getApiError(reason)))
  }, [])

  useEffect(() => {
    if (user) {
      setForm((current) => ({ ...current, name: user.name, email: user.email, phone: user.phone }))
    }
  }, [user])

  useEffect(() => {
    if (!selectedRoom || !checkIn || !checkOut || checkOut <= checkIn) {
      setAvailability(null)
      return
    }
    let active = true
    setChecking(true)
    const query = new URLSearchParams({ roomId, checkIn, checkOut, adults: String(adults), children: String(children) })
    api<AvailabilityResult>(`/api/availability?${query.toString()}`)
      .then((result) => { if (active) setAvailability(result) })
      .catch((reason) => { if (active) { setAvailability(null); setError(getApiError(reason)) } })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [roomId, checkIn, checkOut, adults, children, selectedRoom])

  const total = availability?.total ?? (selectedRoom ? selectedRoom.rate * Math.max(nights, 0) : 0)
  const canContinue = Boolean(selectedRoom && availability?.available && nights > 0 && adults + children <= selectedRoom.maxGuests)

  const continueToDetails = () => {
    setError('')
    if (!canContinue) {
      setError(availability?.message || 'Please choose available dates and a room for your party.')
      return
    }
    setStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submitReservation = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!terms) {
      setError('Please accept the reservation terms to continue.')
      return
    }
    if (!availability?.available || !selectedRoom) {
      setError('Your selected dates are no longer available. Please go back and choose new dates.')
      return
    }
    setSubmitting(true)
    try {
      if (!user) {
        await register({ name: form.name, email: form.email, phone: form.phone, password: form.password })
      }
      const result = await api<{ reservation: Reservation }>('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({
          roomId,
          checkIn,
          checkOut,
          adults,
          children,
          guestName: form.name,
          guestEmail: form.email,
          guestPhone: form.phone,
          passportNumber: form.passportNumber,
          country: form.country,
          notes: form.notes,
        }),
      })
      setReservation(result.reservation)
      setStep(3)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setSubmitting(false)
    }
  }

  const summary = useMemo(() => (
    <aside className="booking-summary">
      <div className="booking-summary__image">
        <img src={selectedRoom?.image || '/images/hotel1.jpg'} alt={selectedRoom?.name || 'Hotel Corona room'} />
        <span><ShieldCheck size={15} /> Best direct care</span>
      </div>
      <div className="booking-summary__body">
        <span className="eyebrow">Your stay</span>
        <h3>{selectedRoom?.name || 'Loading rooms…'}</h3>
        <div className="booking-summary__dates">
          <div><CalendarDays size={18} /><span><small>Check-in</small><strong>{checkIn ? prettyDate(checkIn) : '—'}</strong><em>from {settings.checkIn}</em></span></div>
          <ArrowRight size={16} />
          <div><CalendarDays size={18} /><span><small>Check-out</small><strong>{checkOut ? prettyDate(checkOut) : '—'}</strong><em>by {settings.checkOut}</em></span></div>
        </div>
        <div className="booking-summary__line"><span><Users size={16} /> {adults} adult{adults > 1 ? 's' : ''}{children ? `, ${children} child` : ''}</span><span>{nights || 0} night{nights === 1 ? '' : 's'}</span></div>
        {selectedRoom && (
          <div className="booking-summary__price">
            {Boolean(availability?.discountPercent) && <div className="booking-summary__discount"><span>{availability?.discount?.name || 'Special offer'} · {availability?.discountPercent}% off</span><strong>-{formatLKR(((availability?.originalNightlyRate || 0) - (availability?.nightlyRate || 0)) * (nights || 0))}</strong></div>}
            <div><span>{formatLKR(availability?.nightlyRate || selectedRoom.rate)} × {nights || 0} nights</span><strong>{formatLKR(total)}</strong></div>
            <div><span>Taxes & fees</span><strong>Confirmed by hotel</strong></div>
            <div className="booking-summary__total"><span>Estimated total</span><strong>{formatLKR(total)}</strong></div>
          </div>
        )}
        <div className="booking-summary__notice"><CreditCard size={17} /><span><strong>No online payment</strong>Pay at the hotel after your reservation is personally confirmed.</span></div>
      </div>
    </aside>
  ), [selectedRoom, checkIn, checkOut, adults, children, nights, availability, total, settings.checkIn, settings.checkOut])

  return (
    <main className="booking-page">
      <div className="booking-page__top container">
        <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to hotel</Link>
        <div className="booking-steps" aria-label="Booking progress">
          {['Your stay', 'Your details', 'Request received'].map((label, index) => (
            <div key={label} className={`booking-step ${step >= index + 1 ? 'is-active' : ''} ${step > index + 1 ? 'is-complete' : ''}`}>
              <span>{step > index + 1 ? <Check size={15} /> : index + 1}</span><strong>{label}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="container booking-layout">
        <div className="booking-main">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.section key="stay" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <div className="booking-title">
                  <span className="eyebrow">Reserve your escape</span>
                  <h1>Find your perfect stay.</h1>
                  <p>Choose your dates and room. We’ll check live availability instantly.</p>
                </div>
                <div className="booking-panel">
                  <div className="booking-panel__heading"><CalendarDays size={20} /><div><h2>When would you like to stay?</h2><p>Select check-in and check-out dates on the calendar.</p></div></div>
                  <AvailabilityCalendar checkIn={checkIn} checkOut={checkOut} onChange={(start, end) => { setCheckIn(start); setCheckOut(end); setError('') }} months={2} />
                  <div className="booking-quick-fields">
                    <label><span>Check-in</span><input type="date" value={checkIn} min={format(new Date(), 'yyyy-MM-dd')} onChange={(event) => { setCheckIn(event.target.value); if (event.target.value >= checkOut) setCheckOut(format(addDays(new Date(`${event.target.value}T12:00:00`), 1), 'yyyy-MM-dd')) }} /></label>
                    <label><span>Check-out</span><input type="date" value={checkOut} min={checkIn ? format(addDays(new Date(`${checkIn}T12:00:00`), 1), 'yyyy-MM-dd') : undefined} onChange={(event) => setCheckOut(event.target.value)} /></label>
                    <label><span>Adults</span><div className="select-wrap"><select value={adults} onChange={(event) => setAdults(Number(event.target.value))}><option value={1}>1 adult</option><option value={2}>2 adults</option></select><ChevronDown size={15} /></div></label>
                    <label><span>Children</span><div className="select-wrap"><select value={children} onChange={(event) => setChildren(Number(event.target.value))}><option value={0}>None</option><option value={1}>1 child</option></select><ChevronDown size={15} /></div></label>
                  </div>
                </div>

                <div className="booking-panel">
                  <div className="booking-panel__heading"><Sparkles size={20} /><div><h2>Choose your room</h2><p>Both room types include air conditioning, Wi-Fi and a private bathroom.</p></div></div>
                  <div className="booking-room-list">
                    {rooms.map((room) => {
                      const overCapacity = adults + children > room.maxGuests
                      return (
                        <button
                          type="button"
                          key={room.id}
                          className={`booking-room ${roomId === room.id ? 'is-selected' : ''}`}
                          onClick={() => { setRoomId(room.id); setError('') }}
                          disabled={overCapacity || !room.active}
                        >
                          <img src={room.image} alt={room.name} />
                          <div className="booking-room__content">
                            <div className="booking-room__title"><h3>{room.name}</h3><span>{room.size} m²</span></div>
                            <p>{room.bed} · Up to {room.maxGuests} guests · Garden view</p>
                            <ul>{room.features.slice(0, 3).map((feature) => <li key={feature}><Check size={13} /> {feature}</li>)}</ul>
                            {overCapacity && <small>Not suitable for {adults + children} guests</small>}
                          </div>
                          <div className="booking-room__price"><strong>{formatLKR(availability?.nightlyRate && roomId === room.id ? availability.nightlyRate : room.rate)}</strong><span>/ night</span></div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className={`availability-result ${availability?.available ? 'is-available' : ''}`}>
                  {checking ? <><LoaderCircle className="spin" size={19} /> Checking live availability…</> : availability ? (
                    <>{availability.available ? <CheckCircle2 size={20} /> : <Clock3 size={20} />}<span>{availability.message || (availability.available ? `${availability.availableRooms} room${availability.availableRooms === 1 ? '' : 's'} available for your dates.` : 'No rooms available for these dates.')}</span></>
                  ) : <><CalendarDays size={19} /><span>Select a check-out date to see availability.</span></>}
                </div>
                {error && <div className="form-error" role="alert">{error}</div>}
                <div className="booking-actions"><span><LockKeyhole size={15} /> Secure reservation request</span><button className="button button--dark" onClick={continueToDetails} disabled={!canContinue || checking}>Continue to details <ArrowRight size={17} /></button></div>
              </motion.section>
            )}

            {step === 2 && (
              <motion.section key="details" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                <div className="booking-title">
                  <span className="eyebrow">Almost there</span>
                  <h1>Who’s checking in?</h1>
                  <p>{user ? 'Confirm your contact details and any special requests.' : 'Create your guest account to reserve and manage your stay.'}</p>
                </div>
                {!user && (
                  <div className="booking-login-note"><UserRound size={19} /><span>Already booked with us? <Link to="/login?redirect=/book">Sign in</Link> to use your saved details.</span></div>
                )}
                <form className="booking-panel guest-form" onSubmit={submitReservation}>
                  <div className="booking-panel__heading"><UserRound size={20} /><div><h2>Guest details</h2><p>We’ll use these details to confirm your reservation.</p></div></div>
                  <div className="form-grid">
                    <label className="field field--full"><span>Full name *</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoComplete="name" required placeholder="As shown on your ID" /></label>
                    <label className="field"><span>Email address *</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" required={!user} readOnly={Boolean(user)} placeholder="you@example.com" /></label>
                    <label className="field"><span>Phone number *</span><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} autoComplete="tel" required placeholder="+94 77 123 4567" /></label>
                    <label className="field"><span>Passport / ID number *</span><input value={form.passportNumber} onChange={(event) => setForm({ ...form, passportNumber: event.target.value.toUpperCase() })} autoComplete="off" minLength={5} maxLength={30} required placeholder="As shown on your passport or ID" /></label>
                    {!user && <label className="field"><span>Create password *</span><input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} autoComplete="new-password" minLength={8} required placeholder="At least 8 characters" /></label>}
                    <label className="field"><span>Country / region</span><div className="select-wrap"><select value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })}><option>Sri Lanka</option><option>United Kingdom</option><option>Russia</option><option>Germany</option><option>France</option><option>India</option><option>Australia</option><option>Other</option></select><ChevronDown size={15} /></div></label>
                    <label className="field field--full"><span>Special requests <small>(optional)</small></span><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} rows={4} maxLength={1000} placeholder="Arrival time, accessibility needs, celebrations or anything else we should know…" /></label>
                  </div>
                  <div className="booking-policy-grid">
                    <div><Clock3 size={18} /><span><strong>Check-in from {settings.checkIn}</strong>Check-out by {settings.checkOut}</span></div>
                    <div><Phone size={18} /><span><strong>Need help?</strong><a href={`tel:${hotel.phonePrimaryRaw}`}>{hotel.phonePrimary}</a></span></div>
                  </div>
                  <label className="terms-check"><input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} /><span>I understand this is a reservation request, the hotel will confirm availability and the final rate, and no payment is taken online. I accept the <Link to="/#faq">house rules and cancellation policy</Link>.</span></label>
                  {error && <div className="form-error" role="alert">{error}</div>}
                  <div className="booking-actions"><button type="button" className="button button--ghost" onClick={() => setStep(1)}><ArrowLeft size={16} /> Change stay</button><button className="button button--gold" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle className="spin" size={17} /> Sending request…</> : <>Request reservation <ArrowRight size={17} /></>}</button></div>
                </form>
              </motion.section>
            )}

            {step === 3 && reservation && (
              <motion.section key="success" className="booking-success" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
                <div className="booking-success__icon"><CheckCircle2 size={42} /></div>
                <span className="eyebrow">Request received</span>
                <h1>Your Hikkaduwa stay<br />starts <em>here.</em></h1>
                <p>Thank you, {reservation.guestName.split(' ')[0]}. Your reservation request has been sent to the hotel. The team will contact you on <strong>{reservation.guestPhone}</strong> to confirm your room and final rate.</p>
                <div className="booking-success__code"><small>Reservation reference</small><strong>{reservation.code}</strong><span className={`status status--${reservation.status}`}>{reservation.status}</span></div>
                <div className="booking-success__details">
                  <div><span>Room</span><strong>{reservation.roomName}</strong></div>
                  <div><span>Check-in</span><strong>{prettyDate(reservation.checkIn)}</strong></div>
                  <div><span>Check-out</span><strong>{prettyDate(reservation.checkOut)}</strong></div>
                  <div><span>Guests</span><strong>{reservation.adults + reservation.children}</strong></div>
                  <div><span>Estimated total</span><strong>{formatLKR(reservation.total)}</strong></div>
                  <div><span>Payment</span><strong>Pay at hotel</strong></div>
                </div>
                <div className="booking-success__notice"><ShieldCheck size={18} /> Your dates are held while the hotel reviews your request. You can view or cancel the request from your guest account.</div>
                <div className="booking-success__actions"><Link to="/account" className="button button--dark">View my reservations <ArrowRight size={17} /></Link><Link to="/" className="button button--ghost">Back to hotel</Link></div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
        {step !== 3 && <Reveal className="booking-summary-wrap">{summary}</Reveal>}
      </div>
      <div className="container booking-help"><MapPin size={16} /><span>Booking direct means a personal response from the Hotel Corona team.</span><a href={`tel:${hotel.phonePrimaryRaw}`}>Need help? Call {hotel.phonePrimary}</a></div>
    </main>
  )
}
