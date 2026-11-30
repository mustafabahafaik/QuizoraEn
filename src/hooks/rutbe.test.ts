import { afterEach, describe, expect, it } from 'vitest'
import { dilAyarla } from '../i18n'
import { gorevBasligi } from './gorevler'
import { etikettenAnahtar, rutbeAdi } from './rutbe'

afterEach(() => dilAyarla('tr'))

describe('rütbe adları', () => {
  it('etiketten anahtarı bulur', () => {
    expect(etikettenAnahtar('Çaylak')).toBe('caylak')
    expect(etikettenAnahtar('Bronz II')).toBe('bronz_2')
    expect(etikettenAnahtar('Gümüş III')).toBe('gumus_3')
    expect(etikettenAnahtar('Altın I')).toBe('altin_1')
    expect(etikettenAnahtar('Efsane')).toBe('efsane')
    expect(etikettenAnahtar('Platin I')).toBeNull()
  })

  it('anahtardan ya da etiketten seçili dilde yazar', () => {
    dilAyarla('en')
    expect(rutbeAdi('Çaylak', 'caylak')).toBe('Rookie')
    expect(rutbeAdi('Bronz I', 'bronz_1')).toBe('Bronze I')
    expect(rutbeAdi('Elmas III')).toBe('Diamond III')
    expect(rutbeAdi('Efsane')).toBe('Legend')
    expect(rutbeAdi('Platin I')).toBe('Platin I') // tanınmayan: aynen
    dilAyarla('tr')
    expect(rutbeAdi('Gümüş II', 'gumus_2')).toBe('Gümüş II')
  })
})

describe('görev başlıkları', () => {
  it('id ile çevrilir, hedef sayısı yerleşir; bilinmeyen id aynen kalır', () => {
    dilAyarla('en')
    expect(gorevBasligi({ id: 'correct5', title: '5 doğru cevap ver', target: 5 })).toBe('Give 5 correct answers')
    expect(gorevBasligi({ id: 'win1', title: '1 yarışma kazan', target: 1 })).toBe('Win 1 race')
    expect(gorevBasligi({ id: 'yeni_gorev', title: 'Yeni görev', target: 1 })).toBe('Yeni görev')
    dilAyarla('tr')
    expect(gorevBasligi({ id: 'notebook3', title: '', target: 3 })).toBe("Yanlışlarım'dan 3 soru çöz")
  })
})
