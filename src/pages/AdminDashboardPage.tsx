import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  BellRing,
  CalendarCheck2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  ExternalLink,
  Eye,
  ImagePlus,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  MapPin,
  MessageSquareText,
  Percent,
  Phone,
  Plus,
  Save,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Smartphone,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { useAdminAuth } from '../context/AdminAuthContext'
import { api, getApiError } from '../lib/api'
import { prettyDate, toISODate, todayISO } from '../lib/dates'
import { formatLKR } from '../lib/hotel'
import type { AdminGuest, AdminStats, AvailabilityDay, Block, Discount, Notification, Reservation, ReservationStatus, Review, Room, SiteSettings } from '../lib/types'

type Tab = 'overview' | 'reservations' | 'calendar' | 'rooms' | 'content' | 'discounts' | 'guests' | 'reviews' | 'notifications'

interface DashboardPayload {
  stats: AdminStats
  reservations: Reservation[]
  rooms: Room[]
  reviews: Review[]
  notifications: Notification[]
  notificationStatus: { mode: 'live' | 'dry-run'; configured: boolean; recipients: string[]; email?: string }
  settings: SiteSettings
  discounts: Discount[]
  guests: AdminGuest[]
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const statusLabels: Record<ReservationStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
}

const emptyDiscount = { name: '', percent: 10, startDate: todayISO(), endDate: format(addDays(new Date(), 30), 'yyyy-MM-dd'), roomId: 'all', active: true }

