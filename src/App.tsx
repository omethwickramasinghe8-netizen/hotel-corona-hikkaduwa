import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { AdminAuthProvider } from './context/AdminAuthContext'
import { Header } from './components/Header'
import { Footer } from './components/Footer'
import { FloatingContact } from './components/FloatingContact'
import { HomePage } from './pages/HomePage'

const BookingPage = lazy(() => import('./pages/BookingPage').then((module) => ({ default: module.BookingPage })))
const LoginPage = lazy(() => import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((module) => ({ default: module.RegisterPage })))
const AccountPage = lazy(() => import('./pages/AccountPage').then((module) => ({ default: module.AccountPage })))
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage').then((module) => ({ default: module.AdminLoginPage })))
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })))

function RouteEffects() {
  const location = useLocation()

  useEffect(() => {
    if (location.hash) {
      window.setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' }), 80)
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    const titles: Record<string, string> = {
      '/': 'Hotel Corona Hikkaduwa | Comfortable Stay Near Narigama Beach',
      '/book': 'Book Your Stay | Hotel Corona Hikkaduwa',
      '/login': 'Guest Sign In | Hotel Corona Hikkaduwa',
      '/register': 'Create Guest Account | Hotel Corona Hikkaduwa',
      '/account': 'My Reservations | Hotel Corona Hikkaduwa',
      '/admin/login': 'Secure Staff Sign In | Hotel Corona Hikkaduwa',
      '/admin': 'Control Center | Hotel Corona Hikkaduwa',
    }
    document.title = titles[location.pathname] || 'Hotel Corona Hikkaduwa'
    const isStaffRoute = location.pathname.startsWith('/admin')
    const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')
    const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (manifest) manifest.href = isStaffRoute ? '/manifest.staff.webmanifest' : '/manifest.webmanifest'
    if (appleIcon) appleIcon.href = isStaffRoute ? '/icons/staff-apple-touch-icon.png' : '/icons/apple-touch-icon.png'
    if (appleTitle) appleTitle.content = isStaffRoute ? 'Corona Staff' : 'Hotel Corona'
    if (themeColor) themeColor.content = isStaffRoute ? '#082e2f' : '#0b3b3c'
  }, [location.pathname, location.hash])

  return null
}

function SiteRoutes() {
  const location = useLocation()
  const isAdmin = location.pathname.startsWith('/admin')
  const isAuth = ['/login', '/register'].includes(location.pathname)
  const isBooking = location.pathname === '/book'
  const isAccount = location.pathname === '/account'
  const showChrome = !isAdmin && !isAuth

  return (
    <>
      <RouteEffects />
      {showChrome && <Header />}
      <Suspense fallback={<main className="page-loading">Loading Hotel Corona…</main>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/book" element={<BookingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<main className="not-found"><span className="eyebrow">404</span><h1>This page took a wrong turn.</h1><p>Let’s get you back to the coast.</p><a href="/" className="button button--dark">Back to Hotel Corona</a></main>} />
        </Routes>
      </Suspense>
      {showChrome && <Footer />}
      {showChrome && !isBooking && !isAccount && <FloatingContact />}
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AdminAuthProvider>
          <SiteRoutes />
        </AdminAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
