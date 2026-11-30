import type { Anahtar } from '../i18n'
import type { Secenek, Seviye } from '../types'

/** CEFR seviyeleri (PROJE §3), kolaydan zora. */
export const SEVIYELER: readonly Seviye[] = ['a1', 'a2', 'b1', 'b2']
export const HARFLER: readonly Secenek[] = ['A', 'B', 'C', 'D'] // her soru 4 şıklı (§4)

export const seviyeMi = (s: unknown): s is Seviye => typeof s === 'string' && (SEVIYELER as readonly string[]).includes(s)
/** 'a2' → 'A2' */
export const seviyeKod = (s: Seviye) => s.toUpperCase()
/** Seviyenin arayüz dilindeki adı (Başlangıç / Beginner …). */
export const seviyeAdAnahtari = (s: Seviye) => `seviye.${s}` as Anahtar

/** "A2 · Past Simple" / "A2 · Karışık" (topic null = Karışık). Konu adı her dilde aynen gösterilir (§3). */
export function seviyeEtiketi(level: Seviye, topic: string | null, karisik: string): string {
  return `${seviyeKod(level)} · ${topic ?? karisik}`
}

/** Menüye seçimle git: /menu?level=a2&topic=Past%20Simple; topic null = Karışık (?topic=*), undefined = seçimsiz. */
export function menuAdresi(level: Seviye, topic?: string | null): string {
  const q = new URLSearchParams({ level })
  if (topic !== undefined) q.set('topic', topic ?? '*')
  return `/menu?${q.toString()}`
}

/**
 * Seviye rozeti: A1'den B2'ye açık lacivertten koyu kırmızıya giden marka skalasında küçük yatık etiket.
 * Kategori ikonlarının yerine kullanılır (PROJE §10).
 */
export function SeviyeRozeti({ level, buyuk = false, className = '' }: { level: Seviye; buyuk?: boolean; className?: string }) {
  return (
    <span className={`sv-rozet sv-${level}${buyuk ? ' buyuk' : ''} ${className}`}>
      <span>{seviyeKod(level)}</span>
    </span>
  )
}
