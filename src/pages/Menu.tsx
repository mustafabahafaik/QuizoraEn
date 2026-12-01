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
import { IkArti, IkDefter, IkGrafik, IkKisiler, IkSimsek } from '../components/Ikon'
import KademeRozet from '../components/KademeRozet'
import Logo, { GeriButonu } from '../components/Logo'
import SesButonu from '../components/SesButonu'
import { SEVIYELER, seviyeAdAnahtari, seviyeEtiketi, seviyeKod, seviyeMi } from '../components/Seviyeler'
import { getMistakeSummary } from '../hooks/defter'
import { BONUS_ID, claimDailyTask, gorevHataMetni, sessizHata } from '../hooks/gorevler'
import { hamMesaj, hataMesaji } from '../hooks/hata'
import { useDil } from '../hooks/useDil'
import { useGorevler } from '../hooks/useGorevler'
import { useSes } from '../hooks/useSes'
import { useSession } from '../hooks/useSession'
import { etikettenAnahtar, rutbeAdi } from '../hooks/rutbe'
import { api } from '../lib/client'
import type { GlobalRow, MyStats, Seviye, TopicInfo } from '../types'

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
 * oynanabilir değilse seçim kalkar). undefined = seçim yok, null = Karışık.
 */
function konuOku(): string | null | undefined {
  try {
    const q = new URLSearchParams(window.location.search).get('topic')
    if (q === null || q === '') return undefined
    return q === '*' ? null : q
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
  const gorev = useGorevler()
  const [panelAcik, setPanelAcik] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('gorevler') === 'ac'
    } catch {
      return false
    }
  })
  const [aliniyor, setAliniyor] = useState<string | null>(null)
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
        setKonu(k => (k === undefined ? k : k === null ? (toplam >= SORU_SAYISI ? null : undefined) : l.some(x => x.topic === k && x.playable) ? k : undefined))
      },
      () => !iptal && setKonuHata(true),
    )
    return () => {
      iptal = true
    }
  }, [seviye, konuDeneme])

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
    const hedef = id === 'quick1' ? '.hk-btn' : id === 'friends2' ? '.aksiyon' : '.kat-izgara'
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
    setKonu(undefined)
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
    git(`/join/QZ-${kod}`)
  }

  if (loading || !profile) return <Yukleniyor />

  const toplamSoru = konular?.reduce((t, k) => t + k.questionCount, 0) ?? 0
  const karisikOynanir = toplamSoru >= SORU_SAYISI

  return (
    <main className="sayfa mn-sayfa">
      <BaglantiBandi />
      <DevreHatlari kose="sol-ust" boyut={300} />
      <DevreHatlari kose="sag-ust" boyut={300} />
      <DevreHatlari kose="sol-alt" boyut={300} />
      <DevreHatlari kose="sag-alt" boyut={300} />
      {/* Marka motifi: logodaki E'nin üç çizgisi, sol ve sağ kenarın ortasında (≤1024px gizli) */}
      <HizCizgileri kose="sol-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <HizCizgileri kose="sag-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <div className="icerik">
        <header className="ust-bar">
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

        <div className="px-5" style={{ marginTop: 18 }}>
          <h1 className="baslik">
            {t('menu.baslik1')}{' '}
            <br />
            {t('menu.baslik2')}<em>.</em>
          </h1>
          <p className="alt-metin">{t('menu.altSeviye', { seviye: seviyeKod(seviye), ad: t(seviyeAdAnahtari(seviye)) })}</p>
        </div>

        <div className="sinav-sec seviye-sec" role="tablist" aria-label={t('acilis.seviyeSec')}>
          {SEVIYELER.map(s => (
            <button key={s} type="button" role="tab" className={`sv-${s}`} aria-selected={seviye === s} aria-label={`${seviyeKod(s)} · ${t(seviyeAdAnahtari(s))}`} onClick={() => seviyeDegis(s)}>
              <b>{seviyeKod(s)}</b>
              <span>{t(seviyeAdAnahtari(s))}</span>
            </button>
          ))}
        </div>

        <div className="kat-izgara konu-izgara" key={seviye} aria-busy={konular === null && !konuHata}>
          {konuHata ? (
            <div className="hata-kutu konu-hata" role="alert">
              {t('ortak.yuklenemedi')}{' '}
              <button type="button" className="underline" onClick={() => setKonuDeneme(n => n + 1)}>
                {t('ortak.tekrarDene')}
              </button>
            </div>
          ) : konular === null ? (
            Array.from({ length: 5 }, (_, i) => <span key={i} className={`kat kat-iskelet${i === 0 ? ' genis' : ''}`} aria-hidden="true" />)
          ) : (
            <>
              <button
                type="button"
                className="kat genis karisik"
                aria-pressed={konu === null}
                disabled={!karisikOynanir}
                onClick={() => setKonu(null)}
              >
                <span className="kat-ust">
                  <span className="kat-ikon">
                    <IkKaristir />
                  </span>
                  <b>{t('konu.karisik')}</b>
                </span>
                <span className="kat-ad">{karisikOynanir ? t('konu.karisikAlt', { n: toplamSoru }) : t('konu.yakinda')}</span>
              </button>
              {konular.map(k => (
                <button
                  key={k.topic}
                  type="button"
                  className={`kat konu${k.playable ? '' : ' yakinda'}`}
                  aria-pressed={konu === k.topic}
                  disabled={!k.playable}
                  onClick={() => setKonu(k.topic)}
                >
                  <b lang="en">{k.topic}</b>
                  <span className="kat-ad">{k.playable ? t('konu.soruSayisi', { n: k.questionCount }) : t('konu.yakinda')}</span>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="dagilim" aria-live="polite" key={`${seviye}|${konu === undefined ? '-' : (konu ?? '*')}`}>
          {secili ? (
            <>
              <Cip dolu>{seviyeEtiketi(seviye, konu ?? null, t('konu.karisik'))}</Cip>
              <Cip>{t('lobi.soruSayisi', { n: SORU_SAYISI })}</Cip>
            </>
          ) : (
            <span className="ipucu">{t('menu.konuSecIpucu')}</span>
          )}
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

        <div className="aksiyon">
          <Button
            className={`hk-btn${araniyor ? ' araniyor' : ''}`}
            onClick={hemenKatil}
            disabled={!secili || kuruluyor}
            aria-busy={araniyor}
            aria-describedby={secili ? undefined : 'hk-ipucu'}
            ikonSol={araniyor ? <span className="hk-mini" aria-hidden="true" /> : <IkSimsek />}
          >
            {t(araniyor ? 'menu.rakipAraniyor' : 'menu.hemenKatil')}
          </Button>
          {!secili && (
            <span id="hk-ipucu" className="hk-ipucu">
              {t('menu.onceAlanSec')}
            </span>
          )}
          <div className="ayrac" aria-hidden="true">
            <span>{t('menu.arkadaslarinla')}</span>
          </div>
          <Button onClick={lobiKur} disabled={!secili || kuruluyor || araniyor} ikonSol={<IkArti />}>
            {t(kuruluyor ? 'menu.lobiKuruluyor' : 'menu.lobiKur')}
          </Button>
          <form
            className="katil-satir"
            onSubmit={e => {
              e.preventDefault()
              katil()
            }}
          >
            <label className="kod-giris">
              <b>QZ-</b>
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
          </form>
          {hata && <div className="hata-kutu" style={{ margin: 0 }} role="alert">{hata}</div>}
          <button type="button" className="sinif-link" aria-haspopup="dialog" onClick={() => setSinifAcik(true)}>
            <IkKisiler boyut={18} />
            {t('sinif.menuDugme')} <span aria-hidden="true">→</span>
          </button>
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
