import { describe, expect, it } from 'vitest'
import type { PerformanceStats, ReviewItem, ReviewOutcome, Secenek, Seviye } from '../types'
import { defterSayilari, gucluKonular, macAnalizi, miniProgram, sayiEki, zorlananKonular } from './analiz'

function soru(position: number, topic: string, outcome: ReviewOutcome, timeMs: number | null = 8000, level: Seviye = 'a2'): ReviewItem {
  return {
    position,
    level,
    topic,
    text: `Question ${position}`,
    imageUrl: null,
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    selected: outcome === 'blank' ? null : ((outcome === 'correct' ? 'A' : 'B') as Secenek),
    correctOption: 'A',
    outcome,
    points: outcome === 'correct' ? 120 : outcome === 'wrong' ? -25 : 0,
    timeMs: outcome === 'blank' ? null : timeMs,
    explanation: null,
  }
}

describe('Türkçe ekler', () => {
  it('sayı eki', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(sayiEki)).toEqual([
      "1'ini", "2'sini", "3'ünü", "4'ünü", "5'ini", "6'sını", "7'sini", "8'ini", "9'unu", "10'unu",
    ])
  })
})

describe('maç analizi', () => {
  // Karışık yarış: 4 konu
  const karisik = [
    soru(0, 'Past Simple', 'correct', 9000),
    soru(1, 'Past Simple', 'correct', 6000),
    soru(2, 'Past Simple', 'correct', 12000),
    soru(3, 'Past Simple', 'wrong', 7000),
    soru(4, 'Vocabulary: Travel', 'wrong', 15000),
    soru(5, 'Vocabulary: Travel', 'correct', 3100),
    soru(6, 'Vocabulary: Travel', 'blank'),
    soru(7, 'Comparatives & Superlatives', 'correct', 21000),
    soru(8, 'Comparatives & Superlatives', 'correct', 8000),
    soru(9, 'going to', 'correct', 5000),
  ]

  it('konu yüzdeleri, en güçlü / en zayıf', () => {
    const a = macAnalizi(karisik)
    expect(a.konular.map(d => [d.konu, d.dogru, d.toplam, d.yuzde])).toEqual([
      ['Comparatives & Superlatives', 2, 2, 100],
      ['going to', 1, 1, 100],
      ['Past Simple', 3, 4, 75],
      ['Vocabulary: Travel', 1, 3, 33],
    ])
    expect(a.enGuclu).toBe('Comparatives & Superlatives')
    expect(a.enZayif).toBe('Vocabulary: Travel')
  })

  it('süre istatistikleri (boşlar sayılmaz)', () => {
    const a = macAnalizi(karisik)
    expect(a.ortSureMs).toBe(Math.round((9000 + 6000 + 12000 + 7000 + 15000 + 3100 + 21000 + 8000 + 5000) / 9))
    expect(a.enHizliDogru).toEqual({ position: 5, konu: 'Vocabulary: Travel', ms: 3100 })
    expect(a.enUzun).toEqual({ position: 7, konu: 'Comparatives & Superlatives', ms: 21000 })
  })

  it('zayıf konu önerisi + seviye/konu filtreli eylem', () => {
    const a = macAnalizi(karisik)
    expect(a.oneriler.length).toBeGreaterThanOrEqual(1)
    expect(a.oneriler.length).toBeLessThanOrEqual(2)
    expect(a.oneriler[0].tur).toBe('zayif')
    expect(a.oneriler[0].metin).toContain("Vocabulary: Travel konusunda 3 sorunun 2'sini kaçırdın.")
    expect(a.oneriler[0].eylem).toEqual({ etiket: 'Bu 2 soruyu çöz', seviye: 'a2', konu: 'Vocabulary: Travel' })
  })

  it('hızlı ama yanlış → acele önerisi', () => {
    const l = Array.from({ length: 10 }, (_, i) => soru(i, i < 5 ? 'to be' : 'Present Simple', i % 3 === 0 ? 'wrong' : 'correct', 3000, 'a1'))
    const a = macAnalizi(l)
    expect(a.oneriler.some(o => o.tur === 'acele')).toBe(true)
    expect(a.oneriler.length).toBeLessThanOrEqual(2)
  })

  it('3+ boş → boş taktiği önerisi; tek konulu yarışta güçlü/zayıf etiketi yok', () => {
    const l = Array.from({ length: 10 }, (_, i) => soru(i, 'Past Simple', i < 4 ? 'blank' : 'correct'))
    const a = macAnalizi(l)
    expect(a.oneriler[0].tur).toBe('bos')
    expect(a.oneriler[0].metin).toMatch(/^4 /)
    expect(a.enGuclu).toBeNull()
    expect(a.enZayif).toBeNull()
  })

  it('hepsi doğru → yalnızca kutlama, deterministik', () => {
    const l = Array.from({ length: 10 }, (_, i) => soru(i, i < 5 ? 'to be' : 'Present Simple', 'correct', 8000, 'a1'))
    const a = macAnalizi(l)
    expect(a.oneriler).toHaveLength(1)
    expect(a.oneriler[0].tur).toBe('kutlama')
    expect(macAnalizi(l).oneriler[0].metin).toBe(a.oneriler[0].metin)
    expect(a.enZayif).toBeNull()
  })
})

