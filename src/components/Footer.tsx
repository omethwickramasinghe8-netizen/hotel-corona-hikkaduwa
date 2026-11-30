import { ArrowUpRight, Instagram, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { hotel } from '../lib/hotel'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo light />
          <p>Comfortable rooms, warm Sri Lankan hospitality and the Indian Ocean just a short walk away.</p>
          <a className="footer__social" href={hotel.tripadvisorUrl} target="_blank" rel="noreferrer">
            <Instagram size={17} /> Find us on Tripadvisor <ArrowUpRight size={15} />
          </a>
        </div>
        <div>
          <h3>Explore</h3>
          <Link to="/#rooms">Rooms & suites</Link>
          <Link to="/#experience">The experience</Link>
          <Link to="/#gallery">Photo gallery</Link>
          <Link to="/#reviews">Guest reviews</Link>
          <Link to="/#explore">Nearby attractions</Link>
        </div>
        <div>
          <h3>Plan your stay</h3>
          <Link to="/book">Check availability</Link>
          <Link to="/account">My reservations</Link>
          <Link to="/#faq">Frequently asked questions</Link>
          <a href={hotel.bookingUrl} target="_blank" rel="noreferrer">Booking.com</a>
          <a href={hotel.tripadvisorUrl} target="_blank" rel="noreferrer">Tripadvisor</a>
        </div>
        <div>
          <h3>Contact</h3>
          <a href={`tel:${hotel.phonePrimaryRaw}`}><Phone size={15} /> {hotel.phonePrimary}</a>
          <a href={`tel:${hotel.phoneSecondaryRaw}`}><Phone size={15} /> {hotel.phoneSecondary}</a>
          <a href={hotel.mapsUrl} target="_blank" rel="noreferrer"><MapPin size={15} /> Narigama, Hikkaduwa</a>
          <span className="footer__hours">Front desk · 24 hours</span>
        </div>
      </div>
      <div className="container footer__bottom">
        <span>© {new Date().getFullYear()} Hotel Corona Hikkaduwa. All rights reserved.</span>
        <span>Made for slow days & sea breezes.</span>
      </div>
    </footer>
  )
}
