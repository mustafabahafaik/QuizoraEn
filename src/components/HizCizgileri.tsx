import type { CSSProperties } from 'react'

/**
 * Marka motifi: English Express logosundaki "E" harfinin üç lacivert çizgisinden esinlenen hız çizgileri.
 * Ekranın kenarından içeri uzanan üç yatık (paralelkenar) şerit; üzerlerinden ara ara bir ışık geçer.
 * Her zaman içeriğin ALTINDA (z-index 0, pointer-events: none), ekranın içine doğru maskeyle söner.
 * prefers-reduced-motion'da ışık hiç çizilmez, yalnız statik şeritler kalır (tema.css).
 *
 * `motif`: açılış/menüde sol ve sağ kenarın dikey ortasındaki marka motifi. Maske yok (uçlar -12° net kesik),
 * şeritler logodaki E gibi tam lacivert ve net; ara ara üç şeritte peş peşe kırmızı ışık geçer. ≤1024px'te gizli.
 */
export type HizKose = 'sol-ust' | 'sag-ust' | 'sol-alt' | 'sag-alt' | 'sol-kenar' | 'sag-kenar'

interface Props {
  kose: HizKose
  /** Şeritlerin en uzununun boyu (px). */
  boyut?: number
  /** Kenar parçasının üstten konumu (px) ya da dikeyde ortala. Köşede yok sayılır. */
  ust?: number | 'orta'
  /** Kırmızı / gece zeminde beyaz şeritler. */
  koyu?: boolean
  /** Işık hızı çarpanı (2× modda 2.5). */
  hiz?: number
  /** Daha silik (içerik yoğun ekranlar). */
  soluk?: boolean
  /** Şerit kalınlığı ve aralığı (px); verilmezse boyuttan hesaplanır. */
  kalin?: number
  ara?: number
  /** Kenar ortasındaki marka motifi (açılış, menü). */
  motif?: boolean
  className?: string
}

const BOYLAR = [1, 0.74, 0.5] // logodaki E: üç eşit kalın çizgi; burada hız hissi için kademeli

export default function HizCizgileri({ kose, boyut = 200, ust = 'orta', koyu = false, hiz = 1, soluk = false, kalin: kalinVerilen, ara: araVerilen, motif = false, className = '' }: Props) {
  const [yan, dik] = kose.split('-') as ['sol' | 'sag', 'ust' | 'alt' | 'kenar']
  const kalin = kalinVerilen ?? Math.round(Math.min(16, Math.max(8, boyut * 0.06)))
  const ara = araVerilen ?? Math.round(kalin * 0.75)
  const yukseklik = kalin * 3 + ara * 2

  const stil: CSSProperties & Record<string, string | number> = {
    width: boyut,
    height: yukseklik,
    [yan === 'sol' ? 'left' : 'right']: 0,
    ...(dik === 'kenar'
      ? { top: ust === 'orta' ? `calc(50% - ${yukseklik / 2}px)` : ust }
      : { [dik === 'ust' ? 'top' : 'bottom']: Math.round(boyut * 0.16) }),
    '--hc-kalin': `${kalin}px`,
    '--hc-ara': `${ara}px`,
    '--hc-hiz': hiz,
  }

  return (
    <div className={`hizc hizc-${yan}${koyu ? ' koyu' : ''}${soluk ? ' soluk' : ''}${motif ? ' hizc-motif' : ''} ${className}`} style={stil} aria-hidden="true">
      {BOYLAR.map((b, i) => (
        <i key={i} style={{ width: `${b * 100}%`, '--i': i } as CSSProperties} />
      ))}
    </div>
  )
}