describe('performans: konular ve mini program', () => {
  const konu = (level: Seviye, topic: string, correct: number, wrong: number) => {
    const answered = correct + wrong
    return { level, topic, answered, correct, accuracy: Math.round((1000 * correct) / answered) / 10, lowSample: answered < 3 }
  }
  const ornek: PerformanceStats = {
    totals: { games: 9, answered: 89, correct: 53, wrong: 36, blank: 9, avgTimeMs: 8000, accuracy: 59.6 },
    byLevel: [],
    byTopic: [
      konu('a1', 'to be', 9, 5),
      konu('a1', 'Present Simple', 4, 6),
      konu('a1', 'Vocabulary: Food', 10, 2),
      konu('a2', 'Past Simple', 3, 6),
      konu('a2', 'Vocabulary: Travel', 3, 3),
      konu('a2', 'going to', 1, 1),
      konu('a2', 'Diğer', 0, 5),
      konu('b1', 'Present Perfect', 6, 2),
      konu('b1', 'Phrasal Verbs', 6, 1),
      konu('b1', 'First & Second Conditional', 9, 6),
      konu('b2', 'Collocations', 2, 0),
    ],
    daily: [],
    streakDays: 3,
  }

  it('zorlanan konular: az örnekli atlanır, doğruluk artan', () => {
    const z = zorlananKonular(ornek)
    expect(z.length).toBeGreaterThanOrEqual(3)
    expect(z.length).toBeLessThanOrEqual(5)
    expect(z.some(t => t.lowSample)).toBe(false)
    expect(z[0].topic).toBe('Past Simple')
    for (let i = 1; i < z.length; i++) expect(z[i].accuracy).toBeGreaterThanOrEqual(z[i - 1].accuracy)
    const g = gucluKonular(ornek)
    expect(g).toHaveLength(3)
    expect(g.some(t => z.includes(t))).toBe(false)
  })

  it('mini program: 3 gün, deterministik, defter sayısına göre görev', () => {
    const sayi = { a2: 5, 'a2|Past Simple': 4 }
    const p1 = miniProgram(ornek, sayi)
    expect(p1.map(g => g.gun)).toEqual([1, 2, 3])
    expect(p1[0].metin).toBe("A2 · Past Simple: Yanlışlarım'daki 4 soruyu çöz")
    expect(p1[0].eylem).toMatchObject({ tur: 'defter', level: 'a2', konu: 'Past Simple' })
    expect(p1.some(g => g.topic === 'Diğer')).toBe(false)
    expect(p1[1].metin).toMatch(/: 1 yarış daha$/)
    expect(p1[1].eylem).toMatchObject({ tur: 'yaris' })
    expect(p1[2].metin).toMatch(/10 soruluk yarışta %\d0 hedefle$/)
    expect(miniProgram(ornek, sayi)).toEqual(p1)
    const p2 = miniProgram(ornek, { a2: 3 }) // seviyede var ama konuda yok → yarış görevi
    expect(p2[0].eylem).toMatchObject({ tur: 'yaris', level: 'a2', topic: 'Past Simple' })
  })

  it('konu verisi yoksa seviyeden Karışık program', () => {
    const s: PerformanceStats = { ...ornek, byTopic: [], byLevel: [{ level: 'b1', answered: 20, correct: 9, accuracy: 45, avgTimeMs: 9000 }] }
    const p = miniProgram(s)
    expect(p[0].metin).toBe('B1 · Karışık: bu konuda 1 yarışa gir')
    expect(p[0].eylem).toMatchObject({ tur: 'yaris', level: 'b1', topic: null })
  })

  it('defter sayıları: seviye ve seviye|konu', () => {
    expect(defterSayilari([{ level: 'a1', topic: 'to be' }, { level: 'a1', topic: 'to be' }, { level: 'b2', topic: 'Collocations' }])).toEqual({
      a1: 2,
      'a1|to be': 2,
      b2: 1,
      'b2|Collocations': 1,
    })
  })
})
