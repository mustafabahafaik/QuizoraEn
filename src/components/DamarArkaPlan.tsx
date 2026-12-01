import { useMemo, type CSSProperties } from 'react'

/**
 * Sayfa arka plan dekoru: ekranın kenarlarında yumuşak kırmızı hâle + içinden geçen lacivert damarlar,
 * damarların üzerinden ara ara ışık akar. İçerik alanı açık zeminde kalır; kırmızı ve damarlar kenardan
 * içeri söner. Sabit katman (fixed, z-index 0, pointer-events none); içerik her zaman üstünde.
 *
 * - Damarlar sabit tohumla üretilir: her açılışta aynı görünür.
 * - Tek SVG; köşe ve kenar parçaları iç <svg>'lerde, kendi viewBox'larıyla ve preserveAspectRatio "meet"
 *   ile köşeye/kenara yaslanır: hiçbir ekran oranında gerilmez.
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
// Sabit tohumlu üretim (mulberry32)
// ---------------------------------------------------------------------
function tohumlu(tohum: number) {
  let a = tohum >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Nokta = [number, number]
const yuvarla = (n: number) => Math.round(n * 10) / 10

/** Catmull-Rom → kübik bezier; i. parça (p[i] → p[i+1]) için "C" komutu. */
function parca(p: Nokta[], i: number): string {
  const p0 = p[Math.max(0, i - 1)]
  const p1 = p[i]
  const p2 = p[i + 1]
  const p3 = p[Math.min(p.length - 1, i + 2)]
  const c1: Nokta = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
  const c2: Nokta = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
  return `C${yuvarla(c1[0])} ${yuvarla(c1[1])} ${yuvarla(c2[0])} ${yuvarla(c2[1])} ${yuvarla(p2[0])} ${yuvarla(p2[1])}`
}
const tamYol = (p: Nokta[]) => `M${yuvarla(p[0][0])} ${yuvarla(p[0][1])}` + p.slice(0, -1).map((_, i) => parca(p, i)).join('')
const parcaYol = (p: Nokta[], i: number) => `M${yuvarla(p[i][0])} ${yuvarla(p[i][1])}${parca(p, i)}`

/** Organik bir damar ekseni: başlangıç, yön (derece), boy; her adımda yön hafifçe kıvrılır, adımlar kısalır. */
function eksen(r: () => number, bas: Nokta, aci: number, boy: number, adim: number): Nokta[] {
  const p: Nokta[] = [bas]
  let a = (aci * Math.PI) / 180
  let kalan = boy
  for (let i = 0; i < adim; i++) {
    a += ((r() - 0.5) * 36 * Math.PI) / 180 // ±18°
    const l = kalan * (0.42 - i * 0.04 + r() * 0.08)
    kalan -= l
    const [x, y] = p[p.length - 1]
    p.push([x + Math.cos(a) * l, y + Math.sin(a) * l])
  }
  return p
}

interface Cizgi { d: string; w: number }
interface Damar {
  /** Kalından inceye parçalar (inceldikçe biter) + dallar ve kılcallar */
  cizgiler: Cizgi[]
  /** Işığın aktığı ana eksen (pathLength 100) */
  yol: string
  kalin: number
  s: number // ışığın damar boyunca akış süresi (sn), 3–7
  g: number // gecikme (sn), negatif başlatılır: açılışta ışıklar dağınık
  isik: boolean
  ikincil: boolean // telefonda ışığı gizlenir
}

/** Tek damar: ana eksen 4 parça (kalınlık azalır) + 2–3 dal (+ dal başına bazen bir kılcal). */
function damarUret(r: () => number, bas: Nokta, aci: number, boy: number, kalin: number): Omit<Damar, 'isik' | 'ikincil'> {
  const ana = eksen(r, bas, aci, boy, 4)
  const oranlar = [1, 0.72, 0.48, 0.28]
  const cizgiler: Cizgi[] = ana.slice(0, -1).map((_, i) => ({ d: parcaYol(ana, i), w: kalin * oranlar[i] }))
  const dalSayisi = 2 + Math.floor(r() * 2)
  for (let k = 0; k < dalSayisi; k++) {
    const i = 1 + Math.floor(r() * 2) // 2. ya da 3. düğümden çıkar
    const [x0, y0] = ana[i]
    const [x1, y1] = ana[i + 1]
    const yon = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
    const sap = (r() < 0.5 ? -1 : 1) * (28 + r() * 22)
    const dal = eksen(r, ana[i], yon + sap, boy * (0.3 + r() * 0.18), 3)
    dal.slice(0, -1).forEach((_, j) => cizgiler.push({ d: parcaYol(dal, j), w: kalin * oranlar[i] * [0.55, 0.35, 0.2][j] }))
    if (r() < 0.55) {
      const kil = eksen(r, dal[1], yon + sap * 1.8, boy * 0.14, 2)
      kil.slice(0, -1).forEach((_, j) => cizgiler.push({ d: parcaYol(kil, j), w: kalin * 0.16 * (j ? 0.6 : 1) }))
    }
  }
  const s = 3 + r() * 4
  return { cizgiler, yol: tamYol(ana), kalin, s, g: r() * (s / 0.4) }
}

// ---------------------------------------------------------------------
// Parçalar: 4 köşe (2 damar) + 4 kenar ortası (1 damar) = 12 damar
// ---------------------------------------------------------------------
interface Parca {
  ad: string
  /** iç svg konumu (dış svg'nin yüzdesi) */
  x: string; y: string; w: string; h: string
  vb: [number, number]
  hiza: string // preserveAspectRatio
  kose: boolean
  damarlar: Damar[]
}

