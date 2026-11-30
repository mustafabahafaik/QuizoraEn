import type { HTMLAttributes, ReactNode } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  /** Üstte lacivert bant içeriği (ör. "Canlı sıralama"). */
  bant?: ReactNode
  /** Bandın sağ köşesindeki ikincil yazı. */
  bantSag?: ReactNode
}

/** Beyaz kart: 18px köşe, hafif lacivert tonlu gölge, isteğe bağlı lacivert üst bant. */
export default function Card({ bant, bantSag, className = '', children, ...rest }: Props) {
  return (
    <div className={`kart ${className}`} {...rest}>
      {bant !== undefined && (
        <div className="kart-bant">
          <span className="kb-baslik"><span>{bant}</span></span>
          {bantSag !== undefined && <span className="sag">{bantSag}</span>}
        </div>
      )}
      {children}
    </div>
  )
}
