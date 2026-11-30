import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import { getDatabase } from './db'
import { hotelInboxes, notificationStatus, sendEmailMessages } from './notifications'

const OTP_TTL_MS = 5 * 60 * 1000
const RESEND_COOLDOWN_MS = 45 * 1000
const MAX_ATTEMPTS = 5
export const staffPhones = ['+94769716121', '+94770805462'] as const

interface OtpChallenge {
  phone: string
  codeHash: string
  expiresAt: number
  attempts: number
  requestedAt: number
}

export class OtpError extends Error {
  status: number

  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

const challenges = new Map<string, OtpChallenge>()
const hashCode = (code: string) => createHash('sha256').update(code).digest('hex')

function normalizeStaffPhone(rawPhone: string) {
  const phone = rawPhone.replace(/[^\d+]/g, '')
  if (!staffPhones.includes(phone as (typeof staffPhones)[number])) {
    throw new OtpError('This hotel phone number is not authorized for staff access.', 403)
  }
  return phone
}

function pruneExpired() {
  const now = Date.now()
  for (const [phone, challenge] of challenges) {
    if (challenge.expiresAt <= now) challenges.delete(phone)
  }
}

async function deliverOtp(code: string, phone: string) {
  const { mode } = notificationStatus()
  const body = `Hotel Corona admin sign-in code: ${code}. It expires in 5 minutes. Never share this code.`
  const messages = hotelInboxes().map((recipient) => ({
    recipient,
    subject: 'Hotel Corona admin sign-in code',
    body,
    dryRunBody: `Preview admin sign-in code generated for ${phone}. No real email was sent.`,
    storedBody: 'Hotel Corona admin sign-in code sent to the hotel email. The code expires in 5 minutes and is not stored.',
    type: 'otp' as const,
  }))

  if (mode === 'dry-run') {
    if (process.env.NODE_ENV === 'production') {
      throw new OtpError('Email sign-in is not configured. Contact the hotel administrator before enabling staff access.', 503)
    }
    await sendEmailMessages(messages)
    return { mode, previewCode: code }
  }

  const records = await sendEmailMessages(messages)
  if (records.some((record) => record.status !== 'sent')) {
    throw new OtpError('The sign-in code could not be emailed to the hotel. Please try again shortly.', 502)
  }
  return { mode }
}

export async function requestAdminOtp(rawPhone: string) {
  const phone = normalizeStaffPhone(rawPhone)
  const admin = getDatabase().users.find((user) => user.role === 'admin')
  const { mode } = notificationStatus()
  const genericResponse = {
    message: 'If this is a registered hotel phone, a six-digit sign-in code has been emailed to the hotel inbox.',
    expiresIn: OTP_TTL_MS / 1000,
    mode,
  }

  if (!admin) return genericResponse

  pruneExpired()
  const existing = challenges.get(phone)
  const now = Date.now()
  if (existing && now - existing.requestedAt < RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.requestedAt)) / 1000)
    throw new OtpError(`Please wait ${waitSeconds} seconds before requesting another code.`, 429)
  }

  const code = String(randomInt(100000, 1000000))
  challenges.set(phone, {
    phone,
    codeHash: hashCode(code),
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    requestedAt: now,
  })

  try {
    const delivery = await deliverOtp(code, phone)
    return { ...genericResponse, ...delivery }
  } catch (error) {
    challenges.delete(phone)
    throw error
  }
}

export function verifyAdminOtp(rawPhone: string, code: string) {
  const phone = normalizeStaffPhone(rawPhone)
  const challenge = challenges.get(phone)
  if (!challenge || challenge.expiresAt <= Date.now()) {
    challenges.delete(phone)
    throw new OtpError('This sign-in code has expired or was not requested. Please request a new code.', 401)
  }

  const matches = timingSafeEqual(Buffer.from(challenge.codeHash, 'hex'), Buffer.from(hashCode(code), 'hex'))
  if (!matches) {
    challenge.attempts += 1
    if (challenge.attempts >= MAX_ATTEMPTS) {
      challenges.delete(phone)
      throw new OtpError('Too many incorrect attempts. Please request a new sign-in code.', 429)
    }
    throw new OtpError(`That code is incorrect. ${MAX_ATTEMPTS - challenge.attempts} attempts remaining.`, 401)
  }

  challenges.delete(phone)
  return getDatabase().users.find((user) => user.role === 'admin') || null
}
