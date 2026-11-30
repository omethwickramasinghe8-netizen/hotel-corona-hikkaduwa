import { CalendarDays, ChevronDown, Search, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { addDays, format } from 'date-fns'
import { defaultDates } from '../lib/dates'

export function BookingBar({ compact = false }: { compact?: boolean }) {
  const initial = defaultDates()
  const [checkIn, setCheckIn] = useState(initial.checkIn)
  const [checkOut, setCheckOut] = useState(initial.checkOut)
  const [adults, setAdults] = useState(2)
  const navigate = useNavigate()
  const today = format(new Date(), 'yyyy-MM-dd')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!checkIn || !checkOut || checkOut <= checkIn) return
    const params = new URLSearchParams({ checkIn, checkOut, adults: String(adults) })
    navigate(`/book?${params.toString()}`)
  }

  return (
    <form className={`booking-bar ${compact ? 'booking-bar--compact' : ''}`} onSubmit={submit}>
      <label className="booking-bar__field">
        <span><CalendarDays size={16} /> Check-in</span>
        <input type="date" min={today} value={checkIn} onChange={(event) => {
          const next = event.target.value
          setCheckIn(next)
          if (next && next >= checkOut) setCheckOut(format(addDays(new Date(`${next}T12:00:00`), 1), 'yyyy-MM-dd'))
        }} required />
      </label>
      <label className="booking-bar__field">
        <span><CalendarDays size={16} /> Check-out</span>
        <input type="date" min={checkIn ? format(addDays(new Date(`${checkIn}T12:00:00`), 1), 'yyyy-MM-dd') : today} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} required />
      </label>
      <label className="booking-bar__field booking-bar__field--guests">
        <span><Users size={16} /> Guests</span>
        <div className="select-wrap">
          <select value={adults} onChange={(event) => setAdults(Number(event.target.value))}>
            <option value={1}>1 adult</option>
            <option value={2}>2 adults</option>
          </select>
          <ChevronDown size={15} />
        </div>
      </label>
      <button className="button button--gold booking-bar__submit" type="submit">
        <Search size={18} /> Check availability
      </button>
    </form>
  )
}
