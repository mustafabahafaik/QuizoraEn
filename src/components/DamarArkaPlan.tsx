import { useEffect, useState, type CSSProperties } from 'react'

/**
 * Sayfa arka plan dekoru: ekran kenarlarında yumuşak kırmızı hâle + kenarlara paralel uzanan lacivert BORU hatları.
 * Her hat logodaki "E" harfinin üç çizgisi gibi yan yana 3 paralel borudur; köşelerde aynı merkezli çeyrek daire
 * dirseklerle 90° döner, uçları logodaki şerit gibi -12° yatık kesilir. Işık boruların içinden, üç boruda peş peşe akar.
 * Sabit katman (fixed, z-index 0, pointer-events none); içerik her zaman üstünde.
 *
 * - Geometri elle tanımlıdır: sol-üst köşe için yazılan L hattı, ekranın gerçek piksel ölçüsüyle hesaplanıp diğer
 *   köşelere aynalanır. Ölçekleme yok: hiçbir ekran oranında gerilmez, dirsekler bozulmaz.
 * - Yalnızca stroke-dashoffset ve opacity anime edilir (CSS). Ortak tek blur filtresi yalnız geniş ekranda.
 * - Ayarlar tema.css'te: --damar-kirmizi-guc, --damar-bant-genislik, --damar-renk, --damar-isik-renk,
 *   --damar-opaklik, --damar-hiz.
 */
export type DamarYogunluk = 'canli' | 'sakin' | 'gece'

interface Props {
  /** canli: açılış, menü, lobi · sakin: yazı yoğun ekranlar · gece: koyu zemin (2× yarış). */
  yogunluk?: DamarYogunluk
  /** 2× hız modu: ışık 2.5 kat hızlı, kırmızı hâle biraz güçlü. */
  hiz?: boolean
  className?: string
}

// ---------------------------------------------------------------------
// Ölçüler: masaüstü / telefon
// ---------------------------------------------------------------------
interface Olcu {
  t: number // boru kalınlığı
  e: number // hattın kenardan uzaklığı (dıştaki borunun dış kenarı)
  r: number // içteki borunun dirsek yarıçapı
}
const MASAUSTU: Olcu = { t: 6, e: 16, r: 18 }
const TELEFON: Olcu = { t: 3.6, e: 2, r: 8 } // demet 2–17px: içerik (20px) ile arasında boşluk kalır
const EGIM = Math.tan((12 * Math.PI) / 180) // uçlardaki yatık kesim (logodaki şerit)

/**
 * Hat tanımı (sol-üst köşe koordinatlarında): dikey kol köşeden `dikey` px aşağı, yatay kol `yatay` px sağa uzanır.
 * `yon`: ışığın akış yönü (dikey kolun ucundan yatay kolun ucuna ya da tersi). `ayna`: hangi köşeye çevrileceği.
 */
interface Hat {
  ad: string
  ayna: 'sol-ust' | 'sag-ust' | 'sol-alt'
  dikey: (w: number, h: number) => number
  yatay: (w: number, h: number) => number
  yon: 'dikeyden' | 'yataydan'
  s: number // ışığın hat boyunca akış süresi (sn), 3–6
  g: number // gecikme (sn)
}

// Çizime göre üç hat: sol-üst L, sağda üstten gelip aşağı inen, sol-altta aşağı inip sağa dönen
const HATLAR: Hat[] = [
  { ad: 'sol-ust', ayna: 'sol-ust', dikey: (_w, h) => h * 0.25, yatay: w => w * 0.15, yon: 'dikeyden', s: 4.2, g: 0.4 },
  { ad: 'sag', ayna: 'sag-ust', dikey: (_w, h) => h * 0.45, yatay: w => w * 0.12, yon: 'yataydan', s: 5.6, g: 3.1 },
  { ad: 'sol-alt', ayna: 'sol-alt', dikey: (_w, h) => h * 0.3, yatay: w => w * 0.2, yon: 'dikeyden', s: 3.6, g: 6.3 },
]

const y1 = (n: number) => Math.round(n * 10) / 10

/**
 * Bir hattın üç borusu (sol-üst köşe koordinatları). i = 0 kenara en yakın (dış, büyük yarıçaplı) boru.
 * Dirsek merkezi C (her iki eksende aynı) üç boru için ortak: yaylar aynı merkezli, aralıklar korunur.
 */
