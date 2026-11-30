import { randomUUID } from 'node:crypto'
import { updateDatabase } from './db'
import type { Notification, Reservation } from './types'

export const notificationRecipients = ['+94769716121', '+94770805462'] as const

export function hotelInboxes(): string[] {
  const raw = process.env.NOTIFY_EMAIL || process.env.CONTACT_EMAIL || 'stay@hotelcoronahikkaduwa.lk'
  return raw.split(',').map((entry) => entry.trim()).filter(Boolean)
}

export function notificationStatus() {
  const configured = Boolean(process.env.BREVO_API_KEY && process.env.NOTIFY_EMAIL && process.env.NOTIFY_FROM_EMAIL)
  const mode = process.env.NOTIFICATIONS_MODE === 'live' && configured ? 'live' as const : 'dry-run' as const
  return { mode, configured, recipients: [...notificationRecipients], email: process.env.NOTIFY_EMAIL || '' }
}

interface EmailMessage {
  recipient: string
  subject: string
  body: string
  dryRunBody?: string
  storedBody?: string
  type: Notification['type']
  reservationId?: string
  reservationCode?: string
}

export async function sendEmailMessages(messages: EmailMessage[]) {
  const { mode } = notificationStatus()
  const apiKey = process.env.BREVO_API_KEY
  const sender = process.env.NOTIFY_FROM_EMAIL
  const records: Notification[] = []

  for (const message of messages) {
    const base = {
      id: randomUUID(),
      type: message.type,
      reservationId: message.reservationId,
      reservationCode: message.reservationCode,
      recipient: message.recipient,
      channel: 'email' as const,
      body: message.storedBody || (mode === 'dry-run' ? message.dryRunBody || message.body : message.body),
      createdAt: new Date().toISOString(),
    }
    if (mode !== 'live' || !apiKey || !sender) {
      records.push({ ...base, status: 'dry-run' })
      continue
    }
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: sender, name: 'Hotel Corona Hikkaduwa' },
          to: [{ email: message.recipient }],
          subject: message.subject,
          textContent: message.body,
        }),
      })
      if (!response.ok) {
        const detail = await response.text()
        throw new Error(`Brevo ${response.status}: ${detail.slice(0, 200)}`)
      }
      const data = await response.json() as { messageId?: string }
      records.push({ ...base, status: 'sent', providerId: data.messageId })
    } catch (error) {
      records.push({ ...base, status: 'failed', error: error instanceof Error ? error.message : 'Email delivery failed' })
    }
  }

  await updateDatabase((db) => {
    db.notifications.push(...records)
  })
  return records
}

export function reservationMessage(reservation: Reservation) {
  return [
    'NEW HOTEL CORONA HIKKADUWA RESERVATION',
    `Reference: ${reservation.code}`,
    `Guest: ${reservation.guestName}`,
    `Guest phone: ${reservation.guestPhone}`,
    `Guest email: ${reservation.guestEmail}`,
    `Passport / ID: ${reservation.passportNumber}`,
    `Room: ${reservation.roomName}`,
    `Check-in: ${reservation.checkIn}`,
    `Check-out: ${reservation.checkOut}`,
    `Nights: ${reservation.nights}`,
    `Guests: ${reservation.adults} adult${reservation.adults === 1 ? '' : 's'}${reservation.children ? `, ${reservation.children} child` : ''}`,
    `Estimated total: LKR ${reservation.total.toLocaleString('en-US')}`,
    `Status: ${reservation.status.toUpperCase()}`,
    `Payment: Pay at hotel`,
    reservation.notes ? `Notes: ${reservation.notes}` : '',
  ].filter(Boolean).join('\n')
}

export async function sendReservationNotifications(reservation: Reservation) {
  return sendEmailMessages(hotelInboxes().map((recipient) => ({
    recipient,
    subject: `New reservation ${reservation.code} — ${reservation.guestName}`,
    body: reservationMessage(reservation),
    type: 'reservation' as const,
    reservationId: reservation.id,
    reservationCode: reservation.code,
  })))
}

export async function sendCancellationNotifications(reservation: Reservation, guestMessage: string) {
  const hotelBody = [
    'HOTEL CORONA HIKKADUWA RESERVATION CANCELLED',
    `Reference: ${reservation.code}`,
    `Guest: ${reservation.guestName}`,
    `Room: ${reservation.roomName}`,
    `Dates: ${reservation.checkIn} to ${reservation.checkOut}`,
    `Message to guest: ${guestMessage}`,
  ].join('\n')
  const guestBody = [
    'HOTEL CORONA HIKKADUWA',
    `Reservation ${reservation.code} has been cancelled.`,
    `Room: ${reservation.roomName}`,
    `Dates: ${reservation.checkIn} to ${reservation.checkOut}`,
    guestMessage,
    'Please call +94 76 971 6121 if you need help.',
  ].join('\n')

  const messages: EmailMessage[] = hotelInboxes().map((recipient) => ({
    recipient,
    subject: `Reservation cancelled ${reservation.code} — ${reservation.guestName}`,
    body: hotelBody,
    type: 'reservation' as const,
    reservationId: reservation.id,
    reservationCode: reservation.code,
  }))
  if (reservation.guestEmail) {
    messages.push({
      recipient: reservation.guestEmail,
      subject: `Your Hotel Corona reservation ${reservation.code} was cancelled`,
      body: guestBody,
      type: 'guest-message',
      reservationId: reservation.id,
      reservationCode: reservation.code,
    })
  }
  return sendEmailMessages(messages)
}