import { describe, expect, it } from 'vitest'
import { en } from './en'
import { cevir } from './index'
import { tr, type Anahtar } from './tr'

const yerTutucular = (s: string) => [...s.matchAll(/\{(\w+)/g)].map(m => m[1]).sort()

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
})
