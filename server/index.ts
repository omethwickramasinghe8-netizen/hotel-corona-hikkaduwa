import 'dotenv/config'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import expressRateLimit from 'express-rate-limit'
import helmet from 'helmet'
import sharp from 'sharp'
import { z } from 'zod'
import { clearSession, createSession, hashPassword, requireRole, safeUser, sessionUser, verifyPassword } from './auth'
import { calendarAvailability, addDays, isValidDate, maxConcurrentReservations, nightsBetween, reservationsOverlap, roomAvailability, todayISO, availabilityForDate } from './availability'
import { getDatabase, initializeDatabase, updateDatabase } from './db'
import { notificationStatus, sendCancellationNotifications, sendReservationNotifications } from './notifications'
import { OtpError, requestAdminOtp, verifyAdminOtp } from './otp'
import type { Discount, Reservation, ReservationStatus, Review, Room, SiteSettings, User } from './types'

const app = express()
const distDir = path.resolve('dist')
const uploadDir = path.resolve('data/uploads')
const clientOrigin = process.env.CLIENT_ORIGIN
const developmentOrigins = process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']

app.disable('x-powered-by')
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'", 'data:', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'"],
      frameSrc: ['https://www.google.com'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
    },
  },
  crossOriginResourcePolicy: { policy: 'same-site' },
}))
app.use(cors({ origin: true, credentials: true }))
app.use('/api/admin/uploads', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '8mb' }))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())

app.use((req, res, next) => {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) && req.headers.origin) {
    const origin = req.headers.origin
    const hostOrigins = [`http://${req.headers.host}`, `https://${req.headers.host}`]
    if ((clientOrigin && origin !== clientOrigin) || (!clientOrigin && !hostOrigins.includes(origin) && !developmentOrigins.includes(origin))) {
      res.status(403).json({ error: 'This request origin is not allowed.' })
      return
    }
  }
  next()
})

const apiLimiter = expressRateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: 'draft-8', legacyHeaders: false })
const authLimiter = expressRateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, skipSuccessfulRequests: true })
const otpLimiter = expressRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false })
const reviewLimiter = expressRateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, skipSuccessfulRequests: true })
app.use('/api', apiLimiter)

class HttpError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const asyncRoute = (handler: RequestHandler): RequestHandler => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next)
}

