import { randomUUID } from 'node:crypto'
import twilio from 'twilio'
import { updateDatabase } from './db'
import type { Notification, Reservation } from './types'

export const notificationRecipients = ['+94769716121', '+94770805462'] as const

export function notificationStatus() {
  const configured = Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER)
  const mode = process.env.NOTIFICATIONS_MODE === 'live' && configured ? 'live' as const : 'dry-run' as const
  return { mode, configured, recipients: [...notificationRecipients] }
}

interface SmsMessage {
  recipient: string
  body: string
  dryRunBody?: string
  storedBody?: string
  type: Notification['type']
  reservationId?: string
  reservationCode?: string
}

export async function sendSmsMessages(messages: SmsMessage[]) {
  const { mode } = notificationStatus()
  const client = mode === 'live' ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN) : null
  const records: Notification[] = []

  for (const message of messages) {
    const base = {
      id: randomUUID(),
      type: message.type,
      reservationId: message.reservationId,
      reservationCode: message.reservationCode,
      recipient: message.recipient,
      channel: 'sms' as const,
      body: message.storedBody || (mode === 'dry-run' ? message.dryRunBody || message.body : message.body),
      createdAt: new Date().toISOString(),
    }
    if (!client) {
      records.push({ ...base, status: 'dry-run' })
      continue
    }
    try {
      const sent = await client.messages.create({ from: process.env.TWILIO_FROM_NUMBER, to: message.recipient, body: message.body })
      records.push({ ...base, status: 'sent', providerSid: sent.sid })
    } catch (error) {
      records.push({ ...base, status: 'failed', error: error instanceof Error ? error.message : 'SMS delivery failed' })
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
    `Passport / ID: ${reservation.passportNumber}`,
    `Room: ${reservation.roomName}`,
    `Dates: ${reservation.checkIn} to ${reservation.checkOut} (${reservation.nights} nights)`,
    `Guests: ${reservation.adults} adult${reservation.adults === 1 ? '' : 's'}${reservation.children ? `, ${reservation.children} child` : ''}`,
    `Estimated total: LKR ${reservation.total.toLocaleString('en-US')}`,
    `Status: ${reservation.status.toUpperCase()}`,
    `Payment: Pay at hotel`,
    reservation.notes ? `Notes: ${reservation.notes}` : '',
  ].filter(Boolean).join('\n')
}

export async function sendReservationNotifications(reservation: Reservation) {
  const body = reservationMessage(reservation)
  return sendSmsMessages(notificationRecipients.map((recipient) => ({
    recipient,
    body,
    type: 'reservation',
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

  return sendSmsMessages([
    ...notificationRecipients.map((recipient) => ({
      recipient,
      body: hotelBody,
      type: 'reservation' as const,
      reservationId: reservation.id,
      reservationCode: reservation.code,
    })),
    {
      recipient: reservation.guestPhone,
      body: guestBody,
      type: 'guest-message',
      reservationId: reservation.id,
      reservationCode: reservation.code,
    },
  ])
}
