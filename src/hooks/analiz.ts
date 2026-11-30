// Akıllı analiz: arayüzden bağımsız, saf fonksiyonlar (test: analiz.test.ts).
// (Hook frontend'de src/lib/ altına yeni dosyaya izin vermediği için src/hooks/ altında.)
// Gruplama birimi konu (topic); konu adları İngilizce ve her dilde aynen gösterilir (PROJE §3).
// Öneri ve program cümleleri şimdilik Türkçe üretilir.
import type { ReviewItem, Seviye } from '../types'
import type { PerformanceStats } from './performans'

// ---------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------
/** Sayı + iyelik/belirtme eki: 1'ini, 2'sini, 3'ünü, 6'sını, 9'unu, 10'unu */
export function sayiEki(n: number): string {
  const birler: Record<number, string> = { 1: 'ini', 2: 'sini', 3: 'ünü', 4: 'ünü', 5: 'ini', 6: 'sını', 7: 'sini', 8: 'ini', 9: 'unu' }
  const onlar: Record<number, string> = { 1: 'unu', 2: 'sini', 3: 'unu', 4: 'ını', 5: 'sini', 6: 'ını', 7: 'ini', 8: 'ini', 9: 'ını' }
  const ek = n % 100 === 0 ? 'ünü' : n % 10 ? birler[n % 10] : onlar[(n % 100) / 10]
  return `${n}'${ek}`
}

