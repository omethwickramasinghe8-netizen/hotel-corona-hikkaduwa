import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { hotel } from '../lib/hotel'
import type { GalleryPhoto } from '../lib/types'
import { Reveal } from './Reveal'
import { SectionHeading } from './SectionHeading'

const layoutClasses = ['gallery__item--wide', '', '', 'gallery__item--tall', '']

export function Gallery({ photos }: { photos: GalleryPhoto[] }) {
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    if (active === null) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActive(null)
      if (event.key === 'ArrowRight') setActive((current) => current === null ? null : (current + 1) % photos.length)
      if (event.key === 'ArrowLeft') setActive((current) => current === null ? null : (current - 1 + photos.length) % photos.length)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [active])

  return (
    <section className="section gallery-section" id="gallery">
      <div className="container">
        <Reveal>
          <div className="gallery-section__heading">
            <SectionHeading eyebrow="A closer look" title={<>Little moments,<br /><em>lasting memories.</em></>} />
            <a className="text-link" href={hotel.bookingUrl} target="_blank" rel="noreferrer">More photos on Booking.com <ArrowUpRight size={17} /></a>
          </div>
        </Reveal>
        <div className="gallery">
          {photos.map((photo, index) => (
            <Reveal key={photo.id} className={`gallery__item ${layoutClasses[index % layoutClasses.length]}`} delay={(index % 3) * 0.06}>
              <button onClick={() => setActive(index)} aria-label={`View ${photo.title}`}>
                <img src={photo.src} alt={photo.title} loading="lazy" />
                <span>{photo.title}</span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
      <AnimatePresence>
        {active !== null && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setActive(null)}>
            <button className="lightbox__close" onClick={() => setActive(null)} aria-label="Close gallery"><X /></button>
            <button className="lightbox__nav lightbox__nav--prev" onClick={(event) => { event.stopPropagation(); setActive((active - 1 + photos.length) % photos.length) }} aria-label="Previous photo"><ChevronLeft /></button>
            <motion.figure key={active} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} onClick={(event) => event.stopPropagation()}>
              <img src={photos[active].src} alt={photos[active].title} />
              <figcaption>{photos[active].title}<span>{active + 1} / {photos.length}</span></figcaption>
            </motion.figure>
            <button className="lightbox__nav lightbox__nav--next" onClick={(event) => { event.stopPropagation(); setActive((active + 1) % photos.length) }} aria-label="Next photo"><ChevronRight /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
