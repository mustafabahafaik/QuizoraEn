import { useState } from 'react'

/** Hazır avatarlar: public/avatars/avatar-N.webp (256px) ve avatar-N-kucuk.webp (128px), N = 1…24.
 *  Dosyalar zaten daire kesimli ve arka planı şeffaf. avatarKey = 'avatar-1' … 'avatar-24'. */
export const AVATAR_KEYS = Array.from({ length: 24 }, (_, i) => `avatar-${i + 1}`)

/** Uygulama alt klasörde yayınlansa da public/ yolu doğru kalsın (Vite BASE_URL, sonunda '/'). */
const TABAN = import.meta.env.BASE_URL || '/'

/**
 * Kayıtlı anahtarı 'avatar-N' biçimine indirger. Eski / farklı kayıtlar da tanınır:
 * 'avatar-07', 'avatar_7', '7', '/avatars/avatar-7-kucuk.webp' … Tanınmazsa null (baş harf dairesi gösterilir).
 */
export function avatarAnahtari(key: string | null | undefined): string | null {
  if (!key) return null
  const m = key.trim().match(/^(?:.*\/)?(?:avatar[-_ ]?)?0*(\d{1,2})(?:-kucuk)?(?:\.\w+)?$/i)
  const n = m ? Number(m[1]) : NaN
  return n >= 1 && n <= AVATAR_KEYS.length ? `avatar-${n}` : null
}

export const avatarSrc = (key: string, buyuk = false) => {
  const k = avatarAnahtari(key) ?? key
  return `${TABAN}avatars/${k}${buyuk ? '' : '-kucuk'}.webp`
}

/** "Ayşe Nur" → "AN", "yy" → "Y"; boşsa "?". */
export function basHarfler(ad: string): string {
  const parca = ad.trim().split(/\s+/).filter(Boolean)
  const h = parca.length > 1 ? parca[0].charAt(0) + parca[parca.length - 1].charAt(0) : (parca[0]?.charAt(0) ?? '')
  return h.toLocaleUpperCase('tr-TR') || '?'
}

interface Props {
  avatarKey: string | null
  /** Kendi yüklediği fotoğraf (varsa avatarKey'in önüne geçer; daireye kırpılır). */
  photoUrl?: string | null
  /** Ad: alt metin ve görsel yoksa baş harf için. */
  ad?: string
  /** Çap (px). 64px'ten büyükse 256px sürümü kullanılır (128px sürümü 2× ekranda 64px'e kadar net). */
  boyut?: number
  /** "Sen" olan oyuncu: turuncu hale. */
  ben?: boolean
  className?: string
}

/**
 * Avatar: 2px krem kenar (bordo ve gece zeminde kaybolmasın) box-shadow ile; "sen" turuncu hale.
 * Görsel yoksa ya da yüklenemezse (bozuk yol, süresi dolmuş blob: adresi…) alt metin yerine baş harf dairesi.
 * Lobi, sonuç, sınıf ekranı ve menü hep bu bileşeni kullandığı için yedek her yerde aynıdır.
 */
export default function Avatar({ avatarKey, photoUrl, ad = '', boyut = 48, ben = false, className = '' }: Props) {
  // blob: adresi yalnız onu üreten sekmede yaşar; kayıttan gelirse ölüdür
  const foto = photoUrl && !photoUrl.startsWith('blob:') ? photoUrl : null
  const anahtar = avatarAnahtari(avatarKey)
  // Sıra: kendi fotoğrafı → hazır avatar → baş harf dairesi (yüklenemeyen adres atlanır)
  const adaylar = [foto, anahtar ? avatarSrc(anahtar, boyut > 64) : null].filter((x): x is string => Boolean(x))
  const [bozuk, setBozuk] = useState<readonly string[]>([])
  const goster = adaylar.find(a => !bozuk.includes(a)) ?? null
  return (
    <span className={`av${ben ? ' halka-ben' : ''}${goster && goster === foto ? ' av-foto' : ''} ${className}`} style={{ width: boyut, height: boyut }}>
      {goster ? (
        <img key={goster} src={goster} alt={ad} width={boyut} height={boyut} decoding="async" draggable={false} onError={() => setBozuk(b => [...b, goster])} />
      ) : (
        <span className="av-harf" style={{ fontSize: boyut * (basHarfler(ad).length > 1 ? 0.36 : 0.42) }} role={ad ? 'img' : undefined} aria-label={ad || undefined}>
          {basHarfler(ad)}
        </span>
      )}
    </span>
  )
}