export function AdminDashboardPage() {
  const { admin, loading: authLoading, logout } = useAdminAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all')
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Reservation | null>(null)
  const [cancelForm, setCancelForm] = useState({ message: '', blockGuest: false, blockReason: '' })
  const [actionId, setActionId] = useState<string | null>(null)
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const [calendarRoom, setCalendarRoom] = useState('all')
  const [calendarData, setCalendarData] = useState<{ days: AvailabilityDay[]; blocks: Block[] }>({ days: [], blocks: [] })
  const [blockModal, setBlockModal] = useState(false)
  const [blockDate, setBlockDate] = useState(todayISO())
  const [blockForm, setBlockForm] = useState({ roomId: 'deluxe-queen', startDate: todayISO(), endDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'), reason: 'Maintenance' })
  const [editingRooms, setEditingRooms] = useState<Room[]>([])
  const [editingSettings, setEditingSettings] = useState<SiteSettings | null>(null)
  const [discountForm, setDiscountForm] = useState(emptyDiscount)
  const [guestReasons, setGuestReasons] = useState<Record<string, string>>({})
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [showInstallHelp, setShowInstallHelp] = useState(false)
  const [isIOS] = useState(() => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  const [isDesktop] = useState(() => window.innerWidth >= 900 && window.matchMedia('(pointer: fine)').matches && !/Android|iPhone|iPad|iPod/.test(navigator.userAgent))

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dashboard, reservations, rooms, reviews, notifications, settings, discounts, guests] = await Promise.all([
        api<{ stats: AdminStats; notifications: DashboardPayload['notificationStatus'] }>('/api/admin/stats'),
        api<{ reservations: Reservation[] }>('/api/admin/reservations'),
        api<{ rooms: Room[] }>('/api/rooms'),
        api<{ reviews: Review[] }>('/api/admin/reviews'),
        api<{ notifications: Notification[] }>('/api/admin/notifications'),
        api<{ settings: SiteSettings }>('/api/admin/settings'),
        api<{ discounts: Discount[] }>('/api/admin/discounts'),
        api<{ guests: AdminGuest[] }>('/api/admin/guests'),
      ])
      setData({
        stats: dashboard.stats,
        reservations: reservations.reservations,
        rooms: rooms.rooms,
        reviews: reviews.reviews,
        notifications: notifications.notifications,
        notificationStatus: dashboard.notifications,
        settings: settings.settings,
        discounts: discounts.discounts,
        guests: guests.guests,
      })
      setEditingRooms(rooms.rooms)
      setEditingSettings(settings.settings)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadCalendar = useCallback(async () => {
    const params = new URLSearchParams({ month: format(month, 'yyyy-MM') })
    if (calendarRoom !== 'all') params.set('roomId', calendarRoom)
    try {
      const result = await api<{ days: AvailabilityDay[]; blocks: Block[] }>(`/api/admin/availability?${params.toString()}`)
      setCalendarData(result)
    } catch (reason) {
      setError(getApiError(reason))
    }
  }, [month, calendarRoom])

  useEffect(() => { if (admin) void loadDashboard() }, [admin, loadDashboard])
  useEffect(() => { if (admin && (tab === 'calendar' || tab === 'overview')) void loadCalendar() }, [admin, tab, loadCalendar])
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const filteredReservations = useMemo(() => {
    if (!data) return []
    const query = search.toLowerCase()
    return data.reservations.filter((reservation) => {
      const matchesSearch = !query || [reservation.code, reservation.guestName, reservation.guestEmail, reservation.guestPhone, reservation.passportNumber, reservation.roomName].some((value) => value.toLowerCase().includes(query))
      return matchesSearch && (statusFilter === 'all' || reservation.status === statusFilter)
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [data, search, statusFilter])

  const calendarDays = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month])

  const notify = (message: string) => {
    setSuccess(message)
    window.setTimeout(() => setSuccess(''), 4500)
  }

  const updateRoom = (id: string, patch: Partial<Room>) => {
    setEditingRooms((current) => current.map((room) => room.id === id ? { ...room, ...patch } : room))
  }

  const updateStatus = async (reservation: Reservation, status: ReservationStatus) => {
    setActionId(reservation.id)
    setError('')
    try {
      await api(`/api/admin/reservations/${reservation.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await loadDashboard()
      setSelectedReservation(null)
      notify(`Reservation ${reservation.code} marked ${status}.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const openCancel = (reservation: Reservation) => {
    setCancelTarget(reservation)
    setCancelForm({ message: 'We are sorry to cancel your reservation. Please contact the hotel so we can help with alternative arrangements.', blockGuest: false, blockReason: '' })
    setError('')
  }

  const submitCancellation = async (event: FormEvent) => {
    event.preventDefault()
    if (!cancelTarget) return
    setActionId(cancelTarget.id)
    setError('')
    try {
      await api(`/api/admin/reservations/${cancelTarget.id}/cancel`, { method: 'POST', body: JSON.stringify(cancelForm) })
      await loadDashboard()
      setCancelTarget(null)
      setSelectedReservation(null)
      notify(`Reservation ${cancelTarget.code} cancelled and guest message queued.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const resendNotification = async (reservation: Reservation) => {
    setActionId(reservation.id)
    setError('')
    try {
      await api(`/api/admin/reservations/${reservation.id}/notify`, { method: 'POST' })
      await loadDashboard()
      notify(`Email notification re-queued for ${reservation.code}.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const uploadImage = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.')
    if (file.size > 8 * 1024 * 1024) throw new Error('Please choose an image smaller than 8 MB.')
    const result = await api<{ url: string }>('/api/admin/uploads', { method: 'POST', headers: { 'Content-Type': file.type }, body: file })
    return result.url
  }

  const saveRoom = async (room: Room) => {
    setActionId(room.id)
    setError('')
    try {
      await api(`/api/admin/rooms/${room.id}`, { method: 'PATCH', body: JSON.stringify(room) })
      await loadDashboard()
      notify(`${room.name} updated.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const changeRoomImage = async (roomId: string, file?: File) => {
    if (!file) return
    setActionId(`${roomId}-image`)
    setError('')
    try {
      const url = await uploadImage(file)
      updateRoom(roomId, { image: url })
      notify('Photo uploaded. Save the room to publish it.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault()
    if (!editingSettings) return
    setActionId('settings')
    setError('')
    try {
      await api('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(editingSettings) })
      await loadDashboard()
      notify('Website content and photos updated.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const changeHeroImage = async (file?: File) => {
    if (!file || !editingSettings) return
    setActionId('hero-image')
    setError('')
    try {
      const url = await uploadImage(file)
      setEditingSettings({ ...editingSettings, heroImage: url })
      notify('Hero photo uploaded. Save the site content to publish it.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const changeGalleryImage = async (index: number, file?: File) => {
    if (!file || !editingSettings) return
    setActionId(`gallery-${index}`)
    setError('')
    try {
      const url = await uploadImage(file)
      setEditingSettings({ ...editingSettings, gallery: editingSettings.gallery.map((photo, photoIndex) => photoIndex === index ? { ...photo, src: url } : photo) })
      notify('Gallery photo uploaded. Save the site content to publish it.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const createDiscount = async (event: FormEvent) => {
    event.preventDefault()
    setActionId('discount')
    setError('')
    try {
      await api('/api/admin/discounts', { method: 'POST', body: JSON.stringify(discountForm) })
      setDiscountForm(emptyDiscount)
      await loadDashboard()
      notify('Discount offer created.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const toggleDiscount = async (discount: Discount) => {
    setActionId(discount.id)
    setError('')
    try {
      await api(`/api/admin/discounts/${discount.id}`, { method: 'PATCH', body: JSON.stringify({ ...discount, active: !discount.active }) })
      await loadDashboard()
      notify(`Offer ${discount.active ? 'paused' : 'activated'}.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const deleteDiscount = async (discount: Discount) => {
    setActionId(discount.id)
    setError('')
    try {
      await api(`/api/admin/discounts/${discount.id}`, { method: 'DELETE' })
      await loadDashboard()
      notify('Offer deleted.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const setGuestBlocked = async (guest: AdminGuest, blocked: boolean) => {
    setActionId(guest.id)
    setError('')
    try {
      await api(`/api/admin/guests/${guest.id}`, { method: 'PATCH', body: JSON.stringify({ blocked, reason: guestReasons[guest.id] || '' }) })
      await loadDashboard()
      notify(`${guest.name} ${blocked ? 'blocked from new bookings' : 'can book again'}.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const moderateReview = async (review: Review, status: Review['status']) => {
    setActionId(review.id)
    setError('')
    try {
      await api(`/api/admin/reviews/${review.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await loadDashboard()
      notify(`Review ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'moved to pending'}.`)
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const createBlock = async (event: FormEvent) => {
    event.preventDefault()
    setActionId('block')
    setError('')
    try {
      await api('/api/admin/blocks', { method: 'POST', body: JSON.stringify({ ...blockForm, roomId: calendarRoom === 'all' ? blockForm.roomId : calendarRoom }) })
      setBlockModal(false)
      await Promise.all([loadCalendar(), loadDashboard()])
      notify('Dates blocked successfully.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const deleteBlock = async (block: Block) => {
    setActionId(block.id)
    try {
      await api(`/api/admin/blocks/${block.id}`, { method: 'DELETE' })
      await Promise.all([loadCalendar(), loadDashboard()])
      notify('Blocked dates released.')
    } catch (reason) {
      setError(getApiError(reason))
    } finally {
      setActionId(null)
    }
  }

  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') notify('Staff app installed.')
    setInstallPrompt(null)
  }

  const openInstall = () => {
    if (installPrompt) void installApp()
    else setShowInstallHelp(true)
  }

  if (authLoading) return <main className="page-loading"><LoaderCircle className="spin" /> Loading dashboard…</main>
  if (!admin) return <Navigate to="/admin/login" replace />

  const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'reservations', label: 'Reservations', icon: CalendarCheck2 },
    { id: 'calendar', label: 'Availability', icon: CalendarDays },
    { id: 'rooms', label: 'Rooms & rates', icon: Settings2 },
    { id: 'content', label: 'Website content', icon: ImagePlus },
    { id: 'discounts', label: 'Discounts', icon: Tag },
    { id: 'guests', label: 'Guests', icon: Users },
    { id: 'reviews', label: 'Guest reviews', icon: Star },
    { id: 'notifications', label: 'Email alerts', icon: BellRing },
  ]

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-sidebar__logo"><img src="/icons/icon.svg" alt="" /><span><strong>CORONA</strong><small>CONTROL CENTER</small></span></Link>
        <nav>{navItems.map((item) => <button key={item.id} className={tab === item.id ? 'is-active' : ''} onClick={() => { setTab(item.id); setError('') }}><item.icon size={18} />{item.label}{item.id === 'reservations' && data?.stats.pending ? <span>{data.stats.pending}</span> : null}{item.id === 'reviews' && data?.stats.pendingReviews ? <span>{data.stats.pendingReviews}</span> : null}</button>)}</nav>
        <div className="admin-sidebar__bottom">
          <button onClick={openInstall}><Smartphone size={17} /> Install staff app</button>
          <Link to="/" target="_blank"><ExternalLink size={17} /> View website <ArrowUpRight size={14} /></Link>
          <button onClick={() => void logout()}><LogOut size={17} /> Sign out</button>
          <div className="admin-user"><span>{admin.name.charAt(0)}</span><div><strong>{admin.name}</strong><small>Administrator</small></div></div>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div><span>Hotel Corona Hikkaduwa</span><strong>{navItems.find((item) => item.id === tab)?.label}</strong></div><div className="admin-topbar__right"><span className="admin-live-dot" /> Live dashboard <time>{format(new Date(), 'd MMM yyyy')}</time><button className="admin-mobile-action" onClick={openInstall} aria-label="Install staff app"><Smartphone size={17} /></button><button className="admin-mobile-action" onClick={() => void logout()} aria-label="Sign out"><LogOut size={17} /></button></div></header>
        <div className="admin-content">
          <AnimatePresence>{success && <motion.div className="toast" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Check size={17} />{success}</motion.div>}</AnimatePresence>
          {error && <div className="form-error admin-error" role="alert">{error}<button onClick={() => setError('')}><X size={15} /></button></div>}
          {loading && !data ? <div className="page-loading"><LoaderCircle className="spin" /> Loading control center…</div> : data && (
            <>
              {tab === 'overview' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Today at Corona</span><h1>Good to see you, {admin.name.split(' ')[0]}.</h1><p>Here’s what’s happening with your hotel.</p></div><button className="button button--dark button--small" onClick={() => void loadDashboard()}>Refresh data</button></div>
                  <div className="admin-stats-grid">
                    {[
                      { label: 'Total reservations', value: data.stats.totalReservations, icon: CalendarCheck2, tone: 'teal' },
                      { label: 'Pending requests', value: data.stats.pending, icon: MessageSquareText, tone: 'gold' },
                      { label: 'Upcoming guests', value: data.stats.upcomingGuests, icon: Users, tone: 'blue' },
                      { label: 'Pending reviews', value: data.stats.pendingReviews, icon: Star, tone: 'gold' },
                      { label: 'Estimated revenue', value: formatLKR(data.stats.revenue), icon: CircleDollarSign, tone: 'green' },
                    ].map((stat) => <div className={`admin-stat admin-stat--${stat.tone}`} key={stat.label}><span><stat.icon size={21} /></span><small>{stat.label}</small><strong>{stat.value}</strong><em><TrendingUp size={13} /> {stat.label === 'Pending requests' ? 'Needs your attention' : 'Live reservation data'}</em></div>)}
                  </div>
                  <div className="admin-overview-grid">
                    <section className="admin-panel"><div className="admin-panel__heading"><div><h2>Recent reservations</h2><p>Latest booking requests from your website.</p></div><button onClick={() => setTab('reservations')}>View all <ArrowRight size={15} /></button></div><div className="admin-recent-list">{data.reservations.slice(0, 5).map((reservation) => <button key={reservation.id} onClick={() => setSelectedReservation(reservation)}><span className="admin-recent-list__avatar">{reservation.guestName.charAt(0)}</span><div><strong>{reservation.guestName}</strong><small>{reservation.roomName} · {reservation.nights} nights</small></div><span><strong>{prettyDate(reservation.checkIn, { day: 'numeric', month: 'short' })}</strong><small>{reservation.code}</small></span><span className={`status status--${reservation.status}`}>{reservation.status}</span></button>)}{data.reservations.length === 0 && <p className="admin-empty">No reservations yet.</p>}</div></section>
                    <section className="admin-panel admin-occupancy"><div className="admin-panel__heading"><div><h2>Next 7 nights</h2><p>Room occupancy across the property.</p></div><CalendarDays size={20} /></div><div className="occupancy-bars">{Array.from({ length: 7 }, (_, index) => { const date = toISODate(new Date(Date.now() + index * 86400000)); const day = calendarData.days.find((item) => item.date === date); const booked = day?.reservedRooms ?? 0; const total = day?.totalRooms ?? 6; const percent = total ? Math.round((booked / total) * 100) : 0; return <div key={date}><span>{percent}%</span><i><b style={{ height: `${Math.max(percent, 4)}%` }} /></i><small>{format(new Date(`${date}T12:00:00`), 'EEE')}</small></div> })}</div><div className="admin-occupancy__footer"><span><i /> Reserved rooms</span><strong>{data.stats.occupancy}% overall occupancy</strong></div></section>
                  </div>
                  <div className="admin-overview-grid admin-overview-grid--bottom">
                    <section className="admin-panel"><div className="admin-panel__heading"><div><h2>Upcoming arrivals</h2><p>Guests expected next.</p></div><button onClick={() => setTab('calendar')}>Open calendar <ArrowRight size={15} /></button></div><div className="arrival-list">{data.reservations.filter((item) => ['pending', 'confirmed'].includes(item.status) && item.checkIn >= todayISO()).sort((a, b) => a.checkIn.localeCompare(b.checkIn)).slice(0, 4).map((reservation) => <div key={reservation.id}><span className="arrival-date"><strong>{format(new Date(`${reservation.checkIn}T12:00:00`), 'd')}</strong><small>{format(new Date(`${reservation.checkIn}T12:00:00`), 'MMM')}</small></span><div><strong>{reservation.guestName}</strong><small>{reservation.roomName} · {reservation.adults + reservation.children} guests</small></div><a href={`tel:${reservation.guestPhone}`}><Phone size={15} /></a></div>)}</div></section>
                    <section className="admin-panel admin-sms-panel"><div className="admin-panel__heading"><div><h2>SMS notifications</h2><p>Reservation and staff OTP alerts to both hotel numbers.</p></div><BellRing size={20} /></div><div className="sms-mode"><span className={`sms-mode__dot ${data.notificationStatus.mode === 'live' ? 'is-live' : ''}`} /><div><strong>{data.notificationStatus.mode === 'live' ? 'Live SMS enabled' : 'Safe preview mode'}</strong><small>{data.notificationStatus.mode === 'live' ? 'Twilio is configured and ready.' : 'Alerts are logged, not sent, until Twilio is configured.'}</small></div></div><div className="sms-recipients">{data.notificationStatus.recipients.map((number) => <span key={number}><Phone size={14} /> {number}</span>)}</div><button onClick={() => setTab('notifications')}>View alert history <ArrowRight size={15} /></button></section>
                  </div>
                </motion.div>
              )}

              {tab === 'reservations' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Bookings</span><h1>Reservations</h1><p>Review requests, confirm stays, message guests and protect inventory.</p></div><a className="button button--outline button--small" href="/api/admin/export.csv"><Download size={16} /> Export CSV</a></div>
                  <div className="admin-filters"><label className="admin-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, code, room, phone, passport…" /></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><span>{filteredReservations.length} results</span></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Guest</th><th>Reservation</th><th>Check-in</th><th>Check-out</th><th>Room</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filteredReservations.map((reservation) => <tr key={reservation.id}><td><strong>{reservation.guestName}</strong><small>{reservation.guestEmail}</small><small>{reservation.guestPhone}</small></td><td><strong>{reservation.code}</strong><small>{prettyDate(reservation.createdAt.slice(0, 10), { day: 'numeric', month: 'short' })}</small></td><td><strong>{prettyDate(reservation.checkIn, { weekday: 'short', day: 'numeric', month: 'short' })}</strong><small>from {data.settings.checkIn}</small></td><td><strong>{prettyDate(reservation.checkOut, { weekday: 'short', day: 'numeric', month: 'short' })}</strong><small>by {data.settings.checkOut} · {reservation.nights} nights</small></td><td>{reservation.roomName}</td><td><strong>{formatLKR(reservation.total)}</strong>{reservation.discountPercent > 0 && <small>{reservation.discountPercent}% discount applied</small>}</td><td><span className={`status status--${reservation.status}`}>{reservation.status}</span></td><td><div className="table-actions"><button onClick={() => setSelectedReservation(reservation)} aria-label="View reservation"><Eye size={16} /></button>{reservation.status === 'pending' && <button className="table-actions__confirm" onClick={() => void updateStatus(reservation, 'confirmed')} disabled={actionId === reservation.id} aria-label="Confirm reservation">{actionId === reservation.id ? <LoaderCircle className="spin" size={15} /> : <Check size={16} />}</button>}{reservation.status === 'confirmed' && <button onClick={() => void updateStatus(reservation, 'completed')} aria-label="Mark completed"><Check size={16} /></button>}{['pending', 'confirmed'].includes(reservation.status) && <button className="table-actions__cancel" onClick={() => openCancel(reservation)} aria-label="Cancel with message"><X size={16} /></button>}</div></td></tr>)}</tbody></table>{filteredReservations.length === 0 && <div className="admin-empty">No reservations match your filters.</div>}</div>
                </motion.div>
              )}

              {tab === 'calendar' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Inventory</span><h1>Availability calendar</h1><p>See reserved nights and block dates for maintenance or private use.</p></div><button className="button button--dark button--small" onClick={() => { setBlockForm({ roomId: calendarRoom === 'all' ? 'deluxe-queen' : calendarRoom, startDate: blockDate, endDate: format(addDays(new Date(`${blockDate}T12:00:00`), 1), 'yyyy-MM-dd'), reason: 'Maintenance' }); setBlockModal(true) }}><Plus size={16} /> Block dates</button></div>
                  <div className="admin-calendar-toolbar"><div><button className="icon-button" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button><h2>{format(month, 'MMMM yyyy')}</h2><button className="icon-button" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button></div><select value={calendarRoom} onChange={(event) => setCalendarRoom(event.target.value)}><option value="all">All rooms</option>{data.rooms.map((room) => <option value={room.id} key={room.id}>{room.name}</option>)}</select></div>
                  <div className="admin-calendar"><div className="admin-calendar__weekdays">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <span key={day}>{day}</span>)}</div><div className="admin-calendar__days">{calendarDays.map((day) => { const iso = toISODate(day); const info = calendarData.days.find((item) => item.date === iso); return <button key={iso} className={`${!isSameMonth(day, month) ? 'is-outside' : ''} ${info?.reservedRooms ? 'has-reservations' : ''} ${info?.blockedRooms ? 'has-blocks' : ''}`} onClick={() => { setBlockDate(iso); setBlockForm({ roomId: calendarRoom === 'all' ? 'deluxe-queen' : calendarRoom, startDate: iso, endDate: format(addDays(new Date(`${iso}T12:00:00`), 1), 'yyyy-MM-dd'), reason: 'Maintenance' }); setBlockModal(true) }}><span>{format(day, 'd')}</span>{info && <div><small><i className="dot dot--teal" /> {info.reservedRooms} reserved</small><small><i className="dot dot--gold" /> {info.blockedRooms} blocked</small></div>}<em>{info?.availableRooms ?? 0} available</em></button> })}</div></div>
                  <div className="admin-calendar-legend"><span><i className="dot dot--teal" /> Reserved</span><span><i className="dot dot--gold" /> Blocked</span><span>Click any date to block or release inventory.</span></div>
                  <section className="admin-panel admin-blocks"><div className="admin-panel__heading"><div><h2>Blocked dates</h2><p>Active blocks for {format(month, 'MMMM yyyy')}.</p></div></div>{calendarData.blocks.length ? calendarData.blocks.map((block) => <div className="block-row" key={block.id}><CalendarDays size={18} /><div><strong>{data.rooms.find((room) => room.id === block.roomId)?.name}</strong><small>{prettyDate(block.startDate)} — {prettyDate(block.endDate)} · {block.reason}</small></div><button onClick={() => void deleteBlock(block)} disabled={actionId === block.id}><Trash2 size={16} /> Release</button></div>) : <p className="admin-empty">No blocked dates this month.</p>}</section>
                </motion.div>
              )}

              {tab === 'rooms' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Inventory & pricing</span><h1>Rooms & rates</h1><p>Update room details, nightly rates, inventory, photos and sales status.</p></div></div>
                  <div className="admin-room-grid">{editingRooms.map((room) => <section className="admin-room-card" key={room.id}><div className="admin-room-card__image"><img src={room.image} alt={room.name} /><label className="image-upload-button">{actionId === `${room.id}-image` ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />} Change photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void changeRoomImage(room.id, event.target.files?.[0])} /></label></div><div><span className="eyebrow">{room.size} m² · Up to {room.maxGuests} guests</span><h2>{room.name}</h2><div className="admin-room-fields"><label className="field field--full"><span>Room name</span><input value={room.name} onChange={(event) => updateRoom(room.id, { name: event.target.value })} /></label><label className="field field--full"><span>Tagline</span><input value={room.tagline} onChange={(event) => updateRoom(room.id, { tagline: event.target.value })} /></label><label className="field field--full"><span>Description</span><textarea value={room.description} rows={4} onChange={(event) => updateRoom(room.id, { description: event.target.value })} /></label><label className="field"><span>Bed</span><input value={room.bed} onChange={(event) => updateRoom(room.id, { bed: event.target.value })} /></label><label className="field"><span>Size (m²)</span><input type="number" min={10} value={room.size} onChange={(event) => updateRoom(room.id, { size: Number(event.target.value) })} /></label><label className="field"><span>Maximum guests</span><input type="number" min={1} max={10} value={room.maxGuests} onChange={(event) => updateRoom(room.id, { maxGuests: Number(event.target.value) })} /></label><label className="field"><span>Nightly rate (LKR)</span><input type="number" min={0} step={500} value={room.rate} onChange={(event) => updateRoom(room.id, { rate: Number(event.target.value) })} /></label><label className="field"><span>Total rooms</span><input type="number" min={1} max={50} value={room.inventory} onChange={(event) => updateRoom(room.id, { inventory: Number(event.target.value) })} /></label><label className="field field--full"><span>Features (comma separated)</span><input value={room.features.join(', ')} onChange={(event) => updateRoom(room.id, { features: event.target.value.split(',').map((feature) => feature.trim()).filter(Boolean) })} /></label></div><label className="toggle-field"><input type="checkbox" checked={room.active} onChange={(event) => updateRoom(room.id, { active: event.target.checked })} /><span /> Accept online reservations</label><button className="button button--dark button--full" onClick={() => void saveRoom(room)} disabled={actionId === room.id}>{actionId === room.id ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save changes</button></div></section>)}</div>
                  <div className="admin-info-note"><ShieldCheck size={18} /><span>Inventory changes never remove existing reservations. The system prevents overbooking and rejects blocks that overlap active stays.</span></div>
                </motion.div>
              )}

              {tab === 'content' && editingSettings && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Website manager</span><h1>Website content</h1><p>Update the public homepage text, contact details, announcement and photos.</p></div></div>
                  <form className="admin-content-grid" onSubmit={saveSettings}>
                    <section className="admin-panel admin-settings-panel"><div className="admin-panel__heading"><div><h2>Homepage hero</h2><p>The first thing guests see.</p></div><ImagePlus size={20} /></div><div className="admin-settings-fields"><label className="field field--full"><span>Hero title</span><input value={editingSettings.heroTitle} onChange={(event) => setEditingSettings({ ...editingSettings, heroTitle: event.target.value })} required /></label><label className="field field--full"><span>Gold accent line</span><input value={editingSettings.heroAccent} onChange={(event) => setEditingSettings({ ...editingSettings, heroAccent: event.target.value })} required /></label><label className="field field--full"><span>Hero description</span><textarea value={editingSettings.heroDescription} rows={4} onChange={(event) => setEditingSettings({ ...editingSettings, heroDescription: event.target.value })} required /></label><div className="admin-image-preview"><img src={editingSettings.heroImage} alt="Hero preview" /><label className="image-upload-button">{actionId === 'hero-image' ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />} Upload hero photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void changeHeroImage(event.target.files?.[0])} /></label></div></div></section>
                    <section className="admin-panel admin-settings-panel"><div className="admin-panel__heading"><div><h2>Hotel information</h2><p>Shown across the public website.</p></div><Settings2 size={20} /></div><div className="admin-settings-fields"><label className="field field--full"><span>Welcome text</span><textarea value={editingSettings.welcomeText} rows={6} onChange={(event) => setEditingSettings({ ...editingSettings, welcomeText: event.target.value })} required /></label><label className="field field--full"><span>Announcement bar</span><input value={editingSettings.announcement} onChange={(event) => setEditingSettings({ ...editingSettings, announcement: event.target.value })} placeholder="e.g. 15% off direct bookings this December" /></label><label className="field field--full"><span>Contact email</span><input type="email" value={editingSettings.contactEmail} onChange={(event) => setEditingSettings({ ...editingSettings, contactEmail: event.target.value })} required /></label><label className="field"><span>Check-in time</span><input type="time" value={editingSettings.checkIn} onChange={(event) => setEditingSettings({ ...editingSettings, checkIn: event.target.value })} required /></label><label className="field"><span>Check-out time</span><input type="time" value={editingSettings.checkOut} onChange={(event) => setEditingSettings({ ...editingSettings, checkOut: event.target.value })} required /></label></div></section>
                    <section className="admin-panel admin-settings-panel admin-settings-panel--full"><div className="admin-panel__heading"><div><h2>Gallery photos</h2><p>Replace images and edit their captions.</p></div><button type="button" className="button button--outline button--small" onClick={() => setEditingSettings({ ...editingSettings, gallery: [...editingSettings.gallery, { id: `photo-${Date.now()}`, src: '/images/hotel3.jpg', title: 'New hotel photo' }] })}><Plus size={15} /> Add photo</button></div><div className="admin-gallery-grid">{editingSettings.gallery.map((photo, index) => <article className="admin-gallery-card" key={photo.id}><img src={photo.src} alt={photo.title} /><label className="image-upload-button">{actionId === `gallery-${index}` ? <LoaderCircle className="spin" size={15} /> : <Upload size={15} />} Replace<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void changeGalleryImage(index, event.target.files?.[0])} /></label><input aria-label="Photo caption" value={photo.title} onChange={(event) => setEditingSettings({ ...editingSettings, gallery: editingSettings.gallery.map((item, photoIndex) => photoIndex === index ? { ...item, title: event.target.value } : item) })} /><button type="button" className="admin-gallery-card__remove" onClick={() => setEditingSettings({ ...editingSettings, gallery: editingSettings.gallery.filter((_, photoIndex) => photoIndex !== index) })} aria-label="Remove photo"><Trash2 size={15} /></button></article>)}</div></section>
                    <div className="admin-settings-save"><button className="button button--dark" disabled={actionId === 'settings'}>{actionId === 'settings' ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save website changes</button></div>
                  </form>
                </motion.div>
              )}

              {tab === 'discounts' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Offers</span><h1>Discounts</h1><p>Create date-based offers. The best active offer is applied automatically at checkout.</p></div></div>
                  <form className="admin-panel discount-form" onSubmit={createDiscount}><div className="admin-panel__heading"><div><h2>New discount</h2><p>Offers apply to stays checking in within the selected dates.</p></div><Percent size={20} /></div><div className="form-grid"><label className="field field--full"><span>Offer name</span><input value={discountForm.name} onChange={(event) => setDiscountForm({ ...discountForm, name: event.target.value })} placeholder="December direct-booking offer" required /></label><label className="field"><span>Discount percent</span><input type="number" min={1} max={90} value={discountForm.percent} onChange={(event) => setDiscountForm({ ...discountForm, percent: Number(event.target.value) })} required /></label><label className="field"><span>Room</span><select value={discountForm.roomId} onChange={(event) => setDiscountForm({ ...discountForm, roomId: event.target.value })}><option value="all">All rooms</option>{data.rooms.map((room) => <option value={room.id} key={room.id}>{room.name}</option>)}</select></label><label className="field"><span>Start date</span><input type="date" value={discountForm.startDate} onChange={(event) => setDiscountForm({ ...discountForm, startDate: event.target.value })} required /></label><label className="field"><span>End date</span><input type="date" min={discountForm.startDate} value={discountForm.endDate} onChange={(event) => setDiscountForm({ ...discountForm, endDate: event.target.value })} required /></label><label className="toggle-field"><input type="checkbox" checked={discountForm.active} onChange={(event) => setDiscountForm({ ...discountForm, active: event.target.checked })} /><span /> Active immediately</label></div><button className="button button--dark" disabled={actionId === 'discount'}>{actionId === 'discount' ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />} Create offer</button></form>
                  <div className="admin-discount-list">{data.discounts.map((discount) => <article className="admin-discount-card" key={discount.id}><span className="admin-discount-card__percent">{discount.percent}%</span><div><h3>{discount.name}</h3><p>{prettyDate(discount.startDate)} — {prettyDate(discount.endDate)} · {discount.roomId === 'all' ? 'All rooms' : data.rooms.find((room) => room.id === discount.roomId)?.name || 'Selected room'}</p></div><span className={`status ${discount.active ? 'status--confirmed' : 'status--cancelled'}`}>{discount.active ? 'Active' : 'Paused'}</span><button className="button button--ghost button--small" onClick={() => void toggleDiscount(discount)} disabled={actionId === discount.id}>{discount.active ? 'Pause' : 'Activate'}</button><button className="admin-icon-danger" onClick={() => void deleteDiscount(discount)} disabled={actionId === discount.id} aria-label="Delete offer"><Trash2 size={16} /></button></article>)}{data.discounts.length === 0 && <div className="admin-empty">No discount offers yet.</div>}</div>
                </motion.div>
              )}

              {tab === 'guests' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Guest control</span><h1>Guests</h1><p>Block guests from making new reservations without deleting their booking history.</p></div></div>
                  <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Guest</th><th>Contact</th><th>Reservations</th><th>Status</th><th>Reason</th><th>Action</th></tr></thead><tbody>{data.guests.map((guest) => <tr key={guest.id}><td><strong>{guest.name}</strong><small>Joined {prettyDate(guest.createdAt.slice(0, 10))}</small></td><td><strong>{guest.email}</strong><small>{guest.phone}</small></td><td>{guest.reservationCount}</td><td><span className={`status ${guest.blocked ? 'status--cancelled' : 'status--confirmed'}`}>{guest.blocked ? 'Blocked' : 'Allowed'}</span></td><td><input className="admin-reason-input" value={guestReasons[guest.id] ?? guest.blockReason} onChange={(event) => setGuestReasons({ ...guestReasons, [guest.id]: event.target.value })} placeholder="Optional reason" /></td><td><button className={`button button--small ${guest.blocked ? 'button--dark' : 'button--danger'}`} onClick={() => void setGuestBlocked(guest, !guest.blocked)} disabled={actionId === guest.id}>{actionId === guest.id ? <LoaderCircle className="spin" size={14} /> : guest.blocked ? <Check size={14} /> : <Ban size={14} />}{guest.blocked ? 'Unblock' : 'Block'}</button></td></tr>)}</tbody></table>{data.guests.length === 0 && <div className="admin-empty">No guest accounts yet.</div>}</div>
                </motion.div>
              )}

              {tab === 'reviews' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Reputation</span><h1>Guest reviews</h1><p>Approve genuine website reviews before they appear publicly.</p></div><span className="admin-review-count"><Star size={16} /> {data.stats.pendingReviews} awaiting review</span></div>
                  <div className="admin-review-grid">{data.reviews.map((review) => (
                    <article className={`admin-review-card admin-review-card--${review.status}`} key={review.id}>
                      <div className="admin-review-card__top"><div className="admin-review-card__stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={16} fill={index < review.rating ? 'currentColor' : 'none'} />)}</div><span className={`status status--${review.status}`}>{review.status}</span></div>
                      <h2>{review.title}</h2><p>{review.comment}</p>
                      <div className="admin-review-card__guest"><strong>{review.name}</strong><span>{review.country || 'Country not provided'}</span><a href={`mailto:${review.email}`}><Mail size={13} /> {review.email}</a></div>
                      <div className="admin-review-card__footer"><small><Clock3 size={13} /> {new Date(review.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</small><div>{review.status !== 'approved' && <button className="button button--dark button--small" onClick={() => void moderateReview(review, 'approved')} disabled={actionId === review.id}>{actionId === review.id ? <LoaderCircle className="spin" size={14} /> : <CheckCircle2 size={14} />} Approve</button>}{review.status !== 'rejected' && <button className="button button--danger button--small" onClick={() => void moderateReview(review, 'rejected')} disabled={actionId === review.id}><XCircle size={14} /> Reject</button>}{review.status !== 'pending' && <button className="button button--ghost button--small" onClick={() => void moderateReview(review, 'pending')} disabled={actionId === review.id}>Move to pending</button>}</div></div>
                    </article>
                  ))}</div>
                  {data.reviews.length === 0 && <div className="admin-empty">No guest reviews have been submitted yet.</div>}
                </motion.div>
              )}

              {tab === 'notifications' && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="admin-page-heading"><div><span className="eyebrow">Guest communication</span><h1>Email alerts</h1><p>Reservation, cancellation and staff OTP alerts to the hotel inbox.</p></div></div>
                  <div className="notification-status-card"><span className={`notification-status-card__icon ${data.notificationStatus.mode === 'live' ? 'is-live' : ''}`}><BellRing size={26} /></span><div><h2>{data.notificationStatus.mode === 'live' ? 'Live email delivery is active' : 'Preview mode is active'}</h2><p>{data.notificationStatus.mode === 'live' ? 'Brevo email is configured. New reservations trigger real email alerts to the hotel inbox.' : 'Messages are saved in the alert history below. Add Brevo email credentials to the server environment to enable real delivery.'}</p><div>{data.notificationStatus.email ? <span><Mail size={14} /> {data.notificationStatus.email}</span> : data.notificationStatus.recipients.map((recipient) => <span key={recipient}><Phone size={14} /> {recipient}</span>)}</div></div></div>
                  <div className="admin-table-wrap"><table className="admin-table notification-table"><thead><tr><th>Sent at</th><th>Type</th><th>Reservation</th><th>Recipient</th><th>Status</th><th>Message</th></tr></thead><tbody>{data.notifications.map((notification) => <tr key={notification.id}><td>{new Date(notification.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>{notification.type.replace('-', ' ')}</td><td><strong>{notification.reservationCode || 'Staff access'}</strong></td><td>{notification.recipient}</td><td><span className={`notification-status notification-status--${notification.status}`}>{notification.status}</span></td><td><details><summary>View message</summary><p>{notification.body}</p>{notification.error && <small className="notification-error">{notification.error}</small>}</details></td></tr>)}</tbody></table>{data.notifications.length === 0 && <div className="admin-empty">No email alerts yet. Create a reservation to see the notification flow.</div>}</div>
                </motion.div>
              )}
            </>
          )}
        </div>
      </main>

      <AnimatePresence>
        {selectedReservation && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedReservation(null)}>
            <motion.div className="modal-card reservation-modal" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onClick={(event) => event.stopPropagation()}>
              <button className="modal-card__close" onClick={() => setSelectedReservation(null)} aria-label="Close"><X size={20} /></button>
              <div className="reservation-modal__head"><div><span className="eyebrow">Reservation details</span><h3>{selectedReservation.code}</h3></div><span className={`status status--${selectedReservation.status}`}>{selectedReservation.status}</span></div>
              <div className="reservation-modal__grid"><div><span><Users size={16} /> Guest</span><strong>{selectedReservation.guestName}</strong><a href={`mailto:${selectedReservation.guestEmail}`}><Mail size={14} /> {selectedReservation.guestEmail}</a><a href={`tel:${selectedReservation.guestPhone}`}><Phone size={14} /> {selectedReservation.guestPhone}</a></div><div><span><CalendarDays size={16} /> Check-in</span><strong>{prettyDate(selectedReservation.checkIn, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong><p>From {data?.settings.checkIn || '11:00'}</p></div><div><span><CalendarDays size={16} /> Check-out</span><strong>{prettyDate(selectedReservation.checkOut, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong><p>By {data?.settings.checkOut || '11:00'} · {selectedReservation.nights} nights</p></div><div><span><CircleDollarSign size={16} /> Payment</span><strong>{formatLKR(selectedReservation.total)}</strong><p>{formatLKR(selectedReservation.nightlyRate)} × {selectedReservation.nights} nights</p>{selectedReservation.discountPercent > 0 && <p>{selectedReservation.discountPercent}% discount applied</p>}<p>Pay at hotel</p></div><div><span><ShieldCheck size={16} /> Passport / ID</span><strong>{selectedReservation.passportNumber}</strong><p>{selectedReservation.country}</p></div><div><span><MapPin size={16} /> Room</span><strong>{selectedReservation.roomName}</strong><p>{selectedReservation.adults + selectedReservation.children} guests</p><p>Requested {new Date(selectedReservation.createdAt).toLocaleDateString('en-GB')}</p></div></div>
              {selectedReservation.notes && <div className="reservation-modal__notes"><strong>Guest notes</strong><p>{selectedReservation.notes}</p></div>}
              {selectedReservation.cancellationMessage && <div className="reservation-modal__notes"><strong>Message sent to guest</strong><p>{selectedReservation.cancellationMessage}</p></div>}
              <div className="reservation-modal__actions">{selectedReservation.status === 'pending' && <button className="button button--dark button--small" onClick={() => void updateStatus(selectedReservation, 'confirmed')} disabled={actionId === selectedReservation.id}><Check size={15} /> Confirm</button>}{selectedReservation.status === 'confirmed' && <button className="button button--dark button--small" onClick={() => void updateStatus(selectedReservation, 'completed')}><Check size={15} /> Complete stay</button>}{['pending', 'confirmed'].includes(selectedReservation.status) && <button className="button button--danger button--small" onClick={() => openCancel(selectedReservation)}><X size={15} /> Cancel & message</button>}<button className="button button--outline button--small" onClick={() => void resendNotification(selectedReservation)} disabled={actionId === selectedReservation.id}><Send size={15} /> Resend hotel email</button></div>
            </motion.div>
          </motion.div>
        )}
        {cancelTarget && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setCancelTarget(null)}>
            <motion.form className="modal-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onSubmit={submitCancellation} onClick={(event) => event.stopPropagation()}>
              <button type="button" className="modal-card__close" onClick={() => setCancelTarget(null)} aria-label="Close"><X size={20} /></button>
              <span className="eyebrow">Cancel reservation</span><h3>Cancel {cancelTarget.code}?</h3><p>The guest will receive your message by email. In preview mode it is safely logged instead of sent.</p>
              <label className="field"><span>Message to guest</span><textarea value={cancelForm.message} onChange={(event) => setCancelForm({ ...cancelForm, message: event.target.value })} rows={5} minLength={5} maxLength={500} required /></label>
              <label className="toggle-field"><input type="checkbox" checked={cancelForm.blockGuest} onChange={(event) => setCancelForm({ ...cancelForm, blockGuest: event.target.checked })} /><span /> Block this guest from future bookings</label>
              {cancelForm.blockGuest && <label className="field"><span>Block reason</span><input value={cancelForm.blockReason} onChange={(event) => setCancelForm({ ...cancelForm, blockReason: event.target.value })} placeholder="Reason visible to staff only" /></label>}
              {error && <div className="form-error">{error}</div>}
              <div className="modal-card__actions"><button type="button" className="button button--ghost" onClick={() => setCancelTarget(null)}>Keep reservation</button><button className="button button--danger" disabled={actionId === cancelTarget.id}>{actionId === cancelTarget.id ? <LoaderCircle className="spin" size={16} /> : <MessageSquareText size={16} />} Cancel & send message</button></div>
            </motion.form>
          </motion.div>
        )}
        {blockModal && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setBlockModal(false)}>
            <motion.form className="modal-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onSubmit={createBlock} onClick={(event) => event.stopPropagation()}>
              <button type="button" className="modal-card__close" onClick={() => setBlockModal(false)} aria-label="Close"><X size={20} /></button>
              <span className="eyebrow">Inventory control</span><h3>Block dates</h3><p>Blocked dates cannot be reserved online. Active reservations are protected.</p>
              <div className="form-grid"><label className="field field--full"><span>Room</span><select value={calendarRoom === 'all' ? blockForm.roomId : calendarRoom} onChange={(event) => setBlockForm({ ...blockForm, roomId: event.target.value })}>{data?.rooms.map((room) => <option value={room.id} key={room.id}>{room.name}</option>)}</select></label><label className="field"><span>From</span><input type="date" value={blockForm.startDate} onChange={(event) => setBlockForm({ ...blockForm, startDate: event.target.value })} required /></label><label className="field"><span>Until (exclusive)</span><input type="date" min={blockForm.startDate ? format(addDays(new Date(`${blockForm.startDate}T12:00:00`), 1), 'yyyy-MM-dd') : undefined} value={blockForm.endDate} onChange={(event) => setBlockForm({ ...blockForm, endDate: event.target.value })} required /></label><label className="field field--full"><span>Reason</span><input value={blockForm.reason} onChange={(event) => setBlockForm({ ...blockForm, reason: event.target.value })} placeholder="Maintenance, private use…" required /></label></div>
              {error && <div className="form-error">{error}</div>}
              <div className="modal-card__actions"><button type="button" className="button button--ghost" onClick={() => setBlockModal(false)}>Cancel</button><button className="button button--dark" disabled={actionId === 'block'}>{actionId === 'block' ? <LoaderCircle className="spin" size={16} /> : <Plus size={16} />} Block dates</button></div>
            </motion.form>
          </motion.div>
        )}
        {showInstallHelp && (
          <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowInstallHelp(false)}>
            <motion.div className="modal-card install-modal" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} onClick={(event) => event.stopPropagation()}>
              <button className="modal-card__close" onClick={() => setShowInstallHelp(false)} aria-label="Close"><X size={20} /></button>
              <span className="install-modal__icon"><Smartphone size={28} /></span>
              <span className="eyebrow">Hotel Corona Staff</span>
              <h3>Install the staff app</h3>
              <p>Keep reservations, guest messages and live availability one tap away. The app opens directly to secure staff sign-in.</p>
              {isIOS ? (
                <ol className="install-steps">
                  <li><span>1</span><div><strong>Open in Safari</strong><small>Use Safari on iPhone or iPad, not an in-app browser.</small></div></li>
                  <li><span>2</span><div><strong>Tap Share</strong><small>Tap the square with the upward arrow in Safari’s toolbar.</small></div></li>
                  <li><span>3</span><div><strong>Add to Home Screen</strong><small>Scroll down, choose “Add to Home Screen”, then tap “Add”.</small></div></li>
                </ol>
              ) : isDesktop ? (
                <ol className="install-steps">
                  <li><span>1</span><div><strong>Open Chrome or Edge</strong><small>Use the staff website on Windows or macOS.</small></div></li>
                  <li><span>2</span><div><strong>Find the install icon</strong><small>Click the install symbol in the address bar, or open the browser menu.</small></div></li>
                  <li><span>3</span><div><strong>Install Hotel Corona Staff</strong><small>Choose “Install” to open the app in its own desktop window.</small></div></li>
                </ol>
              ) : (
                <ol className="install-steps">
                  <li><span>1</span><div><strong>Open the staff website</strong><small>Use Chrome on Android 13 or newer.</small></div></li>
                  <li><span>2</span><div><strong>Open the browser menu</strong><small>Tap the three-dot menu in the top-right corner.</small></div></li>
                  <li><span>3</span><div><strong>Install app</strong><small>Choose “Install app” or “Add to Home screen”.</small></div></li>
                </ol>
              )}
              <div className="install-note"><ShieldCheck size={17} /><span>Installation requires HTTPS or localhost. Reservation and OTP data are never stored in the offline cache.</span></div>
              <button className="button button--dark button--full" onClick={() => setShowInstallHelp(false)}>Got it</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