function borular(o: Olcu, dikey: number, yatay: number, yon: Hat['yon']) {
  const aralik = o.t * 1.6 // boru ekseni arası: kalınlık + %60 boşluk
  const genislik = o.t * 3 + o.t * 0.6 * 2 // üç borunun toplam eni
  const ic = o.e + o.t / 2 + 2 * aralik // içteki borunun ekseni
  const C = ic + o.r // dirsek merkezi
  // Uçlar yatık kesileceği için yollar kesim çizgisinin biraz ötesine uzar
  const uzat = genislik * EGIM + 2
  const yollar = [0, 1, 2].map(i => {
    const ofs = o.e + o.t / 2 + i * aralik
    const R = C - ofs
    const Y = dikey + uzat
    const X = yatay + uzat
    return yon === 'dikeyden'
      ? `M${y1(ofs)} ${y1(Y)}V${y1(C)}A${y1(R)} ${y1(R)} 0 0 1 ${y1(C)} ${y1(ofs)}H${y1(X)}`
      : `M${y1(X)} ${y1(ofs)}H${y1(C)}A${y1(R)} ${y1(R)} 0 0 0 ${y1(ofs)} ${y1(C)}V${y1(Y)}`
  })
  // Dirsek (nabız için): dıştaki borunun yayı
  const R0 = C - (o.e + o.t / 2)
  const dirsek = `M${y1(o.e + o.t / 2)} ${y1(C)}A${y1(R0)} ${y1(R0)} 0 0 1 ${y1(C)} ${y1(o.e + o.t / 2)}`
  // Kırpma: L bölgesini kapsayan çokgen; iki uçta -12° yatık kesim
  const dis = o.e + genislik
  const kirp = [
    [0, 0],
    [yatay + dis * EGIM, 0],
    [yatay, dis],
    [C + o.t, C + o.t],
    [dis, dikey],
    [0, dikey + dis * EGIM],
  ]
    .map(([x, y]) => `${y1(x)},${y1(y)}`)
    .join(' ')
  return { yollar, dirsek, kirp }
}

/** Sol-üst koordinatlarını ilgili köşeye çeviren dönüşüm. */
function aynala(ayna: Hat['ayna'], w: number, h: number): string | undefined {
  if (ayna === 'sag-ust') return `translate(${w} 0) scale(-1 1)`
  if (ayna === 'sol-alt') return `translate(0 ${h}) scale(1 -1)`
  return undefined
}

/** Pencere ölçüsü (yalnız resize'da güncellenir; animasyon döngüsü yok). */
function usePencere() {
  const [boyut, setBoyut] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    let zaman = 0
    const guncelle = () => {
      window.clearTimeout(zaman)
      zaman = window.setTimeout(() => setBoyut({ w: window.innerWidth, h: window.innerHeight }), 120)
    }
    window.addEventListener('resize', guncelle)
    return () => {
      window.removeEventListener('resize', guncelle)
      window.clearTimeout(zaman)
    }
  }, [])
  return boyut
}

export default function DamarArkaPlan({ yogunluk = 'canli', hiz = false, className = '' }: Props) {
  const { w, h } = usePencere()
  const o = w <= 640 ? TELEFON : MASAUSTU
  const sakin = yogunluk === 'sakin'

  return (
    <div className={`damar-ap damar-${yogunluk}${hiz ? ' hizli' : ''} ${className}`} aria-hidden="true">
      <div className="damar-hale" />
      <svg className="damar-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} focusable="false">
        <defs>
          <filter id="damar-isima" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          {HATLAR.map(hat => {
            const { kirp } = borular(o, hat.dikey(w, h), hat.yatay(w, h), hat.yon)
            return (
              <clipPath key={hat.ad} id={`boru-kirp-${hat.ad}`}>
                <polygon points={kirp} />
              </clipPath>
            )
          })}
        </defs>
        {HATLAR.map((hat, n) => {
          const { yollar, dirsek } = borular(o, hat.dikey(w, h), hat.yatay(w, h), hat.yon)
          const dongu = (hat.s / 0.4) * (sakin ? 1.6 : 1)
          const z = { '--c': `${dongu.toFixed(2)}s`, '--g': `${(-hat.g).toFixed(2)}s`, '--t': `${o.t}px` } as CSSProperties
          return (
            <g key={hat.ad} className="boru-hat" style={z} transform={aynala(hat.ayna, w, h)}>
              <g clipPath={`url(#boru-kirp-${hat.ad})`}>
                {/* Gövde: koyu kenar + lacivert dolgu + ortadan geçen açık parlama (silindir hissi) */}
                <g className="boru-govde">
                  {yollar.map((d, i) => (
                    <g key={i}>
                      <path className="boru-kenar" d={d} />
                      <path className="boru-dolgu" d={d} />
                      <path className="boru-parlama" d={d} />
                    </g>
                  ))}
                </g>
                <path className="damar-nabiz boru-nabiz" d={dirsek} style={{ '--n': n } as CSSProperties} />
                {/* Işık: borunun içinden, üç boruda 0.2 sn arayla peş peşe */}
                <g className="damar-isik-g">
                  {yollar.map((d, i) => (
                    <g key={i} style={{ '--gi': `${(i * 0.2).toFixed(2)}s` } as CSSProperties}>
                      <path className="damar-isik-hale" d={d} pathLength={100} />
                      <path className="damar-isik" d={d} pathLength={100} />
                    </g>
                  ))}
                </g>
              </g>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
