import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import Cip from '../components/Cip'
import DevreHatlari from '../components/DevreHatlari'
import HizCizgileri from '../components/HizCizgileri'
import DilAnahtari from '../components/DilAnahtari'
import { BaglantiBandi, Yukleniyor } from '../components/Durum'
import { GorevKarti, GorevPaneli } from '../components/Gorevler'
import { IkArti, IkDefter, IkGrafik, IkKisiler, IkOk, IkSimsek } from '../components/Ikon'
import KademeRozet from '../components/KademeRozet'
import Logo, { GeriButonu } from '../components/Logo'
import SesButonu from '../components/SesButonu'
import { SEVIYELER, SeviyeRozeti, seviyeAdAnahtari, seviyeEtiketi, seviyeKod, seviyeMi } from '../components/Seviyeler'
import { getMistakeSummary } from '../hooks/defter'
import { BONUS_ID, claimDailyTask, gorevHataMetni, sessizHata } from '../hooks/gorevler'
import { hamMesaj, hataMesaji } from '../hooks/hata'
import { KOD_ONEKI } from '../hooks/kod'
import { getPerformance, yuzdeYaz } from '../hooks/performans'
import { useDil } from '../hooks/useDil'
import { useGorevler } from '../hooks/useGorevler'
import { useSes } from '../hooks/useSes'
import { useSession } from '../hooks/useSession'
import { etikettenAnahtar, rutbeAdi } from '../hooks/rutbe'
import { api } from '../lib/client'
import type { GlobalRow, MyStats, Seviye, TopicInfo } from '../types'
import '../styles/menu.css'

const K_SEVIYE = 'quizoraen.seviye' // açılıştaki seviye kartlarıyla ortak
const KOD_HARF = /[^ABCDEFGHJKLMNPQRSTUVWXYZ23456789]/g
const SORU_SAYISI = 10

function seviyeOku(): Seviye {
  // Açılıştan / Performansım'dan ?level=a2 ile gelindiyse o seviye seçili açılır
  try {
    const q = new URLSearchParams(window.location.search).get('level')
    if (seviyeMi(q)) {
      localStorage.setItem(K_SEVIYE, q)
      return q
    }
  } catch {
    /* yok say */
  }
  try {
    const s = localStorage.getItem(K_SEVIYE)
    return seviyeMi(s) ? s : 'a1'
  } catch {
    return 'a1'
  }
}

/**
 * ?topic=Past%20Simple ile gelindiyse o konu, ?topic=* ile Karışık seçili açılır (konular yüklenince
 * oynanabilir değilse seçim kalkar). Parametre yoksa Karışık seçili gelir. undefined = seçim yok, null = Karışık.
 */
function konuOku(): string | null | undefined {
  try {
    const q = new URLSearchParams(window.location.search).get('topic')
    if (q === null || q === '' || q === '*') return null
    return q
  } catch {
    return undefined
  }
}

/** Karışık: üç ok, birbirine geçen iki yol. */
function IkKaristir() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7h3.5c2.2 0 3.6 1 4.8 3l1.4 2.2c1.2 2 2.6 3 4.8 3H21" />
      <path d="M3 17h3.5c1.5 0 2.6-.5 3.5-1.4M14 8.4c.9-.9 2-1.4 3.5-1.4H21" />
      <path d="M18 4l3 3-3 3M18 14l3 3-3 3" />
    </svg>
  )
}

/** Kod: # işareti. */
function IkKod() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9h15M4 15h15M10 4 8 20M16 4l-2 16" />
    </svg>
  )
}

