import type { ReactNode } from 'react'

export function SectionHeading({ eyebrow, title, text, align = 'left', light = false }: {
  eyebrow: string
  title: ReactNode
  text?: string
  align?: 'left' | 'center'
  light?: boolean
}) {
  return (
    <div className={`section-heading section-heading--${align} ${light ? 'section-heading--light' : ''}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  )
}
