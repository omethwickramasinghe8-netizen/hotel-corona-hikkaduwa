export type Role = 'guest' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  phone: string
  role: Role
  blocked: boolean
  createdAt: string
}

export interface GalleryPhoto {
  id: string
  src: string
  title: string
}

export interface SiteSettings {
  heroTitle: string
  heroAccent: string
  heroDescription: string
  heroImage: string
  welcomeText: string
  announcement: string
  contactEmail: string
  checkIn: string
  checkOut: string
  gallery: GalleryPhoto[]
  updatedAt: string
}

export interface Discount {
  id: string
  name: string
  percent: number
  startDate: string
  endDate: string
  roomId: string
  active: boolean
  createdAt: string
}

export interface AdminGuest {
  id: string
  name: string
  email: string
  phone: string
  blocked: boolean
  blockReason: string
  createdAt: string
  reservationCount: number
}

export interface Room {
  id: string
  name: string
  tagline: string
  description: string
  image: string
  size: number
  maxGuests: number
  bed: string
  rate: number
  inventory: number
  features: string[]
  active: boolean
}

export type ReservationStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed'

export interface Reservation {
  id: string
  code: string
  userId: string
  roomId: string
  roomName: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  guestName: string
  guestEmail: string
  guestPhone: string
  passportNumber: string
  country: string
  notes: string
  nightlyRate: number
  originalNightlyRate: number
  discountPercent: number
  total: number
  status: ReservationStatus
  cancellationMessage?: string
  paymentMethod: 'pay-at-hotel'
  createdAt: string
  updatedAt: string
}

export interface AvailabilityDay {
  date: string
  totalRooms: number
  availableRooms: number
  reservedRooms: number
  blockedRooms: number
}

export interface Notification {
  id: string
  type: 'reservation' | 'otp' | 'guest-message'
  reservationId?: string
  reservationCode?: string
  recipient: string
  channel: 'sms' | 'email'
  status: 'sent' | 'dry-run' | 'failed'
  body: string
  error?: string
  providerSid?: string
  providerId?: string
  createdAt: string
}

export interface Block {
  id: string
  roomId: string
  startDate: string
  endDate: string
  reason: string
  createdAt: string
}

export interface Review {
  id: string
  name: string
  email?: string
  country: string
  rating: number
  title: string
  comment: string
  status: 'pending' | 'approved' | 'rejected'
  source: 'website'
  createdAt: string
  moderatedAt?: string
}

export interface AdminStats {
  totalReservations: number
  pending: number
  confirmed: number
  cancelled: number
  completed: number
  upcomingGuests: number
  revenue: number
  occupancy: number
  pendingReviews: number
}

export interface ApiError {
  error: string
  details?: Record<string, string[]>
}