const azHareket = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/** "+30 XP" yazısını butondan hedefe uçurur (FLIP: ilk konum → son konum, transform ile). */
function xpUcur(kaynak: HTMLElement, hedef: Element | null, metin: string): Promise<void> {
  if (!hedef || azHareket()) return Promise.resolve()
  const a = kaynak.getBoundingClientRect()
  const b = hedef.getBoundingClientRect()
  if (!b.width) return Promise.resolve()
  const el = document.createElement('div')
  el.className = 'xp-ucan'
  el.textContent = metin
  el.style.left = `${a.left + a.width / 2}px`
  el.style.top = `${a.top + a.height / 2}px`
  document.body.appendChild(el)
  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const anim = el.animate(
    [
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 40}px)) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 0.2 },
    ],
    { duration: 750, easing: 'cubic-bezier(.4, 0, .2, 1)' },
  )
  return anim.finished.then(
    () => el.remove(),
    () => el.remove(),
  )
}

export default function Menu() {
  const git = useNavigate()
  const { profile, userId, loading } = useSession()
  const { t, sayi } = useDil()
  const [seviye, setSeviye] = useState<Seviye>(seviyeOku)
  /** undefined = henüz seçilmedi, null = Karışık, string = konu */
  const [konu, setKonu] = useState<string | null | undefined>(konuOku)
  const [konular, setKonular] = useState<TopicInfo[] | null>(null)
  const [konuHata, setKonuHata] = useState(false)
  const [konuDeneme, setKonuDeneme] = useState(0)
  const [kod, setKod] = useState('')
  const [stat, setStat] = useState<MyStats | null>(null)
  const [lider, setLider] = useState<GlobalRow[] | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [kuruluyor, setKuruluyor] = useState(false)
  const [araniyor, setAraniyor] = useState(false)
  // Sınıf yarışı (öğretmen): pencere, 2× seçeneği (varsayılan açık, PROJE §5)
  const [sinifAcik, setSinifAcik] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('sinif') === 'ac' // açılıştan "Sınıf yarışı başlat"
    } catch {
      return false
    }
  })
  const [sinifHiz, setSinifHiz] = useState(true)
  const [sinifKuruluyor, setSinifKuruluyor] = useState(false)
  const [sinifHata, setSinifHata] = useState<string | null>(null)
  const [defterSayi, setDefterSayi] = useState<number | null>(null)
  /** Konu → kendi doğruluk yüzdesi (o seviyede çözdüğü soru varsa). */
  const [dogruluk, setDogruluk] = useState<Record<string, number>>({})
  const gorev = useGorevler()
  const [panelAcik, setPanelAcik] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('gorevler') === 'ac'
    } catch {
      return false
    }
  })
  const [aliniyor, setAliniyor] = useState<string | null>(null)
  const [bantGorunur, setBantGorunur] = useState(false)
  const bantGozcu = useRef<IntersectionObserver | null>(null)
  const bantRef = useCallback((el: HTMLDivElement | null) => {
    bantGozcu.current?.disconnect()
    bantGozcu.current = null
    if (!el || !('IntersectionObserver' in window)) return
    const g = new IntersectionObserver(([e]) => setBantGorunur(e.isIntersecting), { threshold: 0.5 })
    g.observe(el)
    bantGozcu.current = g
  }, [])
  useEffect(() => () => bantGozcu.current?.disconnect(), [])
  const [kutlama, setKutlama] = useState(false)
  const [tost, setTost] = useState<string | null>(null)
  const [xpGoster, setXpGoster] = useState<number | null>(null)
  const [parla, setParla] = useState(0)
  const [rutbeAtladi, setRutbeAtladi] = useState<MyStats | null>(null)
  const xpHedef = useRef<HTMLSpanElement>(null)
  const yedekHedef = useRef<HTMLDivElement>(null)
  const ses = useSes()
  const { muzikModu } = ses
  useEffect(() => muzikModu('sakin'), [muzikModu])

  useEffect(() => {
    if (!loading && !profile) git('/profil', { replace: true })
  }, [loading, profile, git])

  // Seviyenin konuları (soru sayılarıyla). Gelen seçim artık oynanamıyorsa kaldırılır.
  useEffect(() => {
    let iptal = false
    setKonular(null)
    setKonuHata(false)
    api.getTopics(seviye).then(
      l => {
        if (iptal) return
        setKonular(l)
        const toplam = l.reduce((t, k) => t + k.questionCount, 0)
        const yedek = toplam >= SORU_SAYISI ? null : l.find(x => x.playable)?.topic
        setKonu(k => (typeof k === 'string' && l.some(x => x.topic === k && x.playable) ? k : yedek))
      },
      () => !iptal && setKonuHata(true),
    )
    return () => {
      iptal = true
    }
  }, [seviye, konuDeneme])

  useEffect(() => {
    let iptal = false
    setDogruluk({})
    getPerformance({ level: seviye, days: 365 }).then(
      p => {
        if (iptal) return
        const m: Record<string, number> = {}
        for (const k of p.byTopic) if (k.level === seviye && k.answered > 0) m[k.topic] = yuzdeYaz(k.accuracy)
        setDogruluk(m)
      },
      () => {},
    )
    return () => {
      iptal = true
    }
  }, [seviye])

  useEffect(() => {
    api.getMyStats().then(setStat, () => {})
    getMistakeSummary().then(s => setDefterSayi(s.total), () => {})
    return api.subscribeGlobalLeaderboard(setLider)
  }, [])

  // XP göstergesinde sayarak artış
  function xpSay(once: number, sonra: number) {
    if (azHareket()) {
      setXpGoster(sonra)
      return
    }
    const bas = performance.now()
    const adim = (t: number) => {
      const o = Math.min(1, (t - bas) / 700)
      setXpGoster(Math.round(once + (sonra - once) * (1 - (1 - o) ** 3)))
      if (o < 1) requestAnimationFrame(adim)
    }
    requestAnimationFrame(adim)
  }

  /** Ödül al: XP butondan rütbe göstergesine uçar, sayarak artar; rütbe atladıysa kutlama. */
  async function odulAl(id: string, kaynak: HTMLElement) {
    if (aliniyor) return
    setAliniyor(id)
    try {
      const r = await claimDailyTask(id)
      ses.efekt('isilti')
      const hedef = xpHedef.current?.getBoundingClientRect().width ? xpHedef.current : yedekHedef.current
      await xpUcur(kaynak, hedef, t('ortak.artiXp', { xp: r.xpGained }))
      setParla(n => n + 1)
      xpSay(r.newXp - r.xpGained, r.newXp)
      const yeni = await api.getMyStats().catch(() => null)
      // Gerçek backend henüz ödül XP'sini yazmıyorsa göstergede yeni XP kalsın
      setStat(s => (yeni && yeni.xp >= r.newXp ? yeni : s ? { ...s, xp: r.newXp } : s))
      if (r.tierAfter !== r.tierBefore) setRutbeAtladi(yeni ?? (stat ? { ...stat, rankLabel: r.tierAfter, rankKey: etikettenAnahtar(r.tierAfter) ?? stat.rankKey } : null))
      if (id === BONUS_ID) setKutlama(true)
    } catch (e) {
      const m = hamMesaj(e)
      if (!sessizHata(m)) setTost(gorevHataMetni(m))
      gorev.yenile()
    } finally {
      setAliniyor(null)
    }
  }

  const panelKapat = useCallback(() => {
    setPanelAcik(false)
    setKutlama(false)
  }, [])

  function kisayol(id: string) {
    setPanelAcik(false)
    if (id === 'notebook3') {
      git('/yanlislarim')
      return
    }
    // Sınıf yarışı görevi: menüdeki "Kodun var mı?" alanına kaydırıp odaklan
    if (id === 'class1') {
      window.setTimeout(() => {
        const alan = document.querySelector<HTMLInputElement>('.mn-sec-kod input')
        alan?.scrollIntoView({ block: 'center', behavior: azHareket() ? 'auto' : 'smooth' })
        alan?.focus({ preventScroll: true })
      }, 60)
      return
    }
    const hedef = id === 'quick1' ? '.mn-hk-bant' : id === 'friends2' ? '.mn-secenekler' : '.mn-konular'
    window.setTimeout(() => document.querySelector(hedef)?.scrollIntoView({ block: 'center', behavior: azHareket() ? 'auto' : 'smooth' }), 60)
  }

  useEffect(() => {
    if (!tost) return
    const t = window.setTimeout(() => setTost(null), 3500)
    return () => window.clearTimeout(t)
  }, [tost])
  useEffect(() => {
    if (!rutbeAtladi) return
    const t = window.setTimeout(() => setRutbeAtladi(null), 4200)
    return () => window.clearTimeout(t)
  }, [rutbeAtladi])

  function seviyeDegis(s: Seviye) {
    if (s === seviye) return
    setSeviye(s)
    setKonu(null) // yeni seviyede de Karışık seçili
    try {
      localStorage.setItem(K_SEVIYE, s)
    } catch {
      /* yok say */
    }
  }

  const secili = konu !== undefined
  const secim = { level: seviye, topic: konu ?? null }

  async function lobiKur() {
    if (!secili) return
    setKuruluyor(true)
    setHata(null)
    try {
      const { code } = await api.createGame(secim)
      git(`/lobi/${code}`)
    } catch (e) {
      setHata(hataMesaji(e))
      setKuruluyor(false)
    }
  }

  useEffect(() => {
    if (!sinifAcik) return
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && setSinifAcik(false)
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [sinifAcik])

  /** Öğretmen sınıf yarışı açar: kendisi oyuncu değildir, /sinif/:code projeksiyon ekranına gider. */
  async function sinifKur() {
    if (!secili || sinifKuruluyor) return
    setSinifKuruluyor(true)
    setSinifHata(null)
    try {
      const { code } = await api.createClassGame(secim, { speedupEnabled: sinifHiz })
      git(`/sinif/${code}`)
    } catch (e) {
      setSinifHata(hataMesaji(e))
      setSinifKuruluyor(false)
    }
  }

  /** Hemen Katıl: aynı seviye + konuda uygun herkese açık lobiye gir ya da yenisini aç. */
  async function hemenKatil() {
    if (!secili || araniyor) return
    setAraniyor(true)
    setHata(null)
    try {
      // Radar en az ~0,8 sn görünsün (anında geçişte ne olduğu anlaşılmıyor)
      const [{ code }] = await Promise.all([api.quickJoin(secim), new Promise(r => setTimeout(r, 800))])
      git(`/lobi/${code}`)
    } catch (e) {
      setHata(hataMesaji(e))
      setAraniyor(false)
    }
  }

  function katil() {
    if (kod.length !== 4) {
      setHata(t('menu.kodUzunluk'))
      return
    }
    git(`/join/${KOD_ONEKI}${kod}`)
  }

  if (loading || !profile) return <Yukleniyor />

  const toplamSoru = konular?.reduce((t, k) => t + k.questionCount, 0) ?? 0
  const karisikOynanir = toplamSoru >= SORU_SAYISI

  // Seçim özeti çipi (3. adım başlığının yanında, telefonda alt çubukta): "A2 · Past Simple · 10 soru"
  const ozet = secili ? (
    <>
      <span className="mn-ozet-rozet" aria-hidden="true">
        <SeviyeRozeti level={seviye} />
      </span>
      <span className="sr-only">{seviyeKod(seviye)} · </span>
      <span className="mn-ozet-metin">
        <span lang={konu ? 'en' : undefined}>{konu ?? t('konu.karisik')}</span>
        {' · '}
        {t('lobi.soruSayisi', { n: SORU_SAYISI })}
      </span>
    </>
  ) : null
  /** kart: kırmızı bandın sağındaki büyük beyaz "Rakip bul →" · değilse telefon çubuğundaki kırmızı "Hemen Katıl" */
  const hemenKatilDugme = (kart: boolean) => (
    <Button
      className={`hk-btn${kart ? ' mn-btn-beyaz' : ''}${araniyor ? ' araniyor' : ''}`}
      onClick={hemenKatil}
      disabled={!secili || kuruluyor}
      aria-busy={araniyor}
      blok={!kart}
      ikonSol={araniyor ? <span className="hk-mini" aria-hidden="true" /> : kart ? undefined : <IkSimsek />}
      ikonSag={kart && !araniyor ? <IkOk /> : undefined}
    >
      {t(araniyor ? (kart ? 'menu.araniyorKisa' : 'menu.rakipAraniyor') : kart ? 'menu.rakipBul' : 'menu.hemenKatil')}
    </Button>
  )

  return (
    <main className="sayfa mn-sayfa">
      <BaglantiBandi />
      <DevreHatlari kose="sol-ust" boyut={300} soluk />
      <DevreHatlari kose="sag-ust" boyut={300} soluk />
      <DevreHatlari kose="sol-alt" boyut={300} soluk />
      <DevreHatlari kose="sag-alt" boyut={300} soluk />
      {/* Marka motifi: logodaki E'nin üç çizgisi, sol ve sağ kenarın ortasında (≤1024px gizli) */}
      <HizCizgileri kose="sol-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <HizCizgileri kose="sag-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <div className="mn-ust-kap">
        <header className="ust-bar mn-ust">
          <div className="ust-sol">
            <GeriButonu onClick={() => git('/')} etiket={t('ortak.acilisaDon')} />
            <Logo className="mn-logo" />
            <Link to="/profil" className="ben-bar" aria-label={t('menu.profiliDuzenle')}>
              <Avatar avatarKey={profile.avatarKey} photoUrl={profile.photoUrl} ad={profile.displayName} boyut={36} ben />
              <div>
                <div className="ad">{profile.displayName}</div>
                <div className="ben-alt">{t('menu.profiliDuzenle')}</div>
              </div>
            </Link>
          </div>
          <div className="ust-sag">
            {stat && (
              <span key={parla} ref={xpHedef} className={`rank-cip${parla ? ' parla' : ''}`} aria-label={t('menu.rutbeAria', { rutbe: rutbeAdi(stat.rankLabel, stat.rankKey), xp: xpGoster ?? stat.xp })}>
                <KademeRozet rankKey={stat.rankKey} label={stat.rankLabel} />
                <span className="rc-etiket">{rutbeAdi(stat.rankLabel, stat.rankKey)} · </span>
                {t('ortak.xp', { xp: xpGoster ?? stat.xp })}
              </span>
            )}
            <DilAnahtari />
            <SesButonu />
          </div>
        </header>
      </div>
      <div className="icerik mn-icerik">
        <div className="mn-ust-kartlar">
          {stat && (
            <div className="kart ilerleme-kart" ref={yedekHedef}>
              <KademeRozet rankKey={stat.rankKey} boyut={36} label={stat.rankLabel} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
                  <span>{rutbeAdi(stat.rankLabel, stat.rankKey)}</span>
                  <span className="text-[color:var(--soluk)]">
                    {stat.nextRankLabel ? t('menu.sonrakiRutbe', { rutbe: rutbeAdi(stat.nextRankLabel), xp: stat.xpToNext ?? 0 }) : t('menu.enUstRutbe')}
                  </span>
                </div>
                <div className="xp-cubuk">
                  <i style={{ width: `${stat.progressPct}%` }} />
                </div>
              </div>
              <Link to="/performans" className="analiz-link">
                {t('menu.analizim')} <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
          <GorevKarti veri={gorev.veri} tamam={gorev.tamam} kalanMs={gorev.kalanMs} bekleyen={gorev.bekleyen} onAc={() => setPanelAcik(true)} />
        </div>

        <div className="mn-adimlar">
          <h1 className="sr-only">
            {t('menu.baslik1')} {t('menu.baslik2')}
          </h1>

          {/* 1 · Seviye */}
          <section className="mn-adim" aria-labelledby="mn-adim1">
            <h2 id="mn-adim1" className="mn-adim-bas">
              <span className="no" aria-hidden="true">1</span>
              {t('menu.adim1')}
            </h2>
            <div className="sinav-sec seviye-sec" role="tablist" aria-labelledby="mn-adim1">
              {SEVIYELER.map(s => (
                <button key={s} type="button" role="tab" className={`sv-${s}`} aria-selected={seviye === s} aria-label={`${seviyeKod(s)} · ${t(seviyeAdAnahtari(s))}`} onClick={() => seviyeDegis(s)}>
                  <b>{seviyeKod(s)}</b>
                  <span>{t(seviyeAdAnahtari(s))}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 2 · Konu */}
          <section className="mn-adim" aria-labelledby="mn-adim2">
            <h2 id="mn-adim2" className="mn-adim-bas">
              <span className="no" aria-hidden="true">2</span>
              {t('menu.adim2')}
            </h2>
            <div className={`kat-izgara mn-konular sv-${seviye}`} key={seviye} aria-busy={konular === null && !konuHata}>
              {konuHata ? (
                <div className="hata-kutu konu-hata" role="alert">
                  {t('ortak.yuklenemedi')}{' '}
                  <button type="button" className="underline" onClick={() => setKonuDeneme(n => n + 1)}>
                    {t('ortak.tekrarDene')}
                  </button>
                </div>
              ) : konular === null ? (
                Array.from({ length: 6 }, (_, i) => <span key={i} className="kat kat-iskelet" aria-hidden="true" />)
              ) : (
                <>
                  <button type="button" className={`kat karisik${karisikOynanir ? '' : ' yakinda'}`} aria-pressed={konu === null} disabled={!karisikOynanir} onClick={() => setKonu(null)}>
                    <span className="kat-ust">
                      <span className="kat-ikon">
                        <IkKaristir />
                      </span>
                      <b>{t('konu.karisik')}</b>
                    </span>
                    <span className="kat-alt">
                      <span className="kat-ad">{karisikOynanir ? t('konu.karisikAlt', { n: toplamSoru }) : t('konu.yakinda')}</span>
                    </span>
                  </button>
                  {konular.map(k => {
                    const d = k.playable ? dogruluk[k.topic] : undefined
                    return (
                      <button key={k.topic} type="button" className={`kat konu${k.playable ? '' : ' yakinda'}`} aria-pressed={konu === k.topic} disabled={!k.playable} onClick={() => setKonu(k.topic)}>
                        <b lang="en">{k.topic}</b>
                        <span className="kat-alt">
                          <span className="kat-ad">{k.playable ? t('konu.soruSayisi', { n: k.questionCount }) : t('konu.yakinda')}</span>
                          {d !== undefined && (
                            <span className="kat-yuzde" aria-label={t('menu.dogrulukAria', { n: d })}>
                              {t('menu.dogruluk', { n: d })}
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </>
              )}
            </div>
          </section>

          {/* 3 · Nasıl oynanır */}
          <section className="mn-adim" aria-labelledby="mn-adim3">
            <div className="mn-adim-ust">
              <h2 id="mn-adim3" className="mn-adim-bas">
                <span className="no" aria-hidden="true">3</span>
                {t('menu.adim3')}
              </h2>
              <p className="mn-ozet mn-ozet-cip" aria-live="polite">
                {ozet}
              </p>
            </div>
            <div className="mn-hk-bant" ref={bantRef}>
              <span className="mn-secenek-ikon" aria-hidden="true">
                <IkSimsek />
              </span>
              <div className="mn-hk-metin">
                <h3>{t('menu.hemenKatil')}</h3>
                <p>{t('menu.hemenKatilAlt')}</p>
              </div>
              {hemenKatilDugme(true)}
            </div>
            <div className="mn-secenekler">
              <div className="mn-secenek mn-sec-lacivert">
                <div className="mn-sec-bas">
                  <span className="mn-secenek-ikon" aria-hidden="true">
                    <IkArti />
                  </span>
                  <h3>{t('menu.lobiKur')}</h3>
                </div>
                <p>{t('menu.lobiKurKisa')}</p>
                <Button className="mn-btn-beyaz" onClick={lobiKur} disabled={!secili || kuruluyor || araniyor}>
                  {t(kuruluyor ? 'menu.kuruluyorKisa' : 'menu.kur')}
                </Button>
              </div>
              <form
                className="mn-secenek mn-sec-cerceve mn-sec-kod"
                onSubmit={e => {
                  e.preventDefault()
                  katil()
                }}
              >
                <div className="mn-sec-bas">
                  <span className="mn-secenek-ikon" aria-hidden="true">
                    <IkKod />
                  </span>
                  <h3>{t('menu.kodVarMi')}</h3>
                </div>
                <div className="katil-satir">
                  <label className="kod-giris">
                    <b>{KOD_ONEKI}</b>
                    <input
                      placeholder={t('menu.kodYerTutucu')}
                      maxLength={4}
                      aria-label={t('menu.lobiKodu')}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      enterKeyHint="go"
                      value={kod}
                      onChange={e => setKod(e.target.value.toUpperCase().replace(KOD_HARF, '').slice(0, 4))}
                    />
                  </label>
                  <Button type="submit" tur="iki" blok={false}>
                    {t('menu.katil')}
                  </Button>
                </div>
              </form>
              <div className="mn-secenek mn-sec-cerceve">
                <div className="mn-sec-bas">
                  <span className="mn-secenek-ikon" aria-hidden="true">
                    <IkKisiler boyut={22} />
                  </span>
                  <h3>{t('menu.sinifKisaBaslik')}</h3>
                </div>
                <p>{t('menu.sinifKisaAlt')}</p>
                <Button tur="iki" aria-haspopup="dialog" onClick={() => setSinifAcik(true)}>
                  {t('menu.baslat')}
                </Button>
              </div>
            </div>
            {hata && (
              <div className="hata-kutu" style={{ margin: 0 }} role="alert">
                {hata}
              </div>
            )}
          </section>
        </div>

        <div className="mn-kartlar">
          <Link to="/yanlislarim" className="defter-kart" aria-label={defterSayi ? t('menu.yanlislarimAria', { n: defterSayi }) : t('menu.yanlislarim')}>
            <span className="defter-ikon">
              <IkDefter />
            </span>
            <span className="defter-metin">
              <b>{t('menu.yanlislarim')}</b>
              <small>{defterSayi === null ? '…' : t(defterSayi === 0 ? 'menu.defterTemiz' : 'menu.tekrarCoz')}</small>
            </span>
            {defterSayi !== null && defterSayi > 0 && <span className="defter-rozet">{defterSayi}</span>}
            <span className="defter-ok" aria-hidden="true">›</span>
          </Link>
          <Link to="/performans" className="defter-kart perf-kart" aria-label={t('menu.performansAria')}>
            <span className="defter-ikon">
              <IkGrafik />
            </span>
            <span className="defter-metin">
              <b>{t('menu.performansim')}</b>
              <small>{t('menu.akilliAnaliz')}</small>
            </span>
            <span className="defter-ok" aria-hidden="true">›</span>
          </Link>
        </div>

        <div className="lider kart">
          <div className="kart-bant">
            <span className="kb-baslik"><span><span className="canli" />{t('menu.canliSiralama')}</span></span><span className="sag">{t('menu.tumZamanlar')}</span>
          </div>
          {lider === null ? (
            <div className="lider-bos">{t('ortak.yukleniyor')}</div>
          ) : lider.length === 0 ? (
            <div className="lider-bos">{t('menu.kimseYok')}</div>
          ) : (
            lider.map((r, i) => (
              <div key={r.userId} className={`lider-satir${r.userId === userId ? ' ben' : ''}`}>
                <span className="sira">{i + 1}</span>
                <Avatar avatarKey={r.avatarKey} photoUrl={r.photoUrl} ad={r.displayName} boyut={32} />
                <span className="ad">{r.userId === userId ? t('ortak.sen', { ad: r.displayName }) : r.displayName}</span>
                <KademeRozet rankKey={r.rankKey} label={r.rankLabel} />
                <span className="puan">
                  {sayi(r.xp)} <small>XP</small>
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Telefon (≤640px): seçim özeti + Hemen Katıl ekranın altına yapışık (safe-area uyumlu) */}
      <div className={`mn-alt-cubuk${bantGorunur ? ' bant-gorunur' : ''}`} aria-hidden={bantGorunur || undefined}>
        <p className="mn-ozet">{ozet ?? <span className="ipucu">{t('menu.konuSecIpucu')}</span>}</p>
        {hemenKatilDugme(false)}
      </div>
      {sinifAcik && (
        <div className="sinif-pencere" role="dialog" aria-modal="true" aria-labelledby="sinif-baslik">
          <button type="button" className="sp-perde" aria-label={t('ortak.kapat')} onClick={() => setSinifAcik(false)} />
          <div className="sp-kart kart">
            <div className="kart-bant">
              <span className="kb-baslik">
                <span id="sinif-baslik">{t('sinif.baslik')}</span>
              </span>
            </div>
            <div className="sp-govde">
              <p className="sp-alt">{t('sinif.aciklama')}</p>
              {secili ? (
                <Cip dolu>{seviyeEtiketi(seviye, konu ?? null, t('konu.karisik'))}</Cip>
              ) : (
                <p className="sp-uyari">{t('sinif.onceKonu')}</p>
              )}
              <div className="sp-satir">
                <span>
                  <b>{t('sinif.hizModu')}</b>
                  <small>{t('sinif.hizModuAlt')}</small>
                </span>
                <button type="button" role="switch" aria-checked={sinifHiz} aria-label={t('sinif.hizModu')} className={`anahtar${sinifHiz ? ' acik' : ''}`} onClick={() => setSinifHiz(h => !h)}>
                  <i />
                </button>
              </div>
              {sinifHata && <div className="hata-kutu" style={{ margin: 0 }} role="alert">{sinifHata}</div>}
              <Button onClick={sinifKur} disabled={!secili || sinifKuruluyor} ikonSol={<IkKisiler boyut={20} />}>
                {t(sinifKuruluyor ? 'sinif.aciliyor' : 'sinif.ac')}
              </Button>
              <Button tur="uc" onClick={() => setSinifAcik(false)}>
                {t('ortak.vazgec')}
              </Button>
            </div>
          </div>
        </div>
      )}
      {panelAcik && (
        <GorevPaneli
          veri={gorev.veri}
          hata={gorev.hata}
          kalanMs={gorev.kalanMs}
          aliniyor={aliniyor}
          kutlama={kutlama}
          onKapat={panelKapat}
          onAl={odulAl}
          onKisayol={kisayol}
          onYenile={gorev.yenile}
        />
      )}
      {rutbeAtladi && (
        <div className="rutbe-atladi rutbe-tost" role="status">
          <KademeRozet rankKey={rutbeAtladi.rankKey} boyut={48} label={rutbeAtladi.rankLabel} />
          <div>
            <b>{t('menu.rutbeAtladin')}</b>
            <span>{t('menu.yeniRutben', { rutbe: rutbeAdi(rutbeAtladi.rankLabel, rutbeAtladi.rankKey) })}</span>
          </div>
        </div>
      )}
      {tost && (
        <div className="df-tost" role="alert">
          <span>{tost}</span>
        </div>
      )}
    </main>
  )
}
