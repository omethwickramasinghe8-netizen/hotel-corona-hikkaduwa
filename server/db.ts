import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { neon } from '@neondatabase/serverless'
import type { Database, Reservation, SiteSettings } from './types'

const dbFile = process.env.DB_FILE || path.resolve('data/database.json')
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null
let remoteReady = false
let database: Database | null = null
let writeQueue: Promise<unknown> = Promise.resolve()

async function ensureRemote() {
  if (!sql || remoteReady) return
  await sql`CREATE TABLE IF NOT EXISTS app_state (id integer PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`
  remoteReady = true
}

async function loadStored(): Promise<Database | null> {
  if (sql) {
    await ensureRemote()
    const rows = await sql`SELECT data FROM app_state WHERE id = 1`
    return rows.length ? (rows[0].data as Database) : null
  }
  try {
    const raw = await readFile(dbFile, 'utf8')
    return JSON.parse(raw) as Database
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

const iso = (date: Date) => date.toISOString().slice(0, 10)
const addDays = (date: Date, days: number) => {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}
const nightsBetween = (start: string, end: string) => Math.round((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86400000)
const makeCode = () => `HC-${new Date().toISOString().slice(2, 10).replaceAll('-', '')}-${randomUUID().slice(0, 4).toUpperCase()}`

const defaultSettings = (): SiteSettings => ({
  heroTitle: 'A slower kind of stay,',
  heroAccent: 'minutes from the sea.',
  heroDescription: 'Comfortable rooms, warm Sri Lankan hospitality and Narigama Beach just a short walk away. Your easy Hikkaduwa escape starts here.',
  heroImage: '/images/hotel4.jpg',
  welcomeText: 'Tucked along Narigama Pathana Wewalgoda Road, Hotel Corona is a relaxed, family-run base for beach days, village wandering and easy adventures along Sri Lanka’s south coast. Every room is air-conditioned with a private bathroom, and the apartment adds a living area and kitchenette.',
  announcement: '',
  contactEmail: process.env.CONTACT_EMAIL || 'stay@hotelcoronahikkaduwa.lk',
  checkIn: '11:00',
  checkOut: '11:00',
  gallery: [
    { id: 'garden', src: '/images/hotel4.jpg', title: 'Garden & terrace' },
    { id: 'queen', src: '/images/hotel1.jpg', title: 'Deluxe Queen Room' },
    { id: 'apartment', src: '/images/hotel5.jpg', title: 'Deluxe Apartment' },
    { id: 'welcome', src: '/images/hotel2.jpg', title: 'A warm Hikkaduwa welcome' },
    { id: 'details', src: '/images/hotel3.jpg', title: 'Room details' },
  ],
  updatedAt: new Date().toISOString(),
})

async function seedDatabase(): Promise<Database> {
  const now = new Date()
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@hotelcorona.lk'
  const guestPassword = process.env.DEMO_GUEST_PASSWORD || 'CoronaGuest!2026'
  const guestId = randomUUID()
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

  const reservations: Reservation[] = [
    {
      id: randomUUID(), code: makeCode(), userId: guestId, roomId: 'deluxe-queen', roomName: 'Deluxe Queen Room',
      checkIn: iso(addDays(today, 10)), checkOut: iso(addDays(today, 12)), nights: 2, adults: 2, children: 0,
      guestName: 'Preview Guest', guestEmail: 'guest@hotelcorona.lk', guestPhone: '+94 77 000 0000', passportNumber: 'PREVIEW123', country: 'Sri Lanka',
      notes: 'Sample reservation for local preview. Safe to cancel.', nightlyRate: 9500, originalNightlyRate: 9500, discountPercent: 0, total: 19000, status: 'pending',
      paymentMethod: 'pay-at-hotel', createdAt: new Date(now.getTime() - 3600000).toISOString(), updatedAt: new Date(now.getTime() - 3600000).toISOString(),
    },
    {
      id: randomUUID(), code: makeCode(), userId: randomUUID(), roomId: 'deluxe-apartment', roomName: 'Deluxe Apartment',
      checkIn: iso(addDays(today, 18)), checkOut: iso(addDays(today, 21)), nights: 3, adults: 2, children: 0,
      guestName: 'Sample Stay', guestEmail: 'sample@example.com', guestPhone: '+94 71 234 5678', passportNumber: 'SAMPLE456', country: 'United Kingdom',
      notes: 'Demo booking used to show the admin calendar.', nightlyRate: 12500, originalNightlyRate: 12500, discountPercent: 0, total: 37500, status: 'confirmed',
      paymentMethod: 'pay-at-hotel', createdAt: new Date(now.getTime() - 7200000).toISOString(), updatedAt: new Date(now.getTime() - 7200000).toISOString(),
    },
    {
      id: randomUUID(), code: makeCode(), userId: randomUUID(), roomId: 'deluxe-queen', roomName: 'Deluxe Queen Room',
      checkIn: iso(addDays(today, -20)), checkOut: iso(addDays(today, -18)), nights: 2, adults: 1, children: 0,
      guestName: 'Past Guest', guestEmail: 'past@example.com', guestPhone: '+94 76 111 2222', passportNumber: 'PAST789', country: 'Germany',
      notes: '', nightlyRate: 9500, originalNightlyRate: 9500, discountPercent: 0, total: 19000, status: 'completed', paymentMethod: 'pay-at-hotel',
      createdAt: new Date(now.getTime() - 30 * 86400000).toISOString(), updatedAt: new Date(now.getTime() - 18 * 86400000).toISOString(),
    },
  ]

  return {
    rooms: [
      {
        id: 'deluxe-queen', name: 'Deluxe Queen Room', tagline: 'A calm, comfortable retreat',
        description: 'A bright, air-conditioned room with a king bed, private bathroom and thoughtful touches for an easy Hikkaduwa stay.',
        image: '/images/hotel1.jpg', size: 36, maxGuests: 2, bed: '1 king bed', rate: 9500, inventory: 4,
        features: ['Air conditioning', 'Private bathroom', 'Garden view', 'Free Wi-Fi', 'Seating area', 'Daily housekeeping'], active: true,
      },
      {
        id: 'deluxe-apartment', name: 'Deluxe Apartment', tagline: 'More space to make yourself at home',
        description: 'A spacious one-bedroom apartment with a living area and private kitchen facilities—ideal for longer, slower stays.',
        image: '/images/hotel5.jpg', size: 38, maxGuests: 2, bed: '1 king bed + living room', rate: 12500, inventory: 2,
        features: ['Air conditioning', 'Private kitchenette', 'Living room', 'Private bathroom', 'Garden view', 'Free Wi-Fi'], active: true,
      },
    ],
    users: [
      { id: randomUUID(), name: 'Hotel Admin', email: adminEmail.toLowerCase(), phone: '+94770805462', role: 'admin', passwordHash: '', blocked: false, createdAt: now.toISOString() },
      { id: guestId, name: 'Preview Guest', email: 'guest@hotelcorona.lk', phone: '+94 77 000 0000', role: 'guest', passwordHash: bcrypt.hashSync(guestPassword, 12), blocked: false, createdAt: now.toISOString() },
    ],
    reservations,
    blocks: [
      { id: randomUUID(), roomId: 'deluxe-queen', startDate: iso(addDays(today, 30)), endDate: iso(addDays(today, 32)), reason: 'Sample maintenance block', createdAt: now.toISOString() },
    ],
    reviews: [
      {
        id: randomUUID(), name: 'Amaya', email: 'amaya@example.com', country: 'Sri Lanka', rating: 5,
        title: 'A lovely, peaceful stay', comment: 'The room was spotless, the garden was beautiful and the team made us feel very welcome. Narigama Beach was an easy walk.',
        status: 'approved', source: 'website', createdAt: new Date(now.getTime() - 6 * 86400000).toISOString(), moderatedAt: new Date(now.getTime() - 5 * 86400000).toISOString(),
      },
      {
        id: randomUUID(), name: 'Daniel', email: 'daniel@example.com', country: 'United Kingdom', rating: 5,
        title: 'Perfect base for the south coast', comment: 'Comfortable bed, strong air conditioning and a helpful host. We would happily stay again on our next Hikkaduwa visit.',
        status: 'pending', source: 'website', createdAt: new Date(now.getTime() - 2 * 3600000).toISOString(),
      },
    ],
    notifications: reservations.slice(0, 2).map((reservation) => ({
      id: randomUUID(), type: 'reservation' as const, reservationId: reservation.id, reservationCode: reservation.code,
      recipient: (process.env.NOTIFY_EMAIL || process.env.CONTACT_EMAIL || 'stay@hotelcoronahikkaduwa.lk').split(',')[0].trim(), channel: 'email' as const,
      status: 'dry-run' as const, body: `Preview notification for ${reservation.code}: ${reservation.guestName}, ${reservation.roomName}, ${reservation.checkIn} to ${reservation.checkOut}.`,
      createdAt: reservation.createdAt,
    })),
    settings: defaultSettings(),
    discounts: [],
  }
}

async function persist(next: Database) {
  if (sql) {
    await ensureRemote()
    await sql`INSERT INTO app_state (id, data, updated_at) VALUES (1, ${JSON.stringify(next)}::jsonb, now()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`
  } else {
    await mkdir(path.dirname(dbFile), { recursive: true })
    const temp = `${dbFile}.${process.pid}.tmp`
    await writeFile(temp, JSON.stringify(next, null, 2), 'utf8')
    await rename(temp, dbFile)
  }
  database = next
}

export async function initializeDatabase() {
  if (database) return database
  const stored = await loadStored()
  if (!stored) {
    database = await seedDatabase()
    await persist(database)
    return database
  }
  database = stored
  let migrated = false
  if (!Array.isArray(database.reviews)) {
    database.reviews = []
    migrated = true
  }
  if (!database.settings) {
    database.settings = defaultSettings()
    migrated = true
  }
  if (!Array.isArray(database.discounts)) {
    database.discounts = []
    migrated = true
  }
  for (const user of database.users) {
    if (typeof user.blocked !== 'boolean') {
      user.blocked = false
      migrated = true
    }
  }
  for (const reservation of database.reservations) {
    if (typeof reservation.passportNumber !== 'string') {
      reservation.passportNumber = 'Not provided'
      migrated = true
    }
    if (typeof reservation.originalNightlyRate !== 'number') {
      reservation.originalNightlyRate = reservation.nightlyRate
      migrated = true
    }
    if (typeof reservation.discountPercent !== 'number') {
      reservation.discountPercent = 0
      migrated = true
    }
  }
  for (const notification of database.notifications) {
    if (!notification.type) {
      notification.type = 'reservation'
      migrated = true
    }
  }
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@hotelcorona.lk').toLowerCase()
  if (!database.users.some((user) => user.role === 'admin' && user.email === adminEmail)) {
    database.users.push({ id: randomUUID(), name: 'Hotel Admin', email: adminEmail, phone: '+94770805462', role: 'admin', passwordHash: '', blocked: false, createdAt: new Date().toISOString() })
    migrated = true
  }
  if (migrated) await persist(database)
  return database
}

export function getDatabase(): Database {
  if (!database) throw new Error('Database has not been initialized')
  return database
}

export async function updateDatabase<T>(mutator: (db: Database) => T | Promise<T>): Promise<T> {
  const run = async () => {
    const db = getDatabase()
    const result = await mutator(db)
    await persist(db)
    return result
  }
  const next = writeQueue.then(run, run)
  writeQueue = next.catch(() => undefined)
  return next
}

export function publicUser(user: Database['users'][number]) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, blocked: user.blocked, createdAt: user.createdAt }
}

export { nightsBetween }