const emailSchema = z.string().trim().toLowerCase().email().max(160)
const phoneSchema = z.string().trim().min(7).max(30).regex(/^[+()\d\s-]+$/, 'Enter a valid phone number')
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string().min(8).max(128),
})
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) })
const reservationSchema = z.object({
  roomId: z.string().min(1).max(80),
  checkIn: z.string(),
  checkOut: z.string(),
  adults: z.number().int().min(1).max(2),
  children: z.number().int().min(0).max(2),
  guestName: z.string().trim().min(2).max(100),
  guestEmail: emailSchema,
  guestPhone: phoneSchema,
  passportNumber: z.string().trim().min(5).max(30).regex(/^[A-Za-z0-9\s-]+$/, 'Enter a valid passport or ID number'),
  country: z.string().trim().max(80).optional().default('Sri Lanka'),
  notes: z.string().trim().max(1000).optional().default(''),
})
const blockSchema = z.object({
  roomId: z.string().min(1).max(80),
  startDate: z.string(),
  endDate: z.string(),
  reason: z.string().trim().min(2).max(160),
})
const imagePathSchema = z.string().trim().max(500).refine((value) => value.startsWith('/images/') || value.startsWith('/api/uploads/') || /^https:\/\//.test(value), 'Choose an uploaded image or a valid HTTPS image URL.')
const roomSchema = z.object({
  name: z.string().trim().min(2).max(100),
  tagline: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(1000),
  image: imagePathSchema,
  size: z.number().int().min(10).max(300),
  maxGuests: z.number().int().min(1).max(10),
  bed: z.string().trim().min(2).max(120),
  rate: z.number().int().min(0).max(10000000),
  inventory: z.number().int().min(1).max(50),
  features: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  active: z.boolean(),
})
const settingsSchema = z.object({
  heroTitle: z.string().trim().min(2).max(120),
  heroAccent: z.string().trim().min(2).max(120),
  heroDescription: z.string().trim().min(10).max(500),
  heroImage: imagePathSchema,
  welcomeText: z.string().trim().min(10).max(1500),
  announcement: z.string().trim().max(180),
  contactEmail: emailSchema,
  checkIn: z.string().regex(/^\d{2}:\d{2}$/),
  checkOut: z.string().regex(/^\d{2}:\d{2}$/),
  gallery: z.array(z.object({ id: z.string().min(1).max(80), src: imagePathSchema, title: z.string().trim().min(2).max(120) })).min(1).max(12),
})
const discountSchema = z.object({
  name: z.string().trim().min(2).max(120),
  percent: z.number().int().min(1).max(90),
  startDate: z.string(),
  endDate: z.string(),
  roomId: z.string().min(1).max(80),
  active: z.boolean(),
})
const cancelReservationSchema = z.object({
  message: z.string().trim().min(5).max(500),
  blockGuest: z.boolean().default(false),
  blockReason: z.string().trim().max(200).optional().default(''),
})
const guestBlockSchema = z.object({
  blocked: z.boolean(),
  reason: z.string().trim().max(200).optional().default(''),
})
const staffPhoneSchema = z.enum(['+94769716121', '+94770805462'])
const otpRequestSchema = z.object({ phone: staffPhoneSchema })
const otpVerifySchema = z.object({ phone: staffPhoneSchema, code: z.string().regex(/^\d{6}$/, 'Enter the six-digit sign-in code') })
const reviewSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: emailSchema,
  country: z.string().trim().max(80).optional().default(''),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  comment: z.string().trim().min(20).max(1500),
  website: z.string().max(0).optional(),
})
const reviewStatusSchema = z.object({ status: z.enum(['pending', 'approved', 'rejected']) })

function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body)
  if (!result.success) throw new HttpError('Please check the submitted details and try again.', 422)
  return result.data
}

function publicReview(review: Review) {
  return {
    id: review.id,
    name: review.name,
    country: review.country,
    rating: review.rating,
    title: review.title,
    comment: review.comment,
    status: review.status,
    source: review.source,
    createdAt: review.createdAt,
    moderatedAt: review.moderatedAt,
  }
}

function discountForStay(db: ReturnType<typeof getDatabase>, roomId: string, checkIn: string) {
  return db.discounts
    .filter((discount) => discount.active && (discount.roomId === 'all' || discount.roomId === roomId) && discount.startDate <= checkIn && discount.endDate >= checkIn)
    .sort((a, b) => b.percent - a.percent)[0]
}

function priceForStay(room: Room, discount?: Discount) {
  const percent = discount?.percent || 0
  const nightlyRate = Math.round(room.rate * (1 - percent / 100))
  return { originalNightlyRate: room.rate, discountPercent: percent, nightlyRate }
}

function adminGuest(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    blocked: user.blocked,
    blockReason: user.blockReason || '',
    createdAt: user.createdAt,
    reservationCount: getDatabase().reservations.filter((reservation) => reservation.userId === user.id).length,
  }
}

function validateStay(checkIn: string, checkOut: string) {
  if (!isValidDate(checkIn) || !isValidDate(checkOut)) throw new HttpError('Please choose valid stay dates.')
  if (checkIn < todayISO()) throw new HttpError('Check-in cannot be in the past.')
  const nights = nightsBetween(checkIn, checkOut)
  if (nights < 1) throw new HttpError('Check-out must be after check-in.')
  if (nights > 30) throw new HttpError('Online requests are limited to 30 nights. Please call the hotel for longer stays.')
  return nights
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'Hotel Corona API' }))

app.post('/api/auth/register', authLimiter, asyncRoute(async (req, res) => {
  const data = parseBody(registerSchema, req.body)
  const passwordHash = await hashPassword(data.password)
  const user = await updateDatabase((db) => {
    if (db.users.some((item) => item.email === data.email)) throw new HttpError('An account with this email already exists. Please sign in.', 409)
    const created = { id: randomUUID(), name: data.name, email: data.email, phone: data.phone, role: 'guest' as const, passwordHash, blocked: false, createdAt: new Date().toISOString() }
    db.users.push(created)
    return created
  })
  createSession(res, user, 'guest')
  res.status(201).json({ user: safeUser(user) })
}))

