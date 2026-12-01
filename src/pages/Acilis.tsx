import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DevreHatlari from '../components/DevreHatlari'
import HizCizgileri from '../components/HizCizgileri'
import { BaglantiBandi } from '../components/Durum'
import { IkKisiler, IkOk, IkOnay, IkGrafik, IkSimsekCizgi } from '../components/Ikon'
import Avatar from '../components/Avatar'
import Logo from '../components/Logo'
import DilAnahtari from '../components/DilAnahtari'
import SesButonu from '../components/SesButonu'
import { SeviyeRozeti, SEVIYELER } from '../components/Seviyeler'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import type { Anahtar } from '../i18n'
import type { Seviye } from '../types'
import { useSession } from '../hooks/useSession'
import { KOD_ONEKI } from '../hooks/kod'
import '../styles/acilis.css'

const K_SEVIYE = 'quizoraen.seviye'

// Kart içi lav damarı dokusu: a = ana damar (kenardan başlar), d = dallar. İki desen; B kartlarında aynalanır.
type Desen = 'bir' | 'iki'
const DAMAR: Record<Desen, Array<{ a: string; d: string[]; s: number; g: number }>> = {
  bir: [
    { a: 'M0 18C8 20 13 15 20 19S30 28 37 25', d: ['M20 19C22 13 26 9 29 3'], s: 3.2, g: 0 },
    { a: 'M10 100C12 91 7 85 14 78S24 71 29 63', d: ['M14 78C9 75 5 73 0 71'], s: 3.8, g: 1.1 },
    { a: 'M100 63C92 61 88 69 80 72S68 76 62 85', d: ['M80 72C84 79 88 86 91 93'], s: 3.4, g: 2.2 },
    { a: 'M76 0C76 8 82 12 86 18S93 26 100 29', d: [], s: 2.8, g: 0.6 },
  ],
  iki: [
    { a: 'M31 0C33 8 26 12 28 20S22 30 13 32', d: ['M28 20C34 22 39 19 44 25'], s: 3.4, g: 0.3 },
    { a: 'M100 40C94 43 90 37 84 41S77 50 71 47', d: ['M84 41C86 33 92 29 95 22'], s: 3.0, g: 1.5 },
    { a: 'M62 100C60 92 67 88 64 80S70 71 79 74', d: ['M64 80C58 82 54 78 49 84'], s: 3.6, g: 2.4 },
    { a: 'M0 82C6 80 10 86 18 84S26 76 33 80', d: ['M18 84C20 90 17 95 21 100'], s: 3.1, g: 0.9 },
  ],
}

const DESEN: Record<Seviye, { desen: Desen; ayna: boolean }> = {
  a1: { desen: 'bir', ayna: false },
  a2: { desen: 'iki', ayna: false },
  b1: { desen: 'bir', ayna: true },
  b2: { desen: 'iki', ayna: true },
}

function Damar({ s }: { s: Seviye }) {
  const { desen, ayna } = DESEN[s]
  return (
    <span className="lp-damar" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={ayna ? { transform: 'scaleX(-1)' } : undefined}>
        {DAMAR[desen].map((v, i) => (
          <g key={i}>
            <path className="d" pathLength={100} d={v.a} />
            <path className="d kalin" pathLength={100} d={v.a} />
            {v.d.map(d => (
              <path key={d} className="d dal" pathLength={100} d={d} />
            ))}
            <path className="isik" pathLength={100} d={v.a} style={{ '--s': `${v.s}s`, '--g': `${v.g}s` } as React.CSSProperties} />
          </g>
        ))}
      </svg>
    </span>
  )
}

