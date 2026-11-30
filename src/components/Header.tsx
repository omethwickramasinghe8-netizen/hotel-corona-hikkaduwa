import { AnimatePresence, motion } from 'framer-motion'
import { Menu, UserRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Logo } from './Logo'

const navigation = [
  { label: 'Stay', to: '/#rooms' },
  { label: 'Experience', to: '/#experience' },
  { label: 'Gallery', to: '/#gallery' },
  { label: 'Reviews', to: '/#reviews' },
  { label: 'Explore', to: '/#explore' },
  { label: 'Contact', to: '/#contact' },
]

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const { user } = useAuth()
  const isHome = location.pathname === '/'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname, location.hash])

  const solid = scrolled || !isHome || menuOpen

  return (
    <header className={`site-header ${solid ? 'site-header--solid' : ''}`}>
      <div className="site-header__inner container">
        <Logo light={!solid} />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <Link key={item.label} to={item.to}>{item.label}</Link>
          ))}
        </nav>
        <div className="site-header__actions">
          <Link to={user ? '/account' : '/login'} className="account-link" aria-label={user ? 'My account' : 'Sign in'}>
            <UserRound size={18} />
            <span>{user ? 'My stay' : 'Sign in'}</span>
          </Link>
          <Link to="/book" className="button button--gold button--small">Book direct</Link>
          <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label="Toggle menu">
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            className="mobile-nav"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            aria-label="Mobile navigation"
          >
            {navigation.map((item) => <Link key={item.label} to={item.to}>{item.label}</Link>)}
            <Link to={user ? '/account' : '/login'}>{user ? 'My reservations' : 'Guest sign in'}</Link>
            <Link to="/book" className="button button--gold">Check availability</Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