app.post('/api/auth/login', authLimiter, asyncRoute(async (req, res) => {
  const data = parseBody(loginSchema, req.body)
  const user = getDatabase().users.find((item) => item.email === data.email && item.role === 'guest')
  if (!user || !(await verifyPassword(data.password, user.passwordHash))) throw new HttpError('Email or password is incorrect.', 401)
  createSession(res, user, 'guest')
  res.json({ user: safeUser(user) })
}))

app.post('/api/auth/logout', (_req, res) => {
  clearSession(res, 'guest')
  res.status(204).end()
})

app.get('/api/auth/me', (req, res) => {
  const user = sessionUser(req, 'guest')
  res.json({ user: user ? safeUser(user) : null })
})

app.get('/api/reviews', (_req, res) => {
  const reviews = getDatabase().reviews
    .filter((review) => review.status === 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(publicReview)
  res.json({ reviews })
})

app.post('/api/reviews', reviewLimiter, asyncRoute(async (req, res) => {
  const data = parseBody(reviewSchema, req.body)
  const review = await updateDatabase((db) => {
    const now = new Date().toISOString()
    const created: Review = {
      id: randomUUID(),
      name: data.name,
      email: data.email,
      country: data.country,
      rating: data.rating,
      title: data.title,
      comment: data.comment,
      status: 'pending',
      source: 'website',
      createdAt: now,
    }
    db.reviews.push(created)
    return created
  })
  res.status(201).json({
    review: publicReview(review),
    message: 'Thank you for sharing your stay. Your review will appear after hotel approval.',
  })
}))

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: getDatabase().rooms })
})

app.get('/api/settings', (_req, res) => {
  const db = getDatabase()
  res.json({
    settings: db.settings,
    discounts: db.discounts.filter((discount) => discount.active).sort((a, b) => a.startDate.localeCompare(b.startDate)),
  })
})

