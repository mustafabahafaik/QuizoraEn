// Türkçe arayüz metinleri. en.ts ile birebir aynı anahtarlar (derleyici denetler).
// Yer tutucular: {ad} → parametre, {n:tekil|çoğul} → sayıya göre (bkz. i18n/index.ts).
export const tr = {
  // Dil
  'dil.etiket': 'Dil',
  'dil.tr': 'Türkçe',
  'dil.en': 'English',
}

export type Anahtar = keyof typeof tr
