import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Heart,
  Map,
  MapPin,
  Mail,
  Minus,
  Phone,
  Plane,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  TrainFront,
  Utensils,
  Waves,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AmenityIcon } from '../components/AmenityIcon'
import { BookingBar } from '../components/BookingBar'
import { Gallery } from '../components/Gallery'
import { Reveal } from '../components/Reveal'
import { ReviewForm } from '../components/ReviewForm'
import { SectionHeading } from '../components/SectionHeading'
import { api } from '../lib/api'
import { amenities, attractions, defaultSiteSettings, faqs, formatLKR, hotel, reviews, rooms as defaultRooms } from '../lib/hotel'
import { todayISO } from '../lib/dates'
import type { Discount, Review, Room, SiteSettings } from '../lib/types'

export function HomePage() {
  const [reviewIndex, setReviewIndex] = useState(0)
  const [submittedReviews, setSubmittedReviews] = useState<Review[]>([])
  const [rooms, setRooms] = useState<Room[]>(defaultRooms)
  const [settings, setSettings] = useState<SiteSettings>(defaultSiteSettings)
  const [discounts, setDiscounts] = useState<Discount[]>([])
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    let active = true
    api<{ reviews: Review[] }>('/api/reviews')
      .then((result) => { if (active) setSubmittedReviews(result.reviews) })
      .catch(() => undefined)
    api<{ rooms: Room[] }>('/api/rooms')
      .then((result) => { if (active && result.rooms.length) setRooms(result.rooms) })
      .catch(() => undefined)
    api<{ settings: SiteSettings; discounts: Discount[] }>('/api/settings')
      .then((result) => { if (active) { setSettings(result.settings); setDiscounts(result.discounts) } })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  const displayReviews = [
    ...submittedReviews.map((review) => ({ quote: review.comment, name: review.name, country: review.country || 'Website guest', score: (review.rating * 2).toFixed(1), website: true })),
    ...reviews.map((review) => ({ ...review, website: false })),
  ]
  const activeReview = displayReviews[reviewIndex] || displayReviews[0]
  const activeOffers = discounts.filter((discount) => discount.active && discount.startDate <= todayISO() && discount.endDate >= todayISO())

  useEffect(() => {
    if (reviewIndex >= displayReviews.length) setReviewIndex(0)
  }, [displayReviews.length, reviewIndex])

  return (
    <>
      <section className="hero" id="home">
        {settings.announcement && <div className="site-announcement"><Sparkles size={14} /> {settings.announcement}</div>}
        <motion.img
          className="hero__image"
          src={settings.heroImage}
          alt="Hotel Corona Hikkaduwa garden and terrace"
          initial={reduceMotion ? false : { scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
        />
        <div className="hero__overlay" />
        <div className="container hero__content">
          <motion.div initial={reduceMotion ? false : { opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15 }}>
            <span className="hero__eyebrow"><MapPin size={14} /> HIKKADUWA · SRI LANKA</span>
            <h1>{settings.heroTitle}<br /><em>{settings.heroAccent}</em></h1>
            <p>{settings.heroDescription}</p>
            <div className="hero__actions">
              <Link to="/book" className="button button--gold">Find your room <ArrowRight size={18} /></Link>
              <a href="#experience" className="button button--glass">Discover Hotel Corona</a>
            </div>
          </motion.div>
          <motion.div className="hero__rating" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6, duration: 0.7 }}>
            <div className="hero__rating-score">{hotel.rating}</div>
            <div><strong>Exceptional</strong><span>Guest review score</span></div>
            <div className="hero__rating-stars">★★★★★</div>
          </motion.div>
        </div>
        <div className="container hero__booking">
          <BookingBar />
          <div className="hero__booking-note"><ShieldCheck size={15} /> Book direct · No prepayment · Hotel confirmation</div>
        </div>
        <a className="hero__scroll" href="#welcome" aria-label="Scroll to discover"><ArrowDown size={18} /></a>
      </section>

      <section className="section welcome-section" id="welcome">
        <div className="container welcome-grid">
          <Reveal className="welcome-visual">
            <div className="welcome-visual__main"><img src="/images/hotel1.jpg" alt="Comfortable king room at Hotel Corona" loading="lazy" /></div>
            <div className="welcome-visual__small"><img src="/images/hotel5.jpg" alt="Spacious apartment interior" loading="lazy" /></div>
            <div className="welcome-visual__badge"><Waves size={25} /><strong>{hotel.beachDistance}</strong><span>to Narigama Beach</span></div>
          </Reveal>
          <Reveal className="welcome-copy" delay={0.1}>
            <SectionHeading eyebrow="Welcome to Hotel Corona" title={<>Comfort, without<br />the <em>complication.</em></>} />
            <p>{settings.welcomeText}</p>
            <p>Every room is air-conditioned with a private bathroom, and the apartment adds a living area and kitchenette. Come for the location. Stay for the friendly team and the quiet garden.</p>
            <div className="welcome-highlights">
              <span><Check size={16} /> 24-hour front desk</span>
              <span><Check size={16} /> Free Wi-Fi</span>
              <span><Check size={16} /> Garden & terrace</span>
              <span><Check size={16} /> Daily housekeeping</span>
            </div>
            <Link to="/#rooms" className="text-link">Explore our rooms <ArrowRight size={17} /></Link>
          </Reveal>
        </div>
        <div className="container stats-strip">
          {[
            { value: hotel.beachDistance, label: 'Narigama Beach' },
            { value: '24/7', label: 'Front desk' },
            { value: '36–38 m²', label: 'Room sizes' },
            { value: '9.8', label: 'Guest score' },
          ].map((stat, index) => (
            <Reveal key={stat.label} delay={index * 0.05} className="stat"><strong>{stat.value}</strong><span>{stat.label}</span></Reveal>
          ))}
        </div>
      </section>

      <section className="section rooms-section" id="rooms">
        <div className="container">
          <Reveal>
            <div className="section-heading-row">
              <SectionHeading eyebrow="Your room, your rhythm" title={<>Space to settle in<br />and <em>slow down.</em></>} text="Two thoughtfully equipped room types, each with air conditioning, a private bathroom and all the little things that make a stay feel easy." />
              <div className="section-heading-row__note"><Sparkles size={18} /><span>Book direct for a personal, flexible reservation request.</span></div>
            </div>
          </Reveal>
          <div className="room-grid">
            {rooms.filter((room) => room.active).map((room, index) => (
              <Reveal key={room.id} delay={index * 0.1}>
                <article className="room-card">
                  <Link to={`/book?room=${room.id}`} className="room-card__image">
                    <img src={room.image} alt={room.name} loading="lazy" />
                    <span className="room-card__tag">{room.tagline}</span>
                    <span className="room-card__size">{room.size} m²</span>
                  </Link>
                  <div className="room-card__body">
                    <div className="room-card__title"><h3>{room.name}</h3><span><Star size={14} fill="currentColor" /> 9.8</span></div>
                    <p>{room.description}</p>
                    <div className="room-card__meta"><span>{room.bed}</span><i /> <span>Up to {room.maxGuests} guests</span><i /> <span>Garden view</span></div>
                    <ul className="room-card__features">
                      {room.features.slice(0, 4).map((feature) => <li key={feature}><Check size={14} /> {feature}</li>)}
                    </ul>
                    <div className="room-card__footer">
                      <div><small>Indicative rate from</small><strong>{formatLKR(room.rate)} <span>/ night</span></strong></div>
                      <Link to={`/book?room=${room.id}`} className="button button--dark">Check dates <ArrowRight size={16} /></Link>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
          {activeOffers.length > 0 && (
            <Reveal className="offer-strip">
              {activeOffers.map((offer) => (
                <div key={offer.id}><span>{offer.percent}% OFF</span><div><strong>{offer.name}</strong><small>{new Date(`${offer.startDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — {new Date(`${offer.endDate}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {offer.roomId === 'all' ? 'All rooms' : rooms.find((room) => room.id === offer.roomId)?.name || 'Selected room'}</small></div><Link to="/book">Book offer <ArrowRight size={15} /></Link></div>
              ))}
            </Reveal>
          )}
          <Reveal className="price-watch">
            <div><span className="eyebrow">Online price watch</span><strong>From {formatLKR(hotel.priceReference.amount)} <small>/ night</small></strong><p>{hotel.priceReference.note}</p></div>
            <div className="price-watch__action"><a className="button button--outline button--small" href={hotel.priceReference.checkUrl} target="_blank" rel="noreferrer">Check latest Booking.com price <ArrowUpRight size={16} /></a><small>Reference checked {new Date(`${hotel.priceReference.checkedAt}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · Live prices vary by date</small></div>
          </Reveal>
          <p className="rate-note">*Indicative direct rates. Your final rate and reservation are confirmed personally by the hotel. No payment is taken online.</p>
        </div>
      </section>

      <section className="amenities-section" aria-label="Hotel amenities">
        <div className="amenity-marquee">
          {[0, 1].map((copy) => (
            <div className="amenity-marquee__track" key={copy} aria-hidden={copy === 1}>
              {amenities.map((amenity) => <span key={`${copy}-${amenity.title}`}><AmenityIcon name={amenity.icon} size={18} /> {amenity.title}</span>)}
            </div>
          ))}
        </div>
      </section>

      <section className="section experience-section" id="experience">
        <div className="container experience-grid">
          <Reveal className="experience-copy">
            <SectionHeading eyebrow="The Corona feeling" title={<>Simple pleasures.<br /><em>Thoughtful stays.</em></>} />
            <p>No grand gestures needed—just a clean, comfortable room, a garden to enjoy your morning coffee and a team that knows Hikkaduwa.</p>
            <div className="amenity-list">
              {amenities.slice(0, 6).map((amenity) => (
                <div className="amenity-item" key={amenity.title}>
                  <span className="amenity-item__icon"><AmenityIcon name={amenity.icon} size={21} /></span>
                  <div><h3>{amenity.title}</h3><p>{amenity.text}</p></div>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal className="experience-visual" delay={0.1}>
            <img src="/images/hotel2.jpg" alt="Guests enjoying the garden at Hotel Corona" loading="lazy" />
            <div className="experience-visual__quote"><Heart size={22} /><p>“The kind of place that feels like a local secret—warm, welcoming and wonderfully close to everything.”</p></div>
          </Reveal>
        </div>
      </section>

      <Gallery photos={settings.gallery} />

      <section className="section reviews-section" id="reviews">
        <div className="container reviews-grid">
          <Reveal className="reviews-intro">
            <span className="eyebrow eyebrow--light">Guest stories</span>
            <h2>Kind words.<br /><em>Real stays.</em></h2>
            <div className="reviews-score"><strong>{hotel.rating}</strong><div><span>Exceptional</span><small>Based on published guest reviews</small></div></div>
            <div className="reviews-platforms">
              <a href={hotel.bookingUrl} target="_blank" rel="noreferrer">Booking.com <ArrowUpRight size={15} /></a>
              <a href={hotel.tripadvisorUrl} target="_blank" rel="noreferrer">Tripadvisor <ArrowUpRight size={15} /></a>
            </div>
          </Reveal>
          <Reveal className="reviews-carousel" delay={0.1}>
            <div className="reviews-stars">★★★★★</div>
            <AnimatePresence mode="wait">
              <motion.blockquote key={reviewIndex} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35 }}>
                “{activeReview.quote}”
                <footer><span className="review-avatar">{activeReview.name.charAt(0)}</span><div><strong>{activeReview.name}</strong><small>{activeReview.country} · {activeReview.website ? 'Website guest' : 'Published guest review'}</small></div><span className="review-score">{activeReview.score}</span></footer>
              </motion.blockquote>
            </AnimatePresence>
            <div className="reviews-controls">
              <button className="icon-button" onClick={() => setReviewIndex((reviewIndex - 1 + displayReviews.length) % displayReviews.length)} aria-label="Previous review"><ChevronLeft size={19} /></button>
              <span>{String(reviewIndex + 1).padStart(2, '0')} / {String(displayReviews.length).padStart(2, '0')}</span>
              <button className="icon-button" onClick={() => setReviewIndex((reviewIndex + 1) % displayReviews.length)} aria-label="Next review"><ChevronRight size={19} /></button>
            </div>
          </Reveal>
        </div>
        <ReviewForm onSubmitted={() => undefined} />
      </section>

      <section className="section explore-section" id="explore">
        <div className="container">
          <Reveal>
            <div className="section-heading-row">
              <SectionHeading eyebrow="Step outside" title={<>The south coast,<br /><em>on your doorstep.</em></>} text="Beaches, reef, village cafés and the historic streets of Galle—all within easy reach." />
              <div className="explore-transport"><span><TrainFront size={18} /> 850 m to Thiranagama station</span><span><Plane size={18} /> Koggala Airport ~30 km</span></div>
            </div>
          </Reveal>
          <div className="attraction-list">
            {attractions.map((attraction, index) => (
              <Reveal key={attraction.name} delay={(index % 4) * 0.04}>
                <article className="attraction-card">
                  <div className="attraction-card__top"><span>{attraction.type}</span><strong>{attraction.distance}</strong></div>
                  <h3>{attraction.name}</h3>
                  <p>{attraction.description}</p>
                  <a href={hotel.mapsUrl} target="_blank" rel="noreferrer" aria-label={`Find ${attraction.name} on the map`}><ArrowUpRight size={17} /></a>
                </article>
              </Reveal>
            ))}
          </div>
          <Reveal className="nearby-food">
            <Utensils size={19} /><strong>Hungry?</strong><span>Sams Bar, Kukus Nest and Hello Burger are each approximately 100 metres away.</span>
          </Reveal>
        </div>
      </section>

      <section className="section location-section" id="location">
        <div className="container location-grid">
          <Reveal className="location-copy">
            <SectionHeading eyebrow="Find your way here" title={<>Close to the coast.<br /><em>Easy to reach.</em></>} />
            <p>Hotel Corona is located on Narigama Pathana Wewalgoda Road in Narigama, Hikkaduwa—close to beaches, restaurants, public transport and local attractions.</p>
            <div className="location-details">
              <div><MapPin size={20} /><span><strong>Hotel Corona Hikkaduwa</strong>Narigama Pathana Wewalgoda Road<br />Hikkaduwa 80240, Sri Lanka</span></div>
              <div><TrainFront size={20} /><span><strong>Arriving by train</strong>Hikkaduwa Railway Station is approximately 2.2 km away.</span></div>
              <div><Plane size={20} /><span><strong>Arriving by air</strong>Koggala Airport is approximately 30 km away. Ask us about shuttle options.</span></div>
            </div>
            <a className="button button--dark" href={hotel.mapsUrl} target="_blank" rel="noreferrer"><Map size={18} /> Open in Google Maps</a>
          </Reveal>
          <Reveal className="location-map" delay={0.1}>
            <iframe title="Hotel Corona Hikkaduwa location" src="https://www.google.com/maps?q=Hotel+Corona+Hikkaduwa&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <div className="location-map__card"><span className="location-map__pin"><MapPin size={22} /></span><div><strong>Hotel Corona</strong><small>Narigama · Hikkaduwa</small></div><a href={hotel.mapsUrl} target="_blank" rel="noreferrer" aria-label="Get directions"><ArrowUpRight size={20} /></a></div>
          </Reveal>
        </div>
      </section>

      <section className="section stay-guide" aria-label="Hikkaduwa accommodation guide">
        <div className="container">
          <Reveal className="stay-guide__intro">
            <SectionHeading eyebrow="Hikkaduwa stay guide" title={<>Hotels in Hikkaduwa,<br /><em>made simple.</em></>} text="Choosing accommodation in Sri Lanka’s south coast is easier when you know the neighbourhood. Hotel Corona offers a relaxed Hikkaduwa base near beaches, transport and the places travellers come to see." />
            <p>Narigama is ideal for travellers who want beach access without staying in the busiest part of Hikkaduwa. You are approximately 70 metres from Narigama Beach, around 1 kilometre from Hikkaduwa Beach and well placed for day trips along Sri Lanka’s southern coast.</p>
          </Reveal>
          <div className="stay-guide__grid">
            <Reveal className="stay-guide-card">
              <span><Waves size={23} /></span>
              <small>01 · The location</small>
              <h3>A quieter Hikkaduwa base</h3>
              <p>Walk to Narigama Beach for sunsets and swimming, or head into Hikkaduwa town for restaurants, cafés and the lively beachfront. The hotel’s garden gives you a calm place to return to.</p>
              <Link to="/#explore">Explore nearby attractions <ArrowRight size={15} /></Link>
            </Reveal>
            <Reveal className="stay-guide-card" delay={0.08}>
              <span><MapPin size={23} /></span>
              <small>02 · Getting around</small>
              <h3>Easy south-coast connections</h3>
              <p>Hikkaduwa Railway Station is approximately 2.2 km away, Koggala Airport is around 30 km away and Galle Fort is about 17 km from the hotel. Ask the team about transfer options.</p>
              <a href={hotel.mapsUrl} target="_blank" rel="noreferrer">See the location <ArrowUpRight size={15} /></a>
            </Reveal>
            <Reveal className="stay-guide-card" delay={0.16}>
              <span><ShieldCheck size={23} /></span>
              <small>03 · Direct booking</small>
              <h3>Personal confirmation</h3>
              <p>Check live room availability, send your dates and guest details, and let the hotel confirm your stay personally. No payment is taken online, making direct booking simple and transparent.</p>
              <Link to="/book">Check availability <ArrowRight size={15} /></Link>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section faq-section" id="faq">
        <div className="container faq-grid">
          <Reveal>
            <SectionHeading eyebrow="Good to know" title={<>Questions before<br />you <em>arrive?</em></>} text="Everything you need for an easy stay. Still wondering about something? Call our team—we’re happy to help." />
            <a href={`tel:${hotel.phonePrimaryRaw}`} className="faq-call"><span><Phone size={20} /></span><div><small>Talk to the hotel</small><strong>{hotel.phonePrimary}</strong></div></a>
          </Reveal>
          <Reveal className="faq-list" delay={0.1}>
            {faqs.map((faq, index) => (
              <div className={`faq-item ${openFaq === index ? 'is-open' : ''}`} key={faq.question}>
                <button onClick={() => setOpenFaq(openFaq === index ? null : index)} aria-expanded={openFaq === index}>
                  <span>{faq.question}</span>{openFaq === index ? <Minus size={18} /> : <Plus size={18} />}
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === index && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }}><p>{faq.answer}</p></motion.div>}
                </AnimatePresence>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="contact-section" id="contact">
        <div className="container contact-card">
          <Reveal>
            <span className="eyebrow eyebrow--light">Your Hikkaduwa chapter</span>
            <h2>Ready for a little<br /><em>sea, sun and slow?</em></h2>
            <p>Check live availability and send your reservation request in a few simple steps.</p>
            <div className="contact-card__actions"><Link to="/book" className="button button--gold">Check availability <ArrowRight size={18} /></Link><a href={`tel:${hotel.phonePrimaryRaw}`} className="button button--outline-light"><Phone size={17} /> Call the hotel</a></div>
          </Reveal>
          <Reveal className="contact-card__details" delay={0.1}>
            <a href={`tel:${hotel.phonePrimaryRaw}`}><Phone size={19} /><span><small>Reservations</small><strong>{hotel.phonePrimary}</strong></span></a>
            <a href={`tel:${hotel.phoneSecondaryRaw}`}><Phone size={19} /><span><small>Hotel</small><strong>{hotel.phoneSecondary}</strong></span></a>
            <a href={`mailto:${settings.contactEmail}`}><Mail size={19} /><span><small>Email</small><strong>{settings.contactEmail}</strong></span></a>
            <div><Clock3 size={19} /><span><small>Check-in / Check-out</small><strong>{settings.checkIn} / {settings.checkOut}</strong></span></div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