app.get('/api/uploads/:file', (req, res) => {
  const file = req.params.file
  if (!/^[a-f0-9-]+\.webp$/.test(file)) {
    res.status(404).json({ error: 'Image not found.' })
    return
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  res.sendFile(path.join(uploadDir, file), (error) => {
    if (error) res.status(404).json({ error: 'Image not found.' })
  })
})

app.get('/api/availability', (req, res) => {
  const roomId = String(req.query.roomId || '')
  const checkIn = String(req.query.checkIn || '')
  const checkOut = String(req.query.checkOut || '')
  const adults = Number(req.query.adults || 1)
  const children = Number(req.query.children || 0)
  const nights = validateStay(checkIn, checkOut)
  const db = getDatabase()
  const room = db.rooms.find((item) => item.id === roomId)
  if (!room) throw new HttpError('Room not found.', 404)
  if (adults + children > room.maxGuests) throw new HttpError(`This room accommodates up to ${room.maxGuests} guests.`)
  const result = roomAvailability(db, roomId, checkIn, checkOut)
  const discount = discountForStay(db, roomId, checkIn)
  const price = priceForStay(room, discount)
  res.json({ ...result, nights, ...price, total: price.nightlyRate * nights, discount: discount || null })
})

app.get('/api/availability/calendar', (req, res) => {
  const month = String(req.query.month || '')
  const roomId = req.query.roomId ? String(req.query.roomId) : undefined
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError('Please provide a valid month.')
  const db = getDatabase()
  if (roomId && !db.rooms.some((room) => room.id === roomId)) throw new HttpError('Room not found.', 404)
  res.json({ days: calendarAvailability(db, month, roomId) })
})

app.post('/api/reservations', requireRole('guest'), asyncRoute(async (req, res) => {
  const data = parseBody(reservationSchema, req.body)
  const nights = validateStay(data.checkIn, data.checkOut)
  const reservation = await updateDatabase((db) => {
    const guest = db.users.find((item) => item.id === req.user!.id)
    if (!guest || guest.blocked) throw new HttpError('This guest account is blocked from making new reservations. Please contact the hotel.', 403)
    const room = db.rooms.find((item) => item.id === data.roomId)
    if (!room || !room.active) throw new HttpError('This room is not available for online reservations.', 409)
    if (data.adults + data.children > room.maxGuests) throw new HttpError(`This room accommodates up to ${room.maxGuests} guests.`)
    const availability = roomAvailability(db, data.roomId, data.checkIn, data.checkOut)
    if (!availability.available) throw new HttpError(availability.message, 409)
    const discount = discountForStay(db, room.id, data.checkIn)
    const price = priceForStay(room, discount)
    const now = new Date().toISOString()
    const created: Reservation = {
      id: randomUUID(),
      code: `HC-${now.slice(2, 10).replaceAll('-', '')}-${randomUUID().slice(0, 4).toUpperCase()}`,
      userId: req.user!.id,
      roomId: room.id,
      roomName: room.name,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      nights,
      adults: data.adults,
      children: data.children,
      guestName: data.guestName,
      guestEmail: data.guestEmail,
      guestPhone: data.guestPhone,
      passportNumber: data.passportNumber,
      country: data.country,
      notes: data.notes,
      ...price,
      total: price.nightlyRate * nights,
      status: 'pending',
      paymentMethod: 'pay-at-hotel',
      createdAt: now,
      updatedAt: now,
    }
    db.reservations.push(created)
    return created
  })
  await sendReservationNotifications(reservation)
  res.status(201).json({ reservation })
}))

app.get('/api/account/reservations', requireRole('guest'), (req, res) => {
  const reservations = getDatabase().reservations.filter((item) => item.userId === req.user!.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json({ reservations })
})

app.patch('/api/account/reservations/:id/cancel', requireRole('guest'), asyncRoute(async (req, res) => {
  const reservation = await updateDatabase((db) => {
    const item = db.reservations.find((entry) => entry.id === req.params.id && entry.userId === req.user!.id)
    if (!item) throw new HttpError('Reservation not found.', 404)
    if (!['pending', 'confirmed'].includes(item.status)) throw new HttpError('This reservation can no longer be cancelled online.', 409)
    item.status = 'cancelled'
    item.updatedAt = new Date().toISOString()
    return item
  })
  res.json({ reservation })
}))

app.post('/api/admin/login', (_req, res) => {
  res.status(410).json({ error: 'Password sign-in is disabled. Please use the secure one-time code.' })
})

app.post('/api/admin/otp/request', otpLimiter, asyncRoute(async (req, res) => {
  const data = parseBody(otpRequestSchema, req.body)
  const result = await requestAdminOtp(data.phone)
  res.json(result)
}))

app.post('/api/admin/otp/verify', otpLimiter, asyncRoute(async (req, res) => {
  const data = parseBody(otpVerifySchema, req.body)
  const user = verifyAdminOtp(data.phone, data.code)
  if (!user) throw new HttpError('This staff account is not authorized.', 403)
  createSession(res, user, 'admin')
  res.json({ admin: safeUser(user) })
}))

app.post('/api/admin/logout', (_req, res) => {
  clearSession(res, 'admin')
  res.status(204).end()
})

app.get('/api/admin/me', (req, res) => {
  const admin = sessionUser(req, 'admin')
  res.json({ admin: admin ? safeUser(admin) : null })
})

app.post('/api/admin/uploads', requireRole('admin'), asyncRoute(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new HttpError('Please choose a JPG, PNG or WebP image.', 422)
  await mkdir(uploadDir, { recursive: true })
  const filename = `${randomUUID()}.webp`
  await sharp(req.body).rotate().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toFile(path.join(uploadDir, filename))
  res.status(201).json({ url: `/api/uploads/${filename}` })
}))

app.get('/api/admin/settings', requireRole('admin'), (_req, res) => {
  res.json({ settings: getDatabase().settings })
})

app.patch('/api/admin/settings', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(settingsSchema, req.body)
  const settings = await updateDatabase((db) => {
    db.settings = { ...data, updatedAt: new Date().toISOString() } satisfies SiteSettings
    return db.settings
  })
  res.json({ settings })
}))

