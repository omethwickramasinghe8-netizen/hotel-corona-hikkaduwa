import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CalendarDays, LoaderCircle, LogOut, MapPin, Phone, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, getApiError } from '../lib/api'
import { prettyDate } from '../lib/dates'
import { formatLKR, hotel } from '../lib/hotel'
import type { Reservation } from '../lib/types'

export function AccountPage() {
  const { user, loading, logout } = useAuth()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const loadReservations = async () => {
    setFetching(true)
    try {
      const result = await api<{ reservations: Reservation[] }>('/api/account/reservations')
      setReservations(result.reservations)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setFetching(false)
    }
  }

  useEffect(() => {
    if (user) void loadReservations()
  }, [user])

  const filtered = useMemo(() => reservations.filter((reservation) => {
    const upcoming = reservation.checkOut >= new Date().toISOString().slice(0, 10) && reservation.status !== 'cancelled'
    return tab === 'upcoming' ? upcoming : !upcoming || reservation.status === 'cancelled'
  }), [reservations, tab])

  const cancelReservation = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    setError('')
    try {
      await api(`/api/account/reservations/${cancelTarget.id}/cancel`, { method: 'PATCH' })
      setReservations((current) => current.map((item) => item.id === cancelTarget.id ? { ...item, status: 'cancelled' } : item))
      setCancelTarget(null)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setCancelling(false)
    }
  }

  if (loading) return <main className="page-loading"><LoaderCircle className="spin" /> Loading your account…</main>
  if (!user) return <Navigate to="/login?redirect=/account" replace />

  return (
    <main className="account-page">
      <div className="account-hero">
        <div className="container">
          <span className="eyebrow eyebrow--light">Guest portal</span>
          <h1>Welcome back, <em>{user.name.split(' ')[0]}.</em></h1>
          <p>Your Hikkaduwa stays, all in one place.</p>
        </div>
      </div>
      <div className="container account-layout">
        <aside className="account-sidebar">
          <div className="account-profile"><span>{user.name.charAt(0)}</span><div><strong>{user.name}</strong><small>{user.email}</small></div></div>
          <nav><button className={tab === 'upcoming' ? 'is-active' : ''} onClick={() => setTab('upcoming')}><CalendarDays size={17} /> Upcoming stays</button><button className={tab === 'past' ? 'is-active' : ''} onClick={() => setTab('past')}><CalendarDays size={17} /> Past & cancelled</button><Link to="/book"><ArrowRight size={17} /> New reservation</Link></nav>
          <div className="account-sidebar__help"><Phone size={18} /><strong>Need a hand?</strong><p>Our team is here 24 hours.</p><a href={`tel:${hotel.phonePrimaryRaw}`}>{hotel.phonePrimary}</a></div>
          <button className="account-logout" onClick={() => void logout()}><LogOut size={16} /> Sign out</button>
        </aside>
        <section className="account-content">
          <div className="account-content__heading"><div><h2>{tab === 'upcoming' ? 'Your upcoming stays' : 'Past & cancelled stays'}</h2><p>{filtered.length} reservation{filtered.length === 1 ? '' : 's'}</p></div><Link to="/book" className="button button--dark button--small">Book another stay <ArrowRight size={15} /></Link></div>
          {error && <div className="form-error" role="alert">{error}</div>}
          {fetching ? <div className="page-loading"><LoaderCircle className="spin" /> Loading reservations…</div> : filtered.length === 0 ? (
            <div className="empty-state"><CalendarDays size={34} /><h3>No reservations here yet.</h3><p>Your next Hikkaduwa story is waiting.</p><Link to="/book" className="button button--gold">Check availability <ArrowRight size={16} /></Link></div>
          ) : (
            <div className="reservation-list">
              {filtered.map((reservation) => (
                <article className="reservation-card" key={reservation.id}>
                  <div className="reservation-card__head"><div><span>Reservation</span><strong>{reservation.code}</strong></div><span className={`status status--${reservation.status}`}>{reservation.status}</span></div>
                  <div className="reservation-card__body">
                    <img src={reservation.roomId === 'deluxe-apartment' ? '/images/hotel5.jpg' : '/images/hotel1.jpg'} alt={reservation.roomName} />
                    <div className="reservation-card__info"><h3>{reservation.roomName}</h3><p><MapPin size={14} /> Hotel Corona Hikkaduwa</p><div className="reservation-card__dates"><span><small>Check-in</small><strong>{prettyDate(reservation.checkIn)}</strong></span><ArrowRight size={15} /><span><small>Check-out</small><strong>{prettyDate(reservation.checkOut)}</strong></span></div></div>
                    <div className="reservation-card__total"><small>Estimated total</small><strong>{formatLKR(reservation.total)}</strong><span>{reservation.adults + reservation.children} guests · {reservation.nights} nights</span></div>
                  </div>
                  <div className="reservation-card__foot"><span>Pay at hotel · Confirmation by hotel</span>{['pending', 'confirmed'].includes(reservation.status) && reservation.checkIn >= new Date().toISOString().slice(0, 10) && <button onClick={() => setCancelTarget(reservation)}>Cancel request</button>}</div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
      <AnimatePresence>
        {cancelTarget && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCancelTarget(null)}>
            <motion.div className="modal-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onClick={(event) => event.stopPropagation()}>
              <button className="modal-card__close" onClick={() => setCancelTarget(null)} aria-label="Close"><X size={20} /></button>
              <span className="eyebrow">Cancel reservation</span><h3>Cancel {cancelTarget.code}?</h3><p>This will release your dates. If your reservation is already confirmed, please call the hotel so the team can advise on any applicable terms.</p>
              {error && <div className="form-error">{error}</div>}
              <div className="modal-card__actions"><button className="button button--ghost" onClick={() => setCancelTarget(null)}>Keep reservation</button><button className="button button--danger" onClick={() => void cancelReservation()} disabled={cancelling}>{cancelling ? <LoaderCircle className="spin" size={16} /> : 'Cancel request'}</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
