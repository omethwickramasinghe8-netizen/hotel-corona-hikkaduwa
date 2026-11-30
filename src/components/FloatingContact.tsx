import { MessageCircle, Phone } from 'lucide-react'
import { hotel } from '../lib/hotel'

export function FloatingContact() {
  return (
    <div className="floating-contact">
      <a className="floating-contact__whatsapp" href={`https://wa.me/${hotel.phonePrimaryRaw.replace('+', '')}`} target="_blank" rel="noreferrer" aria-label="Chat with Hotel Corona on WhatsApp"><MessageCircle size={21} /><span>Chat with us</span></a>
      <a className="floating-contact__call" href={`tel:${hotel.phonePrimaryRaw}`} aria-label="Call Hotel Corona"><Phone size={20} /></a>
    </div>
  )
}