/** Seçili kartın çerçevesi: soluk iz + etrafında dolaşan iki ışık. */
function Cerceve() {
  return (
    <svg className="lp-cerceve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <rect className="iz" x="1" y="1" width="98" height="98" rx="13" />
      <rect className="isik" x="1" y="1" width="98" height="98" rx="13" pathLength={100} />
      <rect className="isik iki" x="1" y="1" width="98" height="98" rx="13" pathLength={100} />
    </svg>
  )
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ADIMLAR: Array<{ baslik: Anahtar; alt: Anahtar; ikon: ReactNode }> = [
  { baslik: 'acilis.adim1', alt: 'acilis.adim1Alt', ikon: <svg viewBox="0 0 24 24" {...P}><path d="M4 6h16M4 12h10M4 18h7" /></svg> },
  { baslik: 'acilis.adim2', alt: 'acilis.adim2Alt', ikon: <svg viewBox="0 0 24 24" {...P}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" /></svg> },
  { baslik: 'acilis.adim3', alt: 'acilis.adim3Alt', ikon: <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg> },
  { baslik: 'acilis.adim4', alt: 'acilis.adim4Alt', ikon: <svg viewBox="0 0 24 24" {...P}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M8.5 13.5L12 11l3.5 2.5" /></svg> },
]

const SINIF_MADDELER: Array<{ metin: Anahtar; ikon: ReactNode }> = [
  { metin: 'acilis.sinifMadde1', ikon: <IkSimsekCizgi boyut={22} /> },
  { metin: 'acilis.sinifMadde2', ikon: <IkKisiler boyut={22} /> },
  { metin: 'acilis.sinifMadde3', ikon: <IkGrafik boyut={22} /> },
]

// Örnek konular (mock veri, PROJE §3): konu adları her dilde İngilizce gösterilir
const KONULAR: Record<Seviye, string[]> = {
  a1: ['to be', 'Present Simple', 'Vocabulary: Food', 'can / can’t'],
  a2: ['Past Simple', 'Comparatives & Superlatives', 'Vocabulary: Travel', 'going to'],
  b1: ['Present Perfect', 'First & Second Conditional', 'Phrasal Verbs', 'Passive (Present / Past)'],
  b2: ['Third Conditional', 'Reported Speech', 'Collocations', 'wish / if only'],
}

const BOLUMLER: Array<{ id: string; metin: Anahtar }> = [
  { id: 'nasil', metin: 'acilis.nasilOynanir' },
  { id: 'sinif', metin: 'acilis.navSinif' },
  { id: 'seviyeler', metin: 'acilis.navSeviyeler' },
]

/** Sınıf modu görseli için sabit, QR'a benzeyen 21×21 desen (gerçek kod değil; yalnız süs). */
function OrnekQr() {
  const n = 21
  const bulucu = (x: number, y: number) => {
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const dx = x - ox
      const dy = y - oy
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) return { ic: true, dolu: dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) }
    }
    return { ic: false, dolu: false }
  }
  const kareler: ReactNode[] = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const b = bulucu(x, y)
      const dolu = b.ic ? b.dolu : (x * 7 + y * 13 + x * y * 3) % 5 < 2 && !(x < 8 && y < 8) && !(x > n - 9 && y < 8) && !(x < 8 && y > n - 9)
      if (dolu) kareler.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" />)
    }
  return (
    <svg className="ac-qr" viewBox="-1 -1 23 23" aria-hidden="true">
      {kareler}
    </svg>
  )
}

const ORNEK_OGRENCI = ['avatar-3', 'avatar-7', 'avatar-12', 'avatar-5', 'avatar-18', 'avatar-9', 'avatar-21', 'avatar-14']
const ORNEK_SIRA = [
  { avatar: 'avatar-7', puan: 1840, oran: 100 },
  { avatar: 'avatar-12', puan: 1620, oran: 88 },
  { avatar: 'avatar-3', puan: 1395, oran: 76 },
]

function seviyeOku(): Seviye | null {
  try {
    const s = localStorage.getItem(K_SEVIYE)
    return SEVIYELER.includes(s as Seviye) ? (s as Seviye) : null
  } catch {
    return null
  }
}

