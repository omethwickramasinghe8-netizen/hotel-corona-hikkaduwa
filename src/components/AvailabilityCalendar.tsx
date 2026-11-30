import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { api } from '../lib/api'
import type { AvailabilityDay } from '../lib/types'
import { toISODate } from '../lib/dates'

interface AvailabilityCalendarProps {
  checkIn: string
  checkOut: string
  onChange: (checkIn: string, checkOut: string) => void
  roomId?: string
  months?: number
}

export function AvailabilityCalendar({ checkIn, checkOut, onChange, roomId, months = 1 }: AvailabilityCalendarProps) {
  const [month, setMonth] = useState(() => startOfMonth(new Date(`${checkIn || toISODate(new Date())}T12:00:00`)))
  const [availability, setAvailability] = useState<Record<string, AvailabilityDay>>({})
  const [loading, setLoading] = useState(true)

  const monthKeys = useMemo(() => Array.from({ length: months }, (_, index) => format(addMonths(month, index), 'yyyy-MM')), [month, months])

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all(monthKeys.map(async (key) => {
      const query = new URLSearchParams({ month: key })
      if (roomId) query.set('roomId', roomId)
      const result = await api<{ days: AvailabilityDay[] }>(`/api/availability/calendar?${query.toString()}`)
      return result.days
    })).then((groups) => {
      if (active) setAvailability(Object.assign({}, ...groups.map((days) => Object.fromEntries(days.map((day) => [day.date, day])))))
    }).catch(() => {
      if (active) setAvailability({})
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [monthKeys, roomId])

  const selectDate = (date: string) => {
    const day = availability[date]
    if (day && day.availableRooms === 0) return
    if (!checkIn || checkIn === checkOut) {
      if (checkIn && date > checkIn) {
        const nights = Math.round((parseISO(date).getTime() - parseISO(checkIn).getTime()) / 86400000)
        const hasUnavailableNight = Array.from({ length: nights }, (_, index) => availability[toISODate(addDays(parseISO(checkIn), index))]?.availableRooms === 0).some(Boolean)
        if (!hasUnavailableNight) onChange(checkIn, date)
      } else {
        onChange(date, date)
      }
    } else if (date > checkIn) {
      const nights = Math.round((parseISO(date).getTime() - parseISO(checkIn).getTime()) / 86400000)
      const hasUnavailableNight = Array.from({ length: nights }, (_, index) => availability[toISODate(addDays(parseISO(checkIn), index))]?.availableRooms === 0).some(Boolean)
      if (!hasUnavailableNight) onChange(checkIn, date)
    } else {
      onChange(date, date)
    }
  }

  return (
    <div className={`availability-calendar ${months > 1 ? 'availability-calendar--multi' : ''}`}>
      <div className="availability-calendar__header">
        <button type="button" className="icon-button" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month" disabled={month <= startOfMonth(new Date())}>
          <ChevronLeft size={18} />
        </button>
        <div className="availability-calendar__months">
          {monthKeys.map((key) => <strong key={key}>{format(new Date(`${key}-01T12:00:00`), 'MMMM yyyy')}</strong>)}
        </div>
        <button type="button" className="icon-button" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="availability-calendar__grids">
        {monthKeys.map((key) => {
          const monthDate = new Date(`${key}-01T12:00:00`)
          const days = eachDayOfInterval({ start: startOfWeek(monthDate, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 }) })
          return (
            <div className="calendar-month" key={key}>
              <div className="calendar-weekdays">
                {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => <span key={day}>{day}</span>)}
              </div>
              <div className={`calendar-days ${loading ? 'is-loading' : ''}`}>
                {days.map((day) => {
                  const iso = toISODate(day)
                  const info = availability[iso]
                  const inRange = checkIn && checkOut && iso > checkIn && iso < checkOut
                  const selected = iso === checkIn || iso === checkOut
                  const unavailable = info ? info.availableRooms === 0 : false
                  return (
                    <button
                      type="button"
                      key={iso}
                      className={`calendar-day ${!isSameMonth(day, monthDate) ? 'is-outside' : ''} ${selected ? 'is-selected' : ''} ${inRange ? 'is-in-range' : ''} ${unavailable ? 'is-unavailable' : ''}`}
                      disabled={!isSameMonth(day, monthDate) || unavailable}
                      onClick={() => selectDate(iso)}
                      aria-label={`${format(day, 'd MMMM yyyy')}${info ? `, ${info.availableRooms} rooms available` : ''}`}
                    >
                      <span>{format(day, 'd')}</span>
                      {info && !unavailable && <small>{info.availableRooms}</small>}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="calendar-legend">
        <span><i className="legend-dot legend-dot--available" /> Available</span>
        <span><i className="legend-dot legend-dot--selected" /> Your dates</span>
        <span><i className="legend-dot legend-dot--unavailable" /> Fully booked</span>
        {loading && <span className="calendar-loading">Updating availability…</span>}
      </div>
    </div>
  )
}