function parcalariUret(): Parca[] {
  const r = tohumlu(20261201)
  // Köşe damarları sol-üst için üretilir, AYNA ile diğer köşelere çevrilir: biri yan kenardan, biri üst kenardan girer
  const kose = (ad: string, x: string, y: string, hiza: string): Parca => {
    const tanim: Array<[Nokta, number, number, number]> = [
      [[0, 60 + r() * 50], 12 + r() * 22, 330 + r() * 60, 3.4],
      [[70 + r() * 60, 0], 62 + r() * 20, 270 + r() * 60, 2.6],
    ]
    const damarlar = tanim.map(([b, a, boy, k], i) => {
      const d = damarUret(r, b, a, boy, k)
      return { ...d, isik: true, ikincil: i === 1 }
    })
    return { ad, x, y, w: '42%', h: '42%', vb: [400, 400], hiza, kose: true, damarlar }
  }
  const kenar = (ad: string, x: string, y: string, w: string, h: string, vb: [number, number], hiza: string, bas: Nokta, aci: number): Parca => {
    const d = damarUret(r, bas, aci, 250 + r() * 50, 2.6)
    return { ad, x, y, w, h, vb, hiza, kose: false, damarlar: [{ ...d, isik: true, ikincil: true }] }
  }
  return [
    kose('sol-ust', '0', '0', 'xMinYMin meet'),
    kose('sag-ust', '58%', '0', 'xMaxYMin meet'),
    kose('sol-alt', '0', '58%', 'xMinYMax meet'),
    kose('sag-alt', '58%', '58%', 'xMaxYMax meet'),
    kenar('sol', '0', '30%', '28%', '40%', [300, 400], 'xMinYMid meet', [0, 200], -8 + r() * 16),
    kenar('sag', '72%', '30%', '28%', '40%', [300, 400], 'xMaxYMid meet', [300, 200], 172 + r() * 16),
    kenar('ust', '30%', '0', '40%', '28%', [400, 300], 'xMidYMin meet', [200, 0], 82 + r() * 16),
    kenar('alt', '30%', '72%', '40%', '28%', [400, 300], 'xMidYMax meet', [200, 300], -98 + r() * 16),
  ]
}

/** Köşe aynası: sol-üst için üretilen parçayı ilgili köşeye çevirir. */
const AYNA: Record<string, string | undefined> = {
  'sag-ust': 'translate(400 0) scale(-1 1)',
  'sol-alt': 'translate(0 400) scale(1 -1)',
  'sag-alt': 'translate(400 400) scale(-1 -1)',
}

export default function DamarArkaPlan({ yogunluk = 'canli', hiz = false, className = '' }: Props) {
  const parcalar = useMemo(parcalariUret, [])
  const sakin = yogunluk === 'sakin'
  let koseNo = 0

  return (
    <div className={`damar-ap damar-${yogunluk}${hiz ? ' hizli' : ''} ${className}`} aria-hidden="true">
      <div className="damar-hale" />
      <svg className="damar-svg" width="100%" height="100%" focusable="false">
        <defs>
          <filter id="damar-isima" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
        </defs>
        {parcalar.map(p => {
          const n = p.kose ? koseNo++ : -1
          return (
            <svg key={p.ad} className={`damar-parca ${p.kose ? 'damar-kose' : 'damar-orta'}`} x={p.x} y={p.y} width={p.w} height={p.h} viewBox={`0 0 ${p.vb[0]} ${p.vb[1]}`} preserveAspectRatio={p.hiza} overflow="visible">
              <g transform={AYNA[p.ad]}>
                {p.damarlar.map((d, i) => {
                  // sakin: yalnız köşelerin ana damarında ışık (4 ışık), daha seyrek
                  const isikVar = d.isik && (!sakin || (p.kose && i === 0))
                  const z = { '--s': `${d.s.toFixed(2)}s`, '--c': `${((d.s / 0.4) * (sakin ? 1.6 : 1)).toFixed(2)}s`, '--g': `${(-d.g).toFixed(2)}s` } as CSSProperties
                  return (
                    <g key={i} className={`damar${isikVar ? ' isikli' : ''}`} style={z}>
                      {/* Gövde ayrı grupta: düşük opaklık ve aydınlanma yalnız damara uygulanır, ışığı söndürmez */}
                      <g className="damar-govde">
                        {d.cizgiler.map((c, j) => (
                          <path key={j} className="damar-cizgi" d={c.d} strokeWidth={yuvarla(c.w)} />
                        ))}
                      </g>
                      {p.kose && i === 0 && (
                        <path className="damar-nabiz" d={d.yol} strokeWidth={d.kalin * 2.6} style={{ '--n': n } as CSSProperties} />
                      )}
                      {isikVar && (
                        <g className={`damar-isik-g${d.ikincil ? ' ikincil' : ''}`}>
                          <path className="damar-isik-hale" d={d.yol} pathLength={100} strokeWidth={d.kalin * 2.8} />
                          <path className="damar-isik" d={d.yol} pathLength={100} strokeWidth={d.kalin * 1.1} />
                        </g>
                      )}
                    </g>
                  )
                })}
              </g>
            </svg>
          )
        })}
      </svg>
    </div>
  )
}