const azHareket = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Açılış (W1): web sitesi düzeni. Üst menü, kırmızı giriş alanı (seviye seçimi), bölümler, kapanış bandı, alt bilgi. */
export default function Acilis() {
  const git = useNavigate()
  const { profile, loading } = useSession()
  const { efekt } = useSes()
  const { t, sayi } = useDil()
  const [seviye, setSeviye] = useState<Seviye>('a1') // varsayılan A1
  const [degisim, setDegisim] = useState(0) // seçim animasyonlarını yeniden oynatmak için
  const [yon, setYon] = useState<'sag' | 'sol' | null>(null)
  const [hedef, setHedef] = useState<'oyna' | 'sinif' | null>(null)
  const [menuAcik, setMenuAcik] = useState(false)
  const kok = useRef<HTMLElement>(null)

  // Önceki ziyarette seçilen seviyeyi hatırla
  useEffect(() => {
    const s = seviyeOku()
    if (s) setSeviye(s)
  }, [])

  function sec(s: Seviye) {
    if (s === seviye) return
    efekt('tik')
    setYon(SEVIYELER.indexOf(s) > SEVIYELER.indexOf(seviye) ? 'sag' : 'sol')
    setSeviye(s)
    setDegisim(d => d + 1)
  }

  function basla(ne: 'oyna' | 'sinif', s: Seviye = seviye) {
    efekt('tik')
    setSeviye(s)
    try {
      localStorage.setItem(K_SEVIYE, s)
    } catch {
      /* yok say */
    }
    setHedef(ne)
  }

  // Profil yoksa önce /profil (sonra seçili seviyeyle menü), varsa doğrudan menü. Oturum yükleniyorsa yüklenince yönlendirir.
  // "Sınıf yarışı başlat": menü Karışık konu seçili ve sınıf penceresi açık gelir (?sinif=ac).
  useEffect(() => {
    if (!hedef || loading) return
    const menu = hedef === 'sinif' ? `/menu?level=${seviye}&topic=*&sinif=ac` : `/menu?level=${seviye}`
    git(profile ? menu : `/profil?sonra=${encodeURIComponent(menu)}`)
  }, [hedef, loading, profile, seviye, git])

  // Dar ekran menüsü: Escape ile kapanır
  useEffect(() => {
    if (!menuAcik) return
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && setMenuAcik(false)
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [menuAcik])

  // Bölümler görünür alana girerken belirir (hareket azaltma açıksa CSS hemen gösterir)
  useEffect(() => {
    const ogeler = kok.current?.querySelectorAll<HTMLElement>('.ac-belir') ?? []
    if (!('IntersectionObserver' in window)) {
      ogeler.forEach(o => o.classList.add('gorundu'))
      return
    }
    const gozcu = new IntersectionObserver(
      girdiler => {
        for (const g of girdiler)
          if (g.isIntersecting) {
            g.target.classList.add('gorundu')
            gozcu.unobserve(g.target)
          }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )
    ogeler.forEach(o => gozcu.observe(o))
    return () => gozcu.disconnect()
  }, [])

  function bolumeGit(e: MouseEvent<HTMLAnchorElement>, id: string) {
    e.preventDefault()
    setMenuAcik(false)
    document.getElementById(id)?.scrollIntoView({ behavior: azHareket() ? 'auto' : 'smooth', block: 'start' })
  }

  const bekliyor = hedef !== null

  const bolumBaglantilari = BOLUMLER.map(b => (
    <a key={b.id} href={`#${b.id}`} onClick={e => bolumeGit(e, b.id)}>
      {t(b.metin)}
    </a>
  ))

  return (
    <main ref={kok} className="sayfa ac-sayfa">
      <BaglantiBandi />

      {/* ---------- Üst menü ---------- */}
      <header className="ac-ust">
        <div className="ac-kap ac-ust-ic">
          <Logo />
          <nav id="ac-nav" className={`ac-nav${menuAcik ? ' acik' : ''}`} aria-label={t('acilis.altBilgiBolumler')}>
            {bolumBaglantilari}
            {profile && (
              <Link to="/menu" className="ac-nav-menu">
                {t('acilis.menuyeGit')}
              </Link>
            )}
          </nav>
          <div className="ac-ust-sag">
            {profile && (
              <Link to="/menu" className="lp-menu-kisa" aria-label={t('acilis.menuyeGit')}>
                <Avatar avatarKey={profile.avatarKey} photoUrl={profile.photoUrl} ad={profile.displayName} boyut={28} ben />
                <span>{t('acilis.menuyeGit')}</span>
              </Link>
            )}
            <DilAnahtari />
            <SesButonu />
            <button
              type="button"
              className="ac-hamburger"
              aria-expanded={menuAcik}
              aria-controls="ac-nav"
              aria-label={t(menuAcik ? 'acilis.menuKapat' : 'acilis.menuAc')}
              onClick={() => setMenuAcik(a => !a)}
            >
              <svg viewBox="0 0 24 24" {...P} strokeWidth={2.4} aria-hidden="true">
                {menuAcik ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* ---------- Giriş alanı (kırmızı) ---------- */}
      <section className="ac-hero" aria-labelledby="ac-baslik">
        <DevreHatlari kose="sol-ust" boyut={300} />
        <DevreHatlari kose="sag-ust" boyut={300} />
        <DevreHatlari kose="sol-alt" boyut={300} />
        <DevreHatlari kose="sag-alt" boyut={300} />
        {/* Marka motifi: logodaki E'nin üç çizgisi (≤1024px gizli) */}
        <HizCizgileri kose="sol-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
        <HizCizgileri kose="sag-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
        <div className="ac-kap">
          <div className="ac-hero-ic">
            <div className="ac-hero-metin">
              <span className="ac-etiket">{t('acilis.etiket')}</span>
              <h1 id="ac-baslik">
                {t('acilis.baslik1')}
                <br />
                {t('acilis.baslik2')}
                <em>.</em>
              </h1>
              <p className="ac-alt">{t('acilis.alt')}</p>
              <div className="ac-hero-btn">
                <button type="button" className="ac-btn ac-btn-beyaz" onClick={() => basla('oyna')} disabled={bekliyor}>
                  <span>{t('acilis.hemenOyna')}</span>
                  <IkOk />
                </button>
                <button type="button" className="ac-btn ac-btn-cerceve" onClick={() => basla('sinif')} disabled={bekliyor}>
                  <span>{t('acilis.sinifBaslat')}</span>
                </button>
              </div>
            </div>
            <div className="ac-secim">
              <div className="lp-sinav lp-seviyeler" role="tablist" aria-label={t('acilis.seviyeSec')}>
                {SEVIYELER.map(s => (
                  <button
                    key={degisim && seviye === s ? `${s}-${degisim}` : s}
                    type="button"
                    role="tab"
                    aria-selected={seviye === s}
                    aria-label={`${s.toUpperCase()} · ${t(`seviye.${s}`)}`}
                    className={`lp-s lp-${s}${seviye === s && degisim ? ' zipla2 dol' : ''}`}
                    onClick={() => sec(s)}
                  >
                    <Damar s={s} />
                    <Cerceve />
                    <b>{s.toUpperCase()}</b>
                  </button>
                ))}
                <span key={`g${degisim}`} className={`lp-gecis${yon ? ` ${yon}` : ''}`} aria-hidden="true">
                  <i />
                </span>
              </div>
              <p className="lp-dersler">
                <span>{t('acilis.seviyeAraligi')}</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Nasıl oynanır ---------- */}
      <section id="nasil" className="ac-bolum" aria-labelledby="ac-nasil-baslik">
        <div className="ac-kap">
          <header className="ac-bolum-bas ac-belir">
            <h2 id="ac-nasil-baslik">{t('acilis.nasilOynanir')}</h2>
            <p>{t('acilis.nasilAlt')}</p>
          </header>
          <ol className="ac-adimlar">
            {ADIMLAR.map((a, i) => (
              <li key={a.baslik} className="ac-adim ac-belir" style={{ '--sira': i } as React.CSSProperties}>
                <span className="ac-adim-ikon" aria-hidden="true">
                  {a.ikon}
                </span>
                <span className="ac-adim-no" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{t(a.baslik)}</h3>
                <p>{t(a.alt)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Sınıf modu ---------- */}
      <section id="sinif" className="ac-bolum ac-sinif" aria-labelledby="ac-sinif-baslik">
        <div className="ac-kap ac-sinif-ic">
          <div className="ac-sinif-metin ac-belir">
            <span className="ac-ust-etiket">{t('acilis.navSinif')}</span>
            <h2 id="ac-sinif-baslik">{t('acilis.sinifBaslik')}</h2>
            <p className="ac-bolum-alt">{t('acilis.sinifAlt')}</p>
            <ul className="ac-maddeler">
              {SINIF_MADDELER.map(m => (
                <li key={m.metin}>
                  <span className="ac-madde-ikon" aria-hidden="true">
                    {m.ikon}
                  </span>
                  {t(m.metin)}
                </li>
              ))}
            </ul>
            <button type="button" className="ac-btn ac-btn-kirmizi" onClick={() => basla('sinif')} disabled={bekliyor}>
              <span>{t('acilis.sinifBaslat')}</span>
              <IkOk />
            </button>
          </div>

          {/* Öğretmen ekranı örneği (yalnız görsel) */}
          <figure className="ac-ekran ac-belir" role="img" aria-label={t('acilis.sinifGorselAria')}>
            <div className="ac-ekran-cubuk" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="ac-ekran-ic" aria-hidden="true">
              <div className="ac-ekran-qr">
                <OrnekQr />
                <span className="ac-ekran-kod-etiket">{t('acilis.sinifOrnekKod')}</span>
                <b className="ac-ekran-kod">{KOD_ONEKI}7K4M</b>
              </div>
              <div className="ac-ekran-yan">
                <span className="ac-ekran-etiket">
                  {t('acilis.sinifOrnekKatilan')} <b>{sayi(24)}</b>
                </span>
                <div className="ac-ekran-avatarlar">
                  {ORNEK_OGRENCI.map(a => (
                    <Avatar key={a} avatarKey={a} photoUrl={null} boyut={40} />
                  ))}
                  <span className="ac-ekran-fazla">+16</span>
                </div>
                <span className="ac-ekran-etiket">{t('acilis.sinifOrnekSira')}</span>
                <ol className="ac-ekran-sira">
                  {ORNEK_SIRA.map((r, i) => (
                    <li key={r.avatar}>
                      <span className="no">{i + 1}</span>
                      <Avatar avatarKey={r.avatar} photoUrl={null} boyut={30} />
                      <span className="cubuk">
                        <i style={{ width: `${r.oran}%` }} />
                      </span>
                      <b>{sayi(r.puan)}</b>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </figure>
        </div>
      </section>

      {/* ---------- Seviyeler ve konular ---------- */}
      <section id="seviyeler" className="ac-bolum" aria-labelledby="ac-sv-baslik">
        <div className="ac-kap">
          <header className="ac-bolum-bas ac-belir">
            <h2 id="ac-sv-baslik">{t('acilis.seviyelerBaslik')}</h2>
            <p>{t('acilis.seviyelerAlt')}</p>
          </header>
          <ul className="ac-sv-kartlar">
            {SEVIYELER.map((s, i) => (
              <li key={s} className={`ac-sv-kart ac-sv-${s} ac-belir`} style={{ '--sira': i } as React.CSSProperties}>
                <div className="ac-sv-bas">
                  <SeviyeRozeti level={s} buyuk />
                  <h3>{t(`seviye.${s}`)}</h3>
                </div>
                <ul className="ac-sv-konular">
                  {KONULAR[s].map(k => (
                    <li key={k} lang="en">
                      <IkOnay boyut={18} />
                      {k}
                    </li>
                  ))}
                </ul>
                <button type="button" className="ac-sv-oyna" onClick={() => basla('oyna', s)} disabled={bekliyor}>
                  <span>{t('acilis.ileOyna', { seviye: s.toUpperCase() })}</span>
                  <IkOk />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Kapanış bandı ---------- */}
      <section className="ac-kapanis" aria-labelledby="ac-hazir">
        <div className="ac-kap ac-kapanis-ic ac-belir">
          <div>
            <h2 id="ac-hazir">{t('acilis.hazirMisin')}</h2>
            <p>{t('acilis.hazirAlt')}</p>
          </div>
          <button type="button" className="ac-btn ac-btn-beyaz" onClick={() => basla('oyna')} disabled={bekliyor}>
            <span>{t('acilis.hemenOyna')}</span>
            <IkOk />
          </button>
        </div>
      </section>

      {/* ---------- Alt bilgi ---------- */}
      <footer className="ac-alt-bilgi">
        <div className="ac-kap ac-alt-ic">
          <div className="ac-alt-marka">
            <Logo />
            <p>{t('acilis.altBilgiTanim')}</p>
          </div>
          <nav className="ac-alt-nav" aria-label={t('acilis.altBilgiBolumler')}>
            <h2>{t('acilis.altBilgiBolumler')}</h2>
            {bolumBaglantilari}
          </nav>
          <div className="ac-alt-dil">
            <DilAnahtari />
          </div>
        </div>
        <div className="ac-kap ac-alt-son">
          <span>{t('acilis.telif')}</span>
          <span>{t('acilis.altyapi')}</span>
        </div>
      </footer>
    </main>
  )
}
