import type { NextFunction, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { getDatabase, publicUser } from './db'
import type { User } from './types'

const guestCookie = 'corona_guest'
const adminCookie = 'corona_admin'
const maxAge = 60 * 60 * 24 * 7

function secret() {
  const value = process.env.JWT_SECRET
  if (value && value.length >= 24) return value
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set to at least 24 characters')
  return 'local-preview-only-corona-secret-change-before-production'
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export function createSession(res: Response, user: User, kind: 'guest' | 'admin') {
  const token = jwt.sign({ role: user.role, kind }, secret(), { subject: user.id, expiresIn: '7d' })
  res.cookie(kind === 'admin' ? adminCookie : guestCookie, token, { ...cookieOptions, maxAge: maxAge * 1000 })
}

export function clearSession(res: Response, kind: 'guest' | 'admin') {
  res.clearCookie(kind === 'admin' ? adminCookie : guestCookie, cookieOptions)
}

export function sessionUser(req: Request, kind: 'guest' | 'admin'): User | null {
  const token = req.cookies?.[kind === 'admin' ? adminCookie : guestCookie]
  if (!token || typeof token !== 'string') return null
  try {
    const payload = jwt.verify(token, secret())
    if (typeof payload === 'string' || payload.kind !== kind || payload.role !== kind) return null
    const user = getDatabase().users.find((item) => item.id === payload.sub)
    return user?.role === kind ? user : null
  } catch {
    return null
  }
}

export function requireRole(kind: 'guest' | 'admin') {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = sessionUser(req, kind)
    if (!user) {
      res.status(401).json({ error: kind === 'admin' ? 'Please sign in to the control dashboard.' : 'Please sign in to continue.' })
      return
    }
    req.user = user
    next()
  }
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash)
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12)
}

export function safeUser(user: User) {
  return publicUser(user)
}

declare global {
  namespace Express {
    interface Request {
      user?: User
    }
  }
}