app.get('/api/admin/discounts', requireRole('admin'), (_req, res) => {
  const discounts = [...getDatabase().discounts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json({ discounts })
})

app.post('/api/admin/discounts', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(discountSchema, req.body)
  if (!isValidDate(data.startDate) || !isValidDate(data.endDate)) throw new HttpError('Please choose valid offer dates.', 422)
  if (data.endDate < data.startDate) throw new HttpError('The offer end date cannot be before the start date.', 422)
  if (data.roomId !== 'all' && !getDatabase().rooms.some((room) => room.id === data.roomId)) throw new HttpError('Room not found.', 404)
  const discount = await updateDatabase((db) => {
    const created: Discount = { id: randomUUID(), ...data, createdAt: new Date().toISOString() }
    db.discounts.push(created)
    return created
  })
  res.status(201).json({ discount })
}))

app.patch('/api/admin/discounts/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(discountSchema, req.body)
  if (!isValidDate(data.startDate) || !isValidDate(data.endDate)) throw new HttpError('Please choose valid offer dates.', 422)
  if (data.endDate < data.startDate) throw new HttpError('The offer end date cannot be before the start date.', 422)
  if (data.roomId !== 'all' && !getDatabase().rooms.some((room) => room.id === data.roomId)) throw new HttpError('Room not found.', 404)
  const discount = await updateDatabase((db) => {
    const item = db.discounts.find((entry) => entry.id === req.params.id)
    if (!item) throw new HttpError('Offer not found.', 404)
    Object.assign(item, data)
    return item
  })
  res.json({ discount })
}))

app.delete('/api/admin/discounts/:id', requireRole('admin'), asyncRoute(async (_req, res) => {
  await updateDatabase((db) => {
    const index = db.discounts.findIndex((entry) => entry.id === _req.params.id)
    if (index === -1) throw new HttpError('Offer not found.', 404)
    db.discounts.splice(index, 1)
  })
  res.status(204).end()
}))

app.get('/api/admin/guests', requireRole('admin'), (_req, res) => {
  const guests = getDatabase().users.filter((user) => user.role === 'guest').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(adminGuest)
  res.json({ guests })
})

app.patch('/api/admin/guests/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(guestBlockSchema, req.body)
  const guest = await updateDatabase((db) => {
    const item = db.users.find((entry) => entry.id === req.params.id && entry.role === 'guest')
    if (!item) throw new HttpError('Guest not found.', 404)
    item.blocked = data.blocked
    item.blockReason = data.blocked ? data.reason : ''
    return item
  })
  res.json({ guest: adminGuest(guest) })
}))

app.get('/api/admin/reviews', requireRole('admin'), (_req, res) => {
  const reviews = [...getDatabase().reviews].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1
    if (a.status !== 'pending' && b.status === 'pending') return 1
    return b.createdAt.localeCompare(a.createdAt)
  })
  res.json({ reviews })
})

app.patch('/api/admin/reviews/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  const { status } = parseBody(reviewStatusSchema, req.body)
  const review = await updateDatabase((db) => {
    const item = db.reviews.find((entry) => entry.id === req.params.id)
    if (!item) throw new HttpError('Review not found.', 404)
    item.status = status
    item.moderatedAt = new Date().toISOString()
    return item
  })
  res.json({ review })
}))

app.get('/api/admin/stats', requireRole('admin'), (_req, res) => {
  const db = getDatabase()
  const count = (status: ReservationStatus) => db.reservations.filter((item) => item.status === status).length
  const today = todayISO()
  const nextSevenDays = Array.from({ length: 7 }, (_, index) => availabilityForDate(db, addDays(today, index)))
  const occupancy = Math.round(nextSevenDays.reduce((sum, day) => sum + (day.totalRooms ? day.reservedRooms / day.totalRooms : 0), 0) / 7 * 100)
  res.json({
    stats: {
      totalReservations: db.reservations.length,
      pending: count('pending'),
      confirmed: count('confirmed'),
      cancelled: count('cancelled'),
      completed: count('completed'),
      upcomingGuests: db.reservations.filter((item) => ['pending', 'confirmed'].includes(item.status) && item.checkIn >= today).length,
      revenue: db.reservations.filter((item) => ['confirmed', 'completed'].includes(item.status)).reduce((sum, item) => sum + item.total, 0),
      occupancy,
      pendingReviews: db.reviews.filter((review) => review.status === 'pending').length,
    },
    notifications: notificationStatus(),
  })
})

