import { t, type Anahtar, type Parametre } from '../i18n'

// Sunucu (RPC) ve api.ts Türkçe mesaj gönderir; arayüz seçili dilde gösterir (PROJE §6).
// Liste: supabase/migrations içindeki `raise exception` mesajları + api.ts / api.mock.ts'teki hatalar.
// Bilinmeyen mesaj aynen gösterilir. Yeni RPC hata mesajı eklenince buraya da satır eklenmeli.
type Esleme = [RegExp, Anahtar, ((m: RegExpMatchArray) => Parametre)?]

/** Baştan sona eşleşme; sondaki nokta ve boşluk önemsiz. */
const tam = (s: string) => new RegExp(`^${s}\\.?$`, 'i')

const ESLEMELER: Esleme[] = [
  [tam('Oturum yok'), 'sunucu.oturumYok'],
  [tam('Bu oyuna erişimin yok'), 'sunucu.erisimYok'],
  [tam('Soru bulunamadı'), 'sunucu.soruYok'],
  [tam('Oyun bulunamadı'), 'sunucu.oyunYok'],
  [/^Bu (oyundan|yarıştan) çıkarıldın\.?$/i, 'sunucu.cikarildin'],
  [/^(Kod bulunamadı|Oyun kodu geçersiz)\.?$/i, 'sunucu.kodYok'],
  [tam('Sıra dışı soru'), 'sunucu.siraDisi'],
  [tam('Geçersiz şık'), 'sunucu.gecersizSik'],
  [tam('Yarış henüz bitmedi'), 'sunucu.henuzBitmedi'],
  [/^Önce profil(ini)? oluştur\.?$/i, 'sunucu.onceProfil'],
  [tam('Oyun bitti'), 'sunucu.oyunBitti'],
  [tam('Oyun başlamadı'), 'sunucu.baslamadi'],
  [/^Geçersiz (kategori|sınav|seviye|konu)\.?$/i, 'sunucu.gecersizSecim'],
  [tam('Önce soruyu getir'), 'sunucu.onceSoru'],
  [tam('Soru henüz açılmadı'), 'sunucu.soruAcilmadi'],
  [/^(Oyun başladı|Oyun zaten başladı|Yarış zaten başladı|Bu yarış çoktan başladı)\.?$/i, 'sunucu.basladi'],
  [tam('Bu soru zaten cevaplandı'), 'sunucu.zatenCevap'],
  [tam('Bu soru defterinde yok'), 'sunucu.defterdeYok'],
  [/^Bu (kategori|seviye|konu) için yeterli soru yok/i, 'sunucu.yeterliSoruYok'],
  [tam('Ödül zaten alındı'), 'sunucu.odulAlindi'],
  [tam('Süre doldu'), 'sunucu.sureDoldu'],
  [/^Lobi dolu/i, 'sunucu.lobiDolu'],
  [tam('Önce üç görevin ödülünü al'), 'sunucu.ucGorevOnce'],
  [/^(Sadece host başlatabilir|Yarışı yalnızca lobiyi kuran başlatabilir)\.?$/i, 'sunucu.sadeceHost'],
  [tam('Görev henüz tamamlanmadı'), 'sunucu.gorevTamamDegil'],
  [tam('Geçersiz görev'), 'sunucu.gecersizGorev'],
  [/en az (\d+) oyuncu gerekli\.?$/i, 'sunucu.enAzOyuncu', m => ({ n: Number(m[1]) })],
  [tam('Bu görev bugünün görevi değil'), 'sunucu.gunDegil'],
  [/^Oyun başlamak üzere/i, 'hata.baslamakUzere'],
  [/^Bağlantı hatası/i, 'hata.baglanti'],
  [/^Çok fazla deneme/i, 'sunucu.cokDeneme'],
  [/^(İsim|Ad) 2\s*[-–]\s*20 karakter olmalı\.?$/i, 'profil.adUzunluk', () => ({ min: 2, max: 20 })],
  [/^Fotoğraf çok büyük/i, 'profil.fotoBuyuk'],
]

/**
 * Hatanın ham (sunucunun Türkçe) mesajı. Akış kararları (/henüz bitmedi/ vb.) bununla verilir;
 * ekrana hataMesaji() yazılır, yoksa İngilizce arayüzde kontroller tutmaz.
 */
export function hamMesaj(e: unknown): string {
  return e instanceof Error ? e.message : typeof e === 'string' ? e : ''
}

/** Ham mesajı seçili dile çevirir; tanınmayan mesaj aynen döner. */
export function mesajiCevir(m: string): string {
  const s = m.trim()
  if (!s) return t('hata.genel')
  if (/failed to fetch|network|load failed/i.test(s)) return t('hata.baglanti')
  for (const [re, anahtar, p] of ESLEMELER) {
    const e = s.match(re)
    if (e) return t(anahtar, p?.(e))
  }
  return m
}

/** Hata nesnesini kullanıcıya gösterilecek metne (seçili dilde) çevirir. */
export function hataMesaji(e: unknown): string {
  return mesajiCevir(hamMesaj(e))
}
