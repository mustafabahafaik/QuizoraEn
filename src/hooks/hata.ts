import { t } from '../i18n'

/**
 * Hata nesnesini kullanıcıya gösterilecek metne (seçili dilde) çevirir.
 * Sunucudan gelen diğer Türkçe mesajlar şimdilik aynen döner (çeviri eşlemesi: PROJE §6, Aşama 2).
 */
export function hataMesaji(e: unknown): string {
  const m = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
  if (!m) return t('hata.genel')
  if (/failed to fetch|network|load failed/i.test(m)) return t('hata.baglanti')
  if (/Oyun başlamak üzere/i.test(m)) return t('hata.baslamakUzere')
  return m
}
