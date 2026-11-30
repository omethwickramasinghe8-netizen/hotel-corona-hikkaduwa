import type { AvailabilityDay, Database } from './types'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const dayMs = 86400000

export function isValidDate(value: string) {
  if (!datePattern.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function todayISO() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function addDays(date: string, days: number) {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * dayMs).toISOString().slice(0, 10)
}

export function nightsBetween(checkIn: string, checkOut: string) {
  return Math.round((new Date(`${checkOut}T00:00:00Z`).getTime() - new Date(`${checkIn}T00:00:00Z`).getTime()) / dayMs)
}

export function dateRange(start: string, endExclusive: string) {
  const dates: string[] = []
  for (let cursor = start; cursor < endExclusive; cursor = addDays(cursor, 1)) dates.push(cursor)
  return dates
}

export function monthDates(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return []
  const [year, monthNumber] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`)
}

const activeStatuses = new Set(['pending', 'confirmed'])

export function availabilityForDate(db: Database, date: string, roomId?: string) {
  const rooms = db.rooms.filter((room) => room.active && (!roomId || room.id === roomId))
  const reserved = db.reservations.filter((reservation) => activeStatuses.has(reservation.status) && (!roomId || reservation.roomId === roomId) && reservation.checkIn <= date && date < reservation.checkOut).length
  const blockedRoomIds = new Set(db.blocks.filter((block) => (!roomId || block.roomId === roomId) && block.startDate <= date && date < block.endDate).map((block) => block.roomId))
  const totalRooms = rooms.reduce((sum, room) => sum + room.inventory, 0)
  const blockedRooms = rooms.filter((room) => blockedRoomIds.has(room.id)).length
  return {
    date,
    totalRooms,
    availableRooms: Math.max(0, totalRooms - reserved - blockedRooms),
    reservedRooms: reserved,
    blockedRooms,
  }
}

export function calendarAvailability(db: Database, month: string, roomId?: string): AvailabilityDay[] {
  return monthDates(month).map((date) => availabilityForDate(db, date, roomId))
}

export function roomAvailability(db: Database, roomId: string, checkIn: string, checkOut: string) {
  const room = db.rooms.find((item) => item.id === roomId)
  if (!room || !room.active) return { available: false, availableRooms: 0, message: 'This room is not currently available for online reservations.' }
  const nights = dateRange(checkIn, checkOut)
  if (!nights.length) return { available: false, availableRooms: 0, message: 'Please choose a valid check-in and check-out date.' }
  const availableRooms = Math.min(...nights.map((date) => {
    const reserved = db.reservations.filter((reservation) => reservation.roomId === roomId && activeStatuses.has(reservation.status) && reservation.checkIn <= date && date < reservation.checkOut).length
    const blocked = db.blocks.some((block) => block.roomId === roomId && block.startDate <= date && date < block.endDate)
    return Math.max(0, room.inventory - reserved - (blocked ? 1 : 0))
  }))
  return {
    available: availableRooms > 0,
    availableRooms,
    message: availableRooms > 0
      ? `${availableRooms} room${availableRooms === 1 ? '' : 's'} available for your dates.`
      : 'No rooms are available for the full date range. Please choose different dates.',
  }
}

export function reservationsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && bStart < aEnd
}

export function maxConcurrentReservations(db: Database, roomId: string) {
  const reservations = db.reservations.filter((reservation) => reservation.roomId === roomId && activeStatuses.has(reservation.status))
  let maximum = 0
  for (const reservation of reservations) {
    for (const date of dateRange(reservation.checkIn, reservation.checkOut)) {
      const count = reservations.filter((item) => item.checkIn <= date && date < item.checkOut).length
      maximum = Math.max(maximum, count)
    }
  }
  return maximum
}
