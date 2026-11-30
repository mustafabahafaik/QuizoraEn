// Rütbe adları (PROJE §6): sunucu Türkçe etiket gönderir ('Bronz I'), arayüz seçili dilde gösterir.
// Anahtar (rank_key: caylak, bronz_1…3, gumus_*, altin_*, elmas_*, efsane) varsa ondan, yoksa
// (nextRankLabel, rankLabelBefore/After, tierAfter yalnızca etiket taşır) etiketten çevrilir.
import { t, type Anahtar } from '../i18n'

const AILE: Record<string, Anahtar> = {
  caylak: 'rutbe.caylak',
  bronz: 'rutbe.bronz',
  gumus: 'rutbe.gumus',
  altin: 'rutbe.altin',
  elmas: 'rutbe.elmas',
  efsane: 'rutbe.efsane',
}
/** Sunucu etiketindeki aile adı → anahtar ailesi */
const ETIKET_AILE: Record<string, string> = { çaylak: 'caylak', bronz: 'bronz', gümüş: 'gumus', altın: 'altin', elmas: 'elmas', efsane: 'efsane' }
const ROMA = ['I', 'II', 'III']

/** 'Bronz II' → 'bronz_2'; tanınmazsa null. */
export function etikettenAnahtar(etiket: string): string | null {
  const [ad, roma] = etiket.trim().split(/\s+/)
  const aile = ETIKET_AILE[(ad ?? '').toLocaleLowerCase('tr-TR')]
  if (!aile) return null
  if (!roma) return aile
  const n = ROMA.indexOf(roma.toUpperCase())
  return n < 0 ? null : `${aile}_${n + 1}`
}

/**
 * Rütbenin seçili dildeki adı: 'Bronz I' / 'Bronze I'. `key` verilirse ondan, yoksa etiketten.
 * Tanınmayan rütbe (sunucuda yeni bir kademe) etiketle aynen gösterilir.
 */
export function rutbeAdi(etiket: string, key?: string | null): string {
  const k = key && AILE[key.split('_')[0]] ? key : etikettenAnahtar(etiket)
  if (!k) return etiket
  const [aile, alt] = k.split('_')
  const ad = t(AILE[aile])
  const n = Number(alt)
  return n >= 1 && n <= 3 ? `${ad} ${ROMA[n - 1]}` : ad
}