/** Saniye metni: 4,2 sn */
export const sn = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} sn`

/** Basit, deterministik tohum (aynı veri → aynı cümle). */
function tohum(metin: string): number {
  let h = 2166136261
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619)
  return h >>> 0
}
const sec = <T,>(l: readonly T[], t: number): T => l[t % l.length]
const kod = (l: Seviye) => l.toUpperCase()

// ---------------------------------------------------------------------
// A) Maç analizi (tek yarış, getGameReview verisi)
// ---------------------------------------------------------------------
export interface KonuSonucu {
  konu: string
  toplam: number
  dogru: number
  yanlis: number
  bos: number
  yuzde: number
}
export interface SoruSuresi {
  position: number
  konu: string
  ms: number
}
export interface OneriEylemi {
  etiket: string
  /** /yanlislarim/coz için seviye + konu filtresi */
  seviye: Seviye
  konu: string
}
export interface Oneri {
  tur: 'kutlama' | 'zayif' | 'acele' | 'bos' | 'genel'
  metin: string
  eylem?: OneriEylemi
}
export interface MacAnalizi {
  konular: KonuSonucu[]
  enGuclu: string | null
  enZayif: string | null
  ortSureMs: number | null
  enHizliDogru: SoruSuresi | null
  enUzun: SoruSuresi | null
  oneriler: Oneri[]
}

const yuzdeHesap = (d: number, t: number) => (t ? Math.round((d / t) * 100) : 0)

export function macAnalizi(items: ReviewItem[]): MacAnalizi {
  const harita = new Map<string, KonuSonucu>()
  for (const q of items) {
    const d = harita.get(q.topic) ?? { konu: q.topic, toplam: 0, dogru: 0, yanlis: 0, bos: 0, yuzde: 0 }
    d.toplam++
    if (q.outcome === 'correct') d.dogru++
    else if (q.outcome === 'wrong') d.yanlis++
    else d.bos++
    harita.set(q.topic, d)
  }
  const konular = [...harita.values()].map(d => ({ ...d, yuzde: yuzdeHesap(d.dogru, d.toplam) }))
  // Görüntü sırası: yüzde azalan, eşitlikte soru sayısı azalan, sonra ad
  konular.sort((a, b) => b.yuzde - a.yuzde || b.toplam - a.toplam || a.konu.localeCompare(b.konu, 'en'))

  // Tek konulu yarışta güçlü/zayıf etiketi anlamsız: en az 2 konu gerekir (Karışık)
  let enGuclu: string | null = null
  let enZayif: string | null = null
  if (konular.length >= 2) {
    const ilk = konular[0]
    if (ilk.dogru > 0) enGuclu = ilk.konu
    // En zayıf: en düşük yüzde; eşitlikte daha çok kaçırılan. En az bir kaçırma olmalı.
    const aday = [...konular]
      .filter(d => d.yanlis + d.bos > 0)
      .sort((a, b) => a.yuzde - b.yuzde || b.yanlis + b.bos - (a.yanlis + a.bos))[0]
    if (aday && aday.konu !== enGuclu && aday.yuzde < ilk.yuzde) enZayif = aday.konu
  }

  const sureli = items.filter(q => q.timeMs !== null && q.outcome !== 'blank') as Array<ReviewItem & { timeMs: number }>
  const ortSureMs = sureli.length ? Math.round(sureli.reduce((t, q) => t + q.timeMs, 0) / sureli.length) : null
  const dogrular = sureli.filter(q => q.outcome === 'correct')
  const hizli = dogrular.reduce<(typeof sureli)[number] | null>((m, q) => (!m || q.timeMs < m.timeMs ? q : m), null)
  const uzun = sureli.reduce<(typeof sureli)[number] | null>((m, q) => (!m || q.timeMs > m.timeMs ? q : m), null)

  const analiz: MacAnalizi = {
    konular,
    enGuclu,
    enZayif,
    ortSureMs,
    enHizliDogru: hizli ? { position: hizli.position, konu: hizli.topic, ms: hizli.timeMs } : null,
    enUzun: uzun ? { position: uzun.position, konu: uzun.topic, ms: uzun.timeMs } : null,
    oneriler: [],
  }
  analiz.oneriler = oneriSec(items, analiz)
  return analiz
}

/** Kurallardan en uygun 1-2 öneriyi seçer (hepsini birden yazmaz). */
function oneriSec(items: ReviewItem[], a: MacAnalizi): Oneri[] {
  const t = tohum(items.map(q => `${q.position}${q.outcome}${q.selected ?? '-'}`).join(''))
  const toplam = items.length
  const dogru = items.filter(q => q.outcome === 'correct').length
  const yanlis = items.filter(q => q.outcome === 'wrong').length
  const bos = items.filter(q => q.outcome === 'blank').length

  if (toplam > 0 && dogru === toplam) {
    return [
      {
        tur: 'kutlama',
        metin: sec(
          [
            `${toplam} soruda ${toplam} doğru: kusursuz bir yarış! Bu tempoyu bir sonraki yarışa da taşı.`,
            `Tek hata yok, ${toplam}/${toplam}. Bu konuda iyice ısındın; bir üst seviyede de şansını dene.`,
            `Hepsi doğru! Hem bilgin hem dikkatin yerindeydi, böyle devam.`,
          ],
          t,
        ),
      },
    ]
  }

  const adaylar: Array<Oneri & { puan: number }> = []

  const zayif = a.konular.find(d => d.konu === a.enZayif)
  const seviye = items[0]?.level
  if (zayif && seviye && zayif.yanlis + zayif.bos > 0) {
    const kac = zayif.yanlis + zayif.bos
    const giris =
      kac === zayif.toplam
        ? zayif.toplam === 1
          ? `${zayif.konu} konusundaki tek soruyu kaçırdın.`
          : `${zayif.konu} konusundaki ${zayif.toplam} sorunun hepsini kaçırdın.`
        : `${zayif.konu} konusunda ${zayif.toplam} sorunun ${sayiEki(kac)} kaçırdın.`
    const devam = sec(
      [
        `Yanlışlarım'dan ${kac === 1 ? 'bu soruyu' : `bu ${kac} soruyu`} tekrar çöz.`,
        `${kac === 1 ? 'O soruyu' : `O ${kac} soruyu`} Yanlışlarım'da sakin kafayla bir daha dene.`,
      ],
      t,
    )
    adaylar.push({
      tur: 'zayif',
      metin: `${giris} ${devam}`,
      eylem: { etiket: kac === 1 ? 'Bu soruyu çöz' : `Bu ${kac} soruyu çöz`, seviye, konu: zayif.konu },
      puan: 30 + kac * 5,
    })
  }

  if (a.ortSureMs !== null && a.ortSureMs < 5000 && yanlis >= 3) {
    adaylar.push({
      tur: 'acele',
      metin: sec(
        [
          `Ortalama ${sn(a.ortSureMs)} ile çok hızlısın ama ${yanlis} yanlış acele ettiğini gösteriyor; şıkları okumaya 2-3 sn daha ayır.`,
          `Hızlısın ama acele ediyorsun: ${yanlis} yanlışın çoğu ilk bakışta işaretlenmiş gibi. Şıkları okumaya 2-3 sn daha ayır.`,
        ],
        t >>> 3,
      ),
      puan: 40 + yanlis * 3,
    })
  }

  if (bos >= 3) {
    adaylar.push({
      tur: 'bos',
      metin: sec(
        [
          `${bos} soruyu boş bıraktın. Yanlış −25, boş 0; emin değilsen boş bırakmak doğru taktik, ama süren kaldıysa dene.`,
          `${bos} boş var. Boş puan kaybettirmez, yanlış −25 götürür; yine de iki şıkka indirebildiysen işaretlemeye değer.`,
        ],
        t >>> 5,
      ),
      puan: 25 + bos * 4,
    })
  }

  adaylar.sort((x, y) => y.puan - x.puan)
  const secilen = adaylar.slice(0, 2).map(({ puan: _p, ...o }) => o)
  if (secilen.length) return secilen

  const oran = yuzdeHesap(dogru, toplam)
  return [
    {
      tur: 'genel',
      metin:
        oran >= 70
          ? `%${oran} doğrulukla iyi bir yarıştı. Kaçırdığın ${toplam - dogru === 1 ? 'tek soruya' : `${toplam - dogru} soruya`} aşağıdan göz at.`
          : `%${oran} doğruluk. Konuları tek tek görmek için aşağıdaki çubuklara, kaçırdıkların için soru incelemesine bak.`,
    },
  ]
}

