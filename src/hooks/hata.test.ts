import { afterEach, describe, expect, it } from 'vitest'
import { dilAyarla } from '../i18n'
import { hamMesaj, hataMesaji, mesajiCevir } from './hata'

afterEach(() => dilAyarla('tr'))

describe('sunucu hata mesajları', () => {
  it('seçili dile çevrilir, parametreler korunur', () => {
    dilAyarla('en')
    expect(hataMesaji(new Error('Lobi dolu'))).toBe('The lobby is full')
    expect(hataMesaji(new Error('Lobi dolu (en fazla 5 kişi)'))).toBe('The lobby is full')
    expect(hataMesaji(new Error('En az 3 oyuncu gerekli'))).toBe('At least 3 players are needed to start')
    expect(hataMesaji(new Error('Bu kategori için yeterli soru yok: sayisal'))).toBe("There aren't enough questions for this selection")
    expect(hataMesaji(new Error('Failed to fetch'))).toBe("Couldn't connect. Check your internet connection.")
    expect(hataMesaji(new Error(''))).toBe('Something went wrong. Try again.')
    expect(mesajiCevir('Bilinmeyen bir hata')).toBe('Bilinmeyen bir hata') // tanınmayan: aynen
  })

  it('akış kararları için ham mesaj değişmez', () => {
    dilAyarla('en')
    expect(hamMesaj(new Error('Yarış henüz bitmedi'))).toBe('Yarış henüz bitmedi')
  })

  it("migration'lardaki her kullanıcıya dönük mesajın karşılığı var", () => {
    const dosyalar = import.meta.glob<string>('../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true })
    expect(Object.keys(dosyalar).length).toBeGreaterThan(0)
    const mesajlar = new Set<string>()
    for (const sql of Object.values(dosyalar)) {
      for (const m of sql.matchAll(/raise exception '((?:[^']|'')*)'/g)) mesajlar.add(m[1].replace(/''/g, "'"))
    }
    dilAyarla('en')
    const eksik = [...mesajlar]
      .filter(m => !/tablosunda dogru_sik/.test(m)) // yalnızca geliştiriciye dönük (migration koruması)
      .map(m => m.replace(/%/g, '2')) // RAISE parametreleri
      .filter(m => mesajiCevir(m) === m)
    expect(eksik).toEqual([])
  })
})
