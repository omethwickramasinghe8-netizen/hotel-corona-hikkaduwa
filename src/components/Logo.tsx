import { Link } from 'react-router-dom'

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className={`logo ${light ? 'logo--light' : ''}`} aria-label="Hotel Corona Hikkaduwa home">
      <img src="/icons/icon.svg" alt="" className="logo__mark" />
      {!compact && (
        <span className="logo__type">
          <span className="logo__name">CORONA</span>
          <span className="logo__place">HIKKADUWA · SRI LANKA</span>
        </span>
      )}
    </Link>
  )
}