app.get('/api/admin/reservations', requireRole('admin'), (_req, res) => {
  const reservations = [...getDatabase().reservations].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json({ reservations })
})

app.patch('/api/admin/reservations/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  const status = parseBody(z.object({ status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']) }), req.body).status
  const reservation = await updateDatabase((db) => {
    const item = db.reservations.find((entry) => entry.id === req.params.id)
    if (!item) throw new HttpError('Reservation not found.', 404)
    const allowed: Record<ReservationStatus, ReservationStatus[]> = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['completed', 'cancelled'],
      cancelled: [],
      completed: [],
    }
    if (!allowed[item.status].includes(status)) throw new HttpError(`A ${item.status} reservation cannot be changed to ${status}.`, 409)
    item.status = status
    item.updatedAt = new Date().toISOString()
    return item
  })
  res.json({ reservation })
}))

app.post('/api/admin/reservations/:id/cancel', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(cancelReservationSchema, req.body)
  const reservation = await updateDatabase((db) => {
    const item = db.reservations.find((entry) => entry.id === req.params.id)
    if (!item) throw new HttpError('Reservation not found.', 404)
    if (!['pending', 'confirmed'].includes(item.status)) throw new HttpError('Only pending or confirmed reservations can be cancelled.', 409)
    item.status = 'cancelled'
    item.cancellationMessage = data.message
    item.updatedAt = new Date().toISOString()
    if (data.blockGuest) {
      const guest = db.users.find((entry) => entry.id === item.userId && entry.role === 'guest')
      if (guest) {
        guest.blocked = true
        guest.blockReason = data.blockReason || `Blocked after cancelling reservation ${item.code}.`
      }
    }
    return item
  })
  const notifications = await sendCancellationNotifications(reservation, data.message)
  res.json({ reservation, notifications })
}))

app.post('/api/admin/reservations/:id/notify', requireRole('admin'), asyncRoute(async (req, res) => {
  const reservation = getDatabase().reservations.find((item) => item.id === req.params.id)
  if (!reservation) throw new HttpError('Reservation not found.', 404)
  const notifications = await sendReservationNotifications(reservation)
  res.json({ notifications })
}))

app.get('/api/admin/availability', requireRole('admin'), (req, res) => {
  const month = String(req.query.month || '')
  const roomId = req.query.roomId ? String(req.query.roomId) : undefined
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError('Please provide a valid month.')
  const db = getDatabase()
  if (roomId && !db.rooms.some((room) => room.id === roomId)) throw new HttpError('Room not found.', 404)
  const [year, monthNumber] = month.split('-').map(Number)
  const monthStart = `${month}-01`
  const monthEnd = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10)
  const blocks = db.blocks.filter((block) => (!roomId || block.roomId === roomId) && block.startDate < monthEnd && block.endDate > monthStart).sort((a, b) => a.startDate.localeCompare(b.startDate))
  res.json({ days: calendarAvailability(db, month, roomId), blocks })
})

