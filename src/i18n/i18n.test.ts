import { describe, expect, it } from 'vitest'
import { en } from './en'
import { cevir } from './index'
import { tr, type Anahtar } from './tr'

// Yalnızca değer yer tutucuları ({ad}); çoğul biçimi ({n:tekil|çoğul}) dile özgü olabilir (Türkçede gerekmez).
const yerTutucular = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort()

describe('i18n sözlükleri', () => {
  it('tr ve en aynı anahtarları taşır', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort())
  })

  it('her anahtarda yer tutucular iki dilde aynı', () => {
    for (const k of Object.keys(tr) as Anahtar[]) {
      expect(new Set(yerTutucular(en[k])), k).toEqual(new Set(yerTutucular(tr[k])))
    }
  })

  it('boş metin yok', () => {
    for (const k of Object.keys(tr) as Anahtar[]) {
      expect(tr[k].trim(), k).not.toBe('')
      expect(en[k].trim(), k).not.toBe('')
    }
  })
})

describe('cevir', () => {
  it('dile göre metni döndürür', () => {
    expect(cevir('tr', 'dil.etiket')).toBe('Dil')
    expect(cevir('en', 'dil.etiket')).toBe('Language')
  })

  it('yer tutucuları doldurur, sayıları dile göre biçimler', () => {
    expect(cevir('tr', 'ortak.xp', { xp: 1250 })).toBe('1.250 XP')
    expect(cevir('en', 'ortak.xp', { xp: 1250 })).toBe('1,250 XP')
    expect(cevir('tr', 'ortak.sen', { ad: 'Deniz' })).toBe('Deniz (sen)')
  })

  it('çoğul biçimini sayıya göre seçer', () => {
    expect(cevir('en', 'lobi.soruSayisi', { n: 1 })).toBe('1 question')
    expect(cevir('en', 'lobi.soruSayisi', { n: 10 })).toBe('10 questions')
    expect(cevir('tr', 'lobi.soruSayisi', { n: 10 })).toBe('10 soru')
  })
})
