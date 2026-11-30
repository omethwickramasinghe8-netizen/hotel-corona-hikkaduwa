import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import sharp from 'sharp'

const tempDir = await mkdtemp(path.join(tmpdir(), 'corona-api-test-'))
process.env.NODE_ENV = 'test'
process.env.DB_FILE = path.join(tempDir, 'database.json')
process.env.JWT_SECRET = 'corona-integration-test-secret-with-enough-length'
process.env.ADMIN_EMAIL = 'admin@hotelcorona.lk'
process.env.NOTIFICATIONS_MODE = 'dry-run'

const { app } = await import('./index.ts')
const { initializeDatabase } = await import('./db.ts')
await initializeDatabase()

const server = app.listen(0, '127.0.0.1')
await new Promise((resolve) => server.once('listening', resolve))
const base = `http://127.0.0.1:${server.address().port}`

const isoAfterDays = (days) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

async function request(url, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${base}${url}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  const setCookie = response.headers.getSetCookie?.()[0]?.split(';')[0] || ''
  return { response, data, setCookie }
}

test('Hotel Corona booking, staff controls and security flow', { timeout: 60000 }, async (t) => {
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    server.closeAllConnections?.()
    await rm(tempDir, { recursive: true, force: true })
  })

  const rooms = await request('/api/rooms')
  assert.equal(rooms.response.status, 200)
  assert.equal(rooms.data.rooms.length, 2)
  assert.ok(rooms.data.rooms.every((room) => typeof room.active === 'boolean'))

  const unauthorized = await request('/api/account/reservations')
  assert.equal(unauthorized.response.status, 401)

  const email = `guest-${Date.now()}@example.com`
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'API Test Guest', email, phone: '+94 77 123 4567', password: 'TestPassword!2026' },
  })
  assert.equal(registration.response.status, 201)
  assert.equal(registration.data.user.role, 'guest')
  assert.equal(registration.data.user.passwordHash, undefined)
  assert.equal(registration.data.user.blocked, false)
  assert.ok(registration.setCookie.startsWith('corona_guest='))
  const guestCookie = registration.setCookie

  const checkIn = isoAfterDays(45)
  const checkOut = isoAfterDays(47)
  const availability = await request(`/api/availability?roomId=deluxe-queen&checkIn=${checkIn}&checkOut=${checkOut}&adults=2&children=0`)
  assert.equal(availability.response.status, 200)
  assert.equal(availability.data.available, true)
  assert.equal(availability.data.total, 19000)
  assert.equal(availability.data.discountPercent, 0)

  const reservationBody = {
    roomId: 'deluxe-queen', checkIn, checkOut, adults: 2, children: 0,
    guestName: 'API Test Guest', guestEmail: email, guestPhone: '+94 77 123 4567',
    passportNumber: 'TEST123456', country: 'Sri Lanka', notes: 'Integration test reservation',
  }

  const reviewResponse = await request('/api/reviews', {
    method: 'POST',
    body: {
      name: 'API Reviewer', email: 'reviewer@example.com', country: 'Sri Lanka', rating: 5,
      title: 'Wonderful Hikkaduwa stay', comment: 'The room was clean and comfortable, and the hotel team made our beach holiday even better.',
    },
  })
  assert.equal(reviewResponse.response.status, 201)
  assert.equal(reviewResponse.data.review.status, 'pending')
  assert.equal(reviewResponse.data.review.email, undefined)
  const submittedReviewId = reviewResponse.data.review.id

  const publicReviewsBefore = await request('/api/reviews')
  assert.equal(publicReviewsBefore.response.status, 200)
  assert.ok(!publicReviewsBefore.data.reviews.some((item) => item.id === submittedReviewId))

  const disabledPasswordLogin = await request('/api/admin/login', {
    method: 'POST',
    body: { email: 'admin@hotelcorona.lk', password: 'CoronaAdmin!2026' },
  })
  assert.equal(disabledPasswordLogin.response.status, 410)

  const unauthorizedPhone = await request('/api/admin/otp/request', {
    method: 'POST',
    body: { phone: '+94770000000' },
  })
  assert.equal(unauthorizedPhone.response.status, 422)

  const otpRequest = await request('/api/admin/otp/request', {
    method: 'POST',
    body: { phone: '+94769716121' },
  })
  assert.equal(otpRequest.response.status, 200)
  assert.equal(otpRequest.data.mode, 'dry-run')
  assert.match(otpRequest.data.previewCode, /^\d{6}$/)

  const invalidOtp = await request('/api/admin/otp/verify', {
    method: 'POST',
    body: { phone: '+94769716121', code: '000000' },
  })
  assert.equal(invalidOtp.response.status, 401)

  const adminLogin = await request('/api/admin/otp/verify', {
    method: 'POST',
    body: { phone: '+94769716121', code: otpRequest.data.previewCode },
  })
  assert.equal(adminLogin.response.status, 200)
  assert.equal(adminLogin.data.admin.role, 'admin')
  const adminCookie = adminLogin.setCookie

  const reusedOtp = await request('/api/admin/otp/verify', {
    method: 'POST',
    body: { phone: '+94769716121', code: otpRequest.data.previewCode },
  })
  assert.equal(reusedOtp.response.status, 401)

  const unauthorizedReviews = await request('/api/admin/reviews')
  assert.equal(unauthorizedReviews.response.status, 401)

  const initialNotifications = await request('/api/admin/notifications', { cookie: adminCookie })
  const otpAlerts = initialNotifications.data.notifications.filter((item) => item.type === 'otp')
  assert.equal(otpAlerts.length, 2)
  assert.deepEqual(new Set(otpAlerts.map((item) => item.recipient)), new Set(['+94769716121', '+94770805462']))
  assert.ok(otpAlerts.every((item) => item.status === 'dry-run'))
  assert.ok(otpAlerts.every((item) => !item.body.includes(otpRequest.data.previewCode)))

  const settingsResponse = await request('/api/admin/settings', { cookie: adminCookie })
  assert.equal(settingsResponse.response.status, 200)
  const updatedSettings = { ...settingsResponse.data.settings, announcement: 'Test direct-booking offer', contactEmail: 'test@hotelcorona.lk' }
  const saveSettings = await request('/api/admin/settings', { method: 'PATCH', cookie: adminCookie, body: updatedSettings })
  assert.equal(saveSettings.response.status, 200)
  assert.equal(saveSettings.data.settings.announcement, 'Test direct-booking offer')
  const publicSettings = await request('/api/settings')
  assert.equal(publicSettings.data.settings.contactEmail, 'test@hotelcorona.lk')

  const discountResponse = await request('/api/admin/discounts', {
    method: 'POST', cookie: adminCookie,
    body: { name: 'API test offer', percent: 20, startDate: checkIn, endDate: checkOut, roomId: 'deluxe-queen', active: true },
  })
  assert.equal(discountResponse.response.status, 201)
  const discount = discountResponse.data.discount

  const discountedAvailability = await request(`/api/availability?roomId=deluxe-queen&checkIn=${checkIn}&checkOut=${checkOut}&adults=2&children=0`)
  assert.equal(discountedAvailability.data.available, true)
  assert.equal(discountedAvailability.data.nightlyRate, 7600)
  assert.equal(discountedAvailability.data.originalNightlyRate, 9500)
  assert.equal(discountedAvailability.data.discountPercent, 20)
  assert.equal(discountedAvailability.data.total, 15200)
  assert.equal(discountedAvailability.data.discount.id, discount.id)

  const reservationResponse = await request('/api/reservations', {
    method: 'POST',
    cookie: guestCookie,
    body: reservationBody,
  })
  assert.equal(reservationResponse.response.status, 201)
  const reservation = reservationResponse.data.reservation
  assert.equal(reservation.status, 'pending')
  assert.equal(reservation.total, 15200)
  assert.equal(reservation.nightlyRate, 7600)
  assert.equal(reservation.originalNightlyRate, 9500)
  assert.equal(reservation.discountPercent, 20)
  assert.equal(reservation.passportNumber, 'TEST123456')
  assert.equal(reservation.nights, 2)

  const account = await request('/api/account/reservations', { cookie: guestCookie })
  assert.equal(account.response.status, 200)
  assert.ok(account.data.reservations.some((item) => item.id === reservation.id))

  const adminReviews = await request('/api/admin/reviews', { cookie: adminCookie })
  assert.equal(adminReviews.response.status, 200)
  assert.ok(adminReviews.data.reviews.some((item) => item.id === submittedReviewId))

  const approveReview = await request(`/api/admin/reviews/${submittedReviewId}`, {
    method: 'PATCH', cookie: adminCookie, body: { status: 'approved' },
  })
  assert.equal(approveReview.response.status, 200)
  assert.equal(approveReview.data.review.status, 'approved')

  const publicReviewsAfter = await request('/api/reviews')
  assert.ok(publicReviewsAfter.data.reviews.some((item) => item.id === submittedReviewId))
  assert.equal(publicReviewsAfter.data.reviews.find((item) => item.id === submittedReviewId).email, undefined)

  const notifications = await request('/api/admin/notifications', { cookie: adminCookie })
  assert.equal(notifications.response.status, 200)
  const alerts = notifications.data.notifications.filter((item) => item.reservationId === reservation.id)
  assert.equal(alerts.length, 2)
  assert.deepEqual(new Set(alerts.map((item) => item.recipient)), new Set(['+94769716121', '+94770805462']))
  assert.ok(alerts.every((item) => item.status === 'dry-run'))
  assert.ok(alerts[0].body.includes('API Test Guest'))
  assert.ok(alerts[0].body.includes('+94 77 123 4567'))
  assert.ok(alerts[0].body.includes('TEST123456'))
  assert.ok(alerts[0].body.includes(checkIn))
  assert.ok(alerts[0].body.includes(checkOut))

  const image = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#0b3b3c' } }).png().toBuffer()
  const upload = await fetch(`${base}/api/admin/uploads`, {
    method: 'POST',
    headers: { Cookie: adminCookie, 'Content-Type': 'image/png' },
    body: image,
  })
  assert.equal(upload.status, 201)
  const uploaded = await upload.json()
  assert.match(uploaded.url, /^\/api\/uploads\/[a-f0-9-]+\.webp$/)
  const uploadedImage = await fetch(`${base}${uploaded.url}`)
  assert.equal(uploadedImage.status, 200)
  assert.match(uploadedImage.headers.get('content-type'), /image\/webp/)

  const roomUpdate = await request('/api/admin/rooms/deluxe-queen', {
    method: 'PATCH', cookie: adminCookie,
    body: { ...rooms.data.rooms.find((room) => room.id === 'deluxe-queen'), tagline: 'Updated by integration test' },
  })
  assert.equal(roomUpdate.response.status, 200)
  assert.equal(roomUpdate.data.room.tagline, 'Updated by integration test')

  const pauseDiscount = await request(`/api/admin/discounts/${discount.id}`, {
    method: 'PATCH', cookie: adminCookie, body: { ...discount, active: false },
  })
  assert.equal(pauseDiscount.response.status, 200)
  assert.equal(pauseDiscount.data.discount.active, false)
  const deleteDiscount = await request(`/api/admin/discounts/${discount.id}`, { method: 'DELETE', cookie: adminCookie })
  assert.equal(deleteDiscount.response.status, 204)

  const conflict = await request('/api/admin/blocks', {
    method: 'POST', cookie: adminCookie,
    body: { roomId: 'deluxe-queen', startDate: checkIn, endDate: checkOut, reason: 'Should be rejected' },
  })
  assert.equal(conflict.response.status, 409)

  const confirm = await request(`/api/admin/reservations/${reservation.id}`, {
    method: 'PATCH', cookie: adminCookie, body: { status: 'confirmed' },
  })
  assert.equal(confirm.response.status, 200)
  assert.equal(confirm.data.reservation.status, 'confirmed')

  const cancel = await request(`/api/account/reservations/${reservation.id}/cancel`, {
    method: 'PATCH', cookie: guestCookie,
  })
  assert.equal(cancel.response.status, 200)
  assert.equal(cancel.data.reservation.status, 'cancelled')

  const secondReservationResponse = await request('/api/reservations', {
    method: 'POST', cookie: guestCookie, body: reservationBody,
  })
  assert.equal(secondReservationResponse.response.status, 201)
  const secondReservation = secondReservationResponse.data.reservation
  assert.equal(secondReservation.discountPercent, 0)
  assert.equal(secondReservation.total, 19000)

  const cancellationMessage = 'Your stay was cancelled by the hotel. Please call us to arrange another date.'
  const adminCancel = await request(`/api/admin/reservations/${secondReservation.id}/cancel`, {
    method: 'POST', cookie: adminCookie,
    body: { message: cancellationMessage, blockGuest: true, blockReason: 'Integration test block' },
  })
  assert.equal(adminCancel.response.status, 200)
  assert.equal(adminCancel.data.reservation.status, 'cancelled')
  assert.equal(adminCancel.data.reservation.cancellationMessage, cancellationMessage)
  assert.equal(adminCancel.data.notifications.length, 3)
  assert.deepEqual(new Set(adminCancel.data.notifications.map((item) => item.recipient)), new Set(['+94769716121', '+94770805462', '+94 77 123 4567']))
  assert.ok(adminCancel.data.notifications.every((item) => item.status === 'dry-run'))
  assert.ok(adminCancel.data.notifications.find((item) => item.recipient === '+94 77 123 4567').body.includes(cancellationMessage))

  const guests = await request('/api/admin/guests', { cookie: adminCookie })
  const blockedGuest = guests.data.guests.find((guest) => guest.email === email)
  assert.equal(blockedGuest.blocked, true)
  assert.equal(blockedGuest.blockReason, 'Integration test block')

  const blockedBooking = await request('/api/reservations', {
    method: 'POST', cookie: guestCookie, body: reservationBody,
  })
  assert.equal(blockedBooking.response.status, 403)

  const unblockGuest = await request(`/api/admin/guests/${blockedGuest.id}`, {
    method: 'PATCH', cookie: adminCookie, body: { blocked: false },
  })
  assert.equal(unblockGuest.response.status, 200)
  assert.equal(unblockGuest.data.guest.blocked, false)

  const stats = await request('/api/admin/stats', { cookie: adminCookie })
  assert.equal(stats.response.status, 200)
  assert.equal(stats.data.stats.totalReservations, 5)
  assert.equal(stats.data.notifications.mode, 'dry-run')

  const csv = await request('/api/admin/export.csv', { cookie: adminCookie })
  assert.equal(csv.response.status, 200)
  assert.match(csv.response.headers.get('content-type'), /text\/csv/)
  assert.ok(csv.data.includes(reservation.code))
  assert.ok(csv.data.includes('Passport / ID'))
  assert.ok(csv.data.includes('TEST123456'))

  const secondaryPhoneOtp = await request('/api/admin/otp/request', {
    method: 'POST',
    body: { phone: '+94770805462' },
  })
  assert.equal(secondaryPhoneOtp.response.status, 200)
  const secondaryPhoneLogin = await request('/api/admin/otp/verify', {
    method: 'POST',
    body: { phone: '+94770805462', code: secondaryPhoneOtp.data.previewCode },
  })
  assert.equal(secondaryPhoneLogin.response.status, 200)
  assert.equal(secondaryPhoneLogin.data.admin.role, 'admin')
})