app.post('/api/admin/blocks', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(blockSchema, req.body)
  if (!isValidDate(data.startDate) || !isValidDate(data.endDate)) throw new HttpError('Please choose valid blocked dates.')
  if (data.startDate < todayISO()) throw new HttpError('Blocked dates cannot start in the past.')
  if (nightsBetween(data.startDate, data.endDate) < 1) throw new HttpError('The end date must be after the start date.')
  if (nightsBetween(data.startDate, data.endDate) > 365) throw new HttpError('A block cannot be longer than 365 nights.')
  const block = await updateDatabase((db) => {
    if (!db.rooms.some((room) => room.id === data.roomId)) throw new HttpError('Room not found.', 404)
    const conflict = db.reservations.find((item) => item.roomId === data.roomId && ['pending', 'confirmed'].includes(item.status) && reservationsOverlap(item.checkIn, item.checkOut, data.startDate, data.endDate))
    if (conflict) throw new HttpError(`These dates overlap active reservation ${conflict.code}. Cancel or move it first.`, 409)
    const duplicate = db.blocks.find((item) => item.roomId === data.roomId && reservationsOverlap(item.startDate, item.endDate, data.startDate, data.endDate))
    if (duplicate) throw new HttpError('These dates already overlap an inventory block.', 409)
    const created = { id: randomUUID(), roomId: data.roomId, startDate: data.startDate, endDate: data.endDate, reason: data.reason, createdAt: new Date().toISOString() }
    db.blocks.push(created)
    return created
  })
  res.status(201).json({ block })
}))

app.delete('/api/admin/blocks/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  await updateDatabase((db) => {
    const index = db.blocks.findIndex((item) => item.id === req.params.id)
    if (index === -1) throw new HttpError('Blocked date range not found.', 404)
    db.blocks.splice(index, 1)
  })
  res.status(204).end()
}))

app.patch('/api/admin/rooms/:id', requireRole('admin'), asyncRoute(async (req, res) => {
  const data = parseBody(roomSchema, req.body)
  const room = await updateDatabase((db) => {
    const item = db.rooms.find((entry) => entry.id === req.params.id)
    if (!item) throw new HttpError('Room not found.', 404)
    const concurrent = maxConcurrentReservations(db, item.id)
    if (data.inventory < concurrent) throw new HttpError(`Inventory cannot be lower than ${concurrent}; this room has that many overlapping active reservations.`, 409)
    item.name = data.name
    item.tagline = data.tagline
    item.description = data.description
    item.image = data.image
    item.size = data.size
    item.maxGuests = data.maxGuests
    item.bed = data.bed
    item.rate = data.rate
    item.inventory = data.inventory
    item.features = data.features
    item.active = data.active
    return item
  })
  res.json({ room })
}))

app.get('/api/admin/notifications', requireRole('admin'), (_req, res) => {
  const notifications = [...getDatabase().notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  res.json({ notifications })
})

app.get('/api/admin/export.csv', requireRole('admin'), (_req, res) => {
  const reservations = [...getDatabase().reservations].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const headers = ['Reference', 'Status', 'Guest', 'Email', 'Phone', 'Passport / ID', 'Room', 'Check-in', 'Check-out', 'Nights', 'Adults', 'Children', 'Nightly LKR', 'Discount %', 'Total LKR', 'Country', 'Notes', 'Created at']
  const cell = (value: string | number) => {
    let text = String(value)
    if (/^[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }
  const rows = reservations.map((item) => [item.code, item.status, item.guestName, item.guestEmail, item.guestPhone, item.passportNumber, item.roomName, item.checkIn, item.checkOut, item.nights, item.adults, item.children, item.nightlyRate, item.discountPercent, item.total, item.country, item.notes, item.createdAt].map(cell).join(','))
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="corona-reservations-${todayISO()}.csv"`)
  res.send(`\uFEFF${headers.map(cell).join(',')}\n${rows.join('\n')}`)
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }))
app.use(express.static(distDir))
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next()
  res.sendFile(path.join(distDir, 'index.html'), (error) => {
    if (error) res.status(503).json({ error: 'Website build not found. Run npm run build first.' })
  })
})

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof z.ZodError) {
    const details: Record<string, string[]> = {}
    for (const issue of error.issues) {
      const key = issue.path.join('.') || 'form'
      details[key] = [...(details[key] || []), issue.message]
    }
    res.status(422).json({ error: 'Please check the submitted details.', details })
    return
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (error instanceof OtpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Invalid JSON request.' })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

export async function startServer() {
  await initializeDatabase()
  const port = Number(process.env.PORT || 4000)
  app.listen(port, '0.0.0.0', () => {
    console.log(`Hotel Corona API ready at http://localhost:${port}`)
    console.log(`Email alerts: ${notificationStatus().mode}`)
  })
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  startServer().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}

export { app }
