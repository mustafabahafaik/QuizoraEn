import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { SES } from '../hooks/useSes'

type Tur = 'ana' | 'iki' | 'uc'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** ana: marka kırmızısı + beyaz yazı · iki: lacivert + beyaz yazı · uc: ince lacivert kenarlı */
  tur?: Tur
  /** Tam genişlik (varsayılan). */
  blok?: boolean
  ikonSol?: ReactNode
  ikonSag?: ReactNode
}

/** "Arcade" tuşu: altında 4px koyu katı gölge, basınca 4px aşağı iner. Dokunma hedefi ≥56px. */
export default function Button({ tur = 'ana', blok = true, ikonSol, ikonSag, className = '', children, type = 'button', onClick, ...rest }: Props) {
  return (
    <button
      type={type}
      className={`btn btn-${tur}${blok ? ' btn-blok' : ''} ${className}`}
      onClick={e => {
        SES.efekt('tik')
        onClick?.(e)
      }}
      {...rest}
    >
      {/* İç sarmalayıcı: .btn-ana eğik olduğunda içerik ters eğimle dik durur */}
      <span className="btn-ic">
        {ikonSol}
        {children}
        {ikonSag}
      </span>
    </button>
  )
}
