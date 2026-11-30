// Günlük görevler: tipler types.ts'ten, fonksiyonlar client.ts'teki api'den (mock modda da gerçek
// modda da aynı yer). Sayfalar görevleri yalnızca buradan kullanır.
import { anahtarMi, t } from '../i18n'
import { mesajiCevir } from './hata'
import { api } from '../lib/client'
import type { ClaimResult, DailyTask, DailyTasks } from '../types'

export type { ClaimResult, DailyTask, DailyTasks }
export const BONUS_ID = 'bonus'

const dinleyiciler = new Set<() => void>()
const haberVer = () => {
  for (const cb of dinleyiciler) cb()
}

export const getDailyTasks = (): Promise<DailyTasks> => api.getDailyTasks()

/** Görev (ya da BONUS_ID) ödülünü al; başarıda dinleyiciler (kart, panel) yenilenir. */
export async function claimDailyTask(taskId: string): Promise<ClaimResult> {
  const r = await api.claimDailyTask(taskId)
  haberVer()
  return r
}

/** Görev durumu değişince (ödül alındı) haber ver. */
export function gorevDinle(cb: () => void): () => void {
  dinleyiciler.add(cb)
  return () => {
    dinleyiciler.delete(cb)
  }
}

// ---------------------------------------------------------------------
// Hata metinleri (0012): bazıları gösterilmez, yalnızca liste yenilenir. Girdi ham (Türkçe) mesajdır.
// ---------------------------------------------------------------------
/** 'Ödül zaten alındı' (çift tıklama / başka sekme): hata gösterme, listeyi yenile. */
export const sessizHata = (m: string) => /zaten alındı/i.test(m)
/** Gece yarısı geçtiyse daha anlaşılır bir metin; diğerleri seçili dile çevrilir. */
export const gorevHataMetni = (m: string) => (/bugünün görevi değil/i.test(m) ? t('gorev.gunDegisti') : mesajiCevir(m))

// ---------------------------------------------------------------------
// Arayüz yardımcıları
// ---------------------------------------------------------------------
/** Görev başlığı seçili dilde, görev id'si ile ({n} = hedef). Bilinmeyen id: sunucunun başlığı aynen. */
export function gorevBasligi(g: Pick<DailyTask, 'id' | 'title' | 'target'>): string {
  const k = `gorev.t.${g.id}`
  return anahtarMi(k) ? t(k, { n: g.target }) : g.title
}

/** "6s 12dk" / "12dk" / "45sn" (EN: "6h 12m" / "12m" / "45s") */
export function kalanYaz(ms: number): string {
  const sn = Math.max(0, Math.floor(ms / 1000))
  const s = Math.floor(sn / 3600)
  const dk = Math.floor((sn % 3600) / 60)
  if (s > 0) return t('gorev.saatDk', { s, dk })
  if (dk > 0) return t('gorev.dk', { dk })
  return t('gorev.sn', { sn })
}

/** Önce/sonra karşılaştırması: ilerleyen görevler (sonuç ve çalışma bandı için). */
export function ilerleyenler(once: DailyTasks | null, sonra: DailyTasks): DailyTask[] {
  if (!once || once.date !== sonra.date) return []
  return sonra.tasks.filter(t => t.progress > (once.tasks.find(x => x.id === t.id)?.progress ?? 0))
}

const K_ONCE = 'quizora.gorev.once.'
/** Yarış başlarken görevlerin anlık hâlini sakla (sonuç ekranı karşılaştırır). */
export async function gorevAnlikKaydet(anahtar: string): Promise<void> {
  try {
    if (sessionStorage.getItem(K_ONCE + anahtar)) return
    sessionStorage.setItem(K_ONCE + anahtar, JSON.stringify(await getDailyTasks()))
  } catch {
    /* yok say */
  }
}
export function gorevAnlikOku(anahtar: string): DailyTasks | null {
  try {
    const s = sessionStorage.getItem(K_ONCE + anahtar)
    return s ? (JSON.parse(s) as DailyTasks) : null
  } catch {
    return null
  }
}
