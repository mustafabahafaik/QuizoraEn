// TR/EN arayüz dili (PROJE §6). Paket yok: iki sözlük (tr.ts, en.ts) + küçük bir depo.
// Bileşenler hook ile (useDil), bileşen dışı kod (hata metinleri vb.) t() ile kullanır.
import { en } from './en'
import { tr, type Anahtar } from './tr'

export type { Anahtar }
/** Arayüz dili. (Sözleşmede de `Dil` olarak geçecek: PROJE §8.) */
export type Dil = 'tr' | 'en'
export type Parametre = Record<string, string | number>

export const DILLER: readonly Dil[] = ['tr', 'en']
const K_DIL = 'quizoraen.dil'
const SOZLUK: Record<Dil, Record<Anahtar, string>> = { tr, en }

/** Kayıtlı seçim; yoksa tarayıcı dili (tr* → TR, değilse EN). */
function ilkDil(): Dil {
  try {
    const s = localStorage.getItem(K_DIL)
    if (s === 'tr' || s === 'en') return s
  } catch {
    /* yok say */
  }
  try {
    return navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en'
  } catch {
    return 'en'
  }
}

let gecerli: Dil = ilkDil()
const dinleyiciler = new Set<() => void>()

function belgeyeYaz(d: Dil) {
  if (typeof document !== 'undefined') document.documentElement.lang = d
}
belgeyeYaz(gecerli)

export const dilAl = (): Dil => gecerli

/** Dili değiştirir, localStorage'a yazar ve tüm ekranları günceller. */
export function dilAyarla(d: Dil): void {
  if (d === gecerli) return
  gecerli = d
  try {
    localStorage.setItem(K_DIL, d)
  } catch {
    /* yok say */
  }
  belgeyeYaz(d)
  for (const cb of dinleyiciler) cb()
}

export function dilDinle(cb: () => void): () => void {
  dinleyiciler.add(cb)
  return () => {
    dinleyiciler.delete(cb)
  }
}

/** Çalışma anında üretilen anahtarlar için ('gorev.t.' + id): sözlükte var mı? */
export const anahtarMi = (k: string): k is Anahtar => Object.prototype.hasOwnProperty.call(tr, k)

/** Intl için yerel ayar. */
export const yerelAyar = (d: Dil): string => (d === 'tr' ? 'tr-TR' : 'en-GB')

/**
 * Anahtarı seçili dile çevirir. Yer tutucular:
 *  - `{ad}`            → parametre (sayılar dile göre biçimlenir: 1.250 / 1,250)
 *  - `{n:tekil|çoğul}` → n === 1 ise tekil, değilse çoğul ("{n} {n:question|questions}")
 */
export function cevir(d: Dil, anahtar: Anahtar, p?: Parametre): string {
  const ham = SOZLUK[d][anahtar] ?? tr[anahtar] ?? anahtar
  if (!p) return ham
  return ham.replace(/\{(\w+)(?::([^|}]*)\|([^}]*))?\}/g, (tam, ad: string, tekil?: string, cogul?: string) => {
    const v = p[ad]
    if (v === undefined) return tam
    if (tekil !== undefined) return Number(v) === 1 ? tekil : (cogul ?? '')
    return typeof v === 'number' ? v.toLocaleString(yerelAyar(d)) : v
  })
}

/** Bileşen dışında (o anki dil ile) çeviri. Bileşenlerde useDil().t kullan: dil değişince yeniden çizer. */
export const t = (anahtar: Anahtar, p?: Parametre): string => cevir(gecerli, anahtar, p)