// ---------------------------------------------------------------------
// B) Performansım: konular ve 3 günlük mini program (deterministik)
// ---------------------------------------------------------------------
type Konu = PerformanceStats['byTopic'][number]
/** Sunucu konusu girilmemiş soruları bu ad altında toplar; anlamlı bir konu değil. */
export const DIGER = 'Diğer'
const anahtar = (k: { level: Seviye; topic: string }) => `${k.level}|${k.topic}`

/** En düşük doğruluklu 3-5 konu (az örnekli konular atlanır). */
export function zorlananKonular(s: PerformanceStats): Konu[] {
  const l = s.byTopic.filter(t => !t.lowSample && t.topic !== DIGER).sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered || a.topic.localeCompare(b.topic, 'en'))
  const zayif = l.filter(t => t.accuracy < 70).length
  return l.slice(0, Math.min(5, Math.max(3, zayif)))
}

/** En iyi 3 konu (zorlananlarla çakışmaz). */
export function gucluKonular(s: PerformanceStats): Konu[] {
  const zor = new Set(zorlananKonular(s).map(anahtar))
  return s.byTopic
    .filter(t => !t.lowSample && t.topic !== DIGER && !zor.has(anahtar(t)))
    .sort((a, b) => b.accuracy - a.accuracy || b.answered - a.answered || a.topic.localeCompare(b.topic, 'en'))
    .slice(0, 3)
}

export type ProgramEylemi =
  | { tur: 'defter'; level: Seviye; konu: string; etiket: string }
  | { tur: 'yaris'; level: Seviye; topic: string | null; etiket: string }
export interface ProgramGunu {
  gun: 1 | 2 | 3
  level: Seviye
  /** null: konu verisi yok, seviyenin Karışık yarışı önerilir */
  topic: string | null
  metin: string
  eylem: ProgramEylemi
}

/**
 * 3 günlük mini program: her gün en zayıf konulardan biri + somut görev. Aynı veri → aynı program.
 * defterSayi: Yanlışlarım'daki çözülmemiş soru sayısı; anahtar "seviye" ya da "seviye|konu" (defterSayilari()).
 */
export function miniProgram(s: PerformanceStats, defterSayi: Record<string, number> = {}): ProgramGunu[] {
  let zayif: Array<{ level: Seviye; topic: string | null; accuracy: number }> = zorlananKonular(s)
  if (!zayif.length) {
    // Konu verisi yoksa seviyelerden türet (Karışık yarış)
    zayif = [...s.byLevel].sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered).map(d => ({ level: d.level, topic: null, accuracy: d.accuracy }))
  }
  if (!zayif.length) return []

  const gunler: ProgramGunu[] = []
  for (let i = 0; i < 3; i++) {
    const k = zayif[i % zayif.length]
    const bas = `${kod(k.level)} · ${k.topic ?? 'Karışık'}`
    const yaris: ProgramEylemi = { tur: 'yaris', level: k.level, topic: k.topic, etiket: 'Yarışa gir' }
    const konuN = k.topic ? (defterSayi[`${k.level}|${k.topic}`] ?? 0) : 0
    let metin: string
    let eylem: ProgramEylemi
    if (i === 0) {
      if (konuN > 0 && k.topic) {
        metin = `${bas}: Yanlışlarım'daki ${konuN} soruyu çöz`
        eylem = { tur: 'defter', level: k.level, konu: k.topic, etiket: 'Çöz' }
      } else {
        metin = `${bas}: bu konuda 1 yarışa gir`
        eylem = yaris
      }
    } else if (i === 1) {
      metin = `${bas}: 1 yarış daha`
      eylem = yaris
    } else {
      const hedef = Math.min(90, Math.max(50, Math.ceil((k.accuracy + 15) / 10) * 10))
      metin = `${bas}: 10 soruluk yarışta %${hedef} hedefle`
      eylem = yaris
    }
    gunler.push({ gun: (i + 1) as 1 | 2 | 3, level: k.level, topic: k.topic, metin, eylem })
  }
  return gunler
}

/** Defter listesinden sayılar: "seviye" ve "seviye|konu" anahtarları. */
export function defterSayilari(l: Array<{ level: Seviye; topic: string }>): Record<string, number> {
  const s: Record<string, number> = {}
  for (const m of l) {
    s[m.level] = (s[m.level] ?? 0) + 1
    s[anahtar(m)] = (s[anahtar(m)] ?? 0) + 1
  }
  return s
}
