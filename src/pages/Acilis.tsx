import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DevreHatlari from '../components/DevreHatlari'
import HizCizgileri from '../components/HizCizgileri'
import { BaglantiBandi } from '../components/Durum'
import { IkOk } from '../components/Ikon'
import Avatar from '../components/Avatar'
import { UstBar } from '../components/Logo'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import type { Anahtar } from '../i18n'
import { useSession } from '../hooks/useSession'

// CEFR seviyesi (PROJE §3). types.ts'e `Seviye` gelince oradan alınacak.
type Seviye = 'a1' | 'a2' | 'b1' | 'b2'
const SEVIYELER: readonly Seviye[] = ['a1', 'a2', 'b1', 'b2']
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

/** Seçili kartın çerçevesi: soluk iz + etrafında dolaşan iki turuncu ışık. */
function Cerceve() {
  return (
    <svg className="lp-cerceve" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <rect className="iz" x="1" y="1" width="98" height="98" rx="13" />
      <rect className="isik" x="1" y="1" width="98" height="98" rx="13" pathLength={100} />
      <rect className="isik iki" x="1" y="1" width="98" height="98" rx="13" pathLength={100} />
    </svg>
  )
}

// Web'de altta ince şerit: "Nasıl oynanır" (mobilde gizli)
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const ADIMLAR: Array<{ metin: Anahtar; ikon: React.ReactNode }> = [
  { metin: 'acilis.adim1', ikon: <svg viewBox="0 0 24 24" {...P}><path d="M4 6h16M4 12h10M4 18h7" /></svg> },
  { metin: 'acilis.adim2', ikon: <svg viewBox="0 0 24 24" {...P}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" /></svg> },
  { metin: 'acilis.adim3', ikon: <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg> },
  { metin: 'acilis.adim4', ikon: <svg viewBox="0 0 24 24" {...P}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M8.5 13.5L12 11l3.5 2.5" /></svg> },
]

function seviyeOku(): Seviye | null {
  try {
    const s = localStorage.getItem(K_SEVIYE)
    return SEVIYELER.includes(s as Seviye) ? (s as Seviye) : null
  } catch {
    return null
  }
}

/** Açılış (W1), ilk ekran: başlık + A1–B2 seviye kartları + "… ile oyna". */
export default function Acilis() {
  const git = useNavigate()
  const { profile, loading } = useSession()
  const { efekt } = useSes()
  const { t } = useDil()
  const [seviye, setSeviye] = useState<Seviye>('a1') // varsayılan A1
  const [degisim, setDegisim] = useState(0) // seçim animasyonlarını yeniden oynatmak için
  const [yon, setYon] = useState<'sag' | 'sol' | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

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

  function oyna() {
    efekt('tik')
    try {
      localStorage.setItem(K_SEVIYE, seviye)
    } catch {
      /* yok say */
    }
    setBekliyor(true)
  }

  // Profil yoksa önce /profil (sonra seçili seviyeyle menü), varsa doğrudan menü.
  // Oturum hâlâ yükleniyorsa yüklenince yönlendirir. (?level=… PROJE §10; menü seviyeye geçince okuyacak.)
  useEffect(() => {
    if (!bekliyor || loading) return
    const menu = `/menu?level=${seviye}`
    git(profile ? menu : `/profil?sonra=${encodeURIComponent(menu)}`)
  }, [bekliyor, loading, profile, seviye, git])

  const ad = seviye.toUpperCase()

  return (
    <main className="sayfa lp-sayfa">
      <BaglantiBandi />
      <DevreHatlari kose="sol-ust" boyut={300} />
      <DevreHatlari kose="sag-ust" boyut={300} />
      <DevreHatlari kose="sol-alt" boyut={300} />
      <DevreHatlari kose="sag-alt" boyut={300} />
      {/* Marka motifi: logodaki E'nin üç çizgisi, sol ve sağ kenarın ortasında (≤1024px gizli) */}
      <HizCizgileri kose="sol-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <HizCizgileri kose="sag-kenar" ust="orta" boyut={120} kalin={6} ara={5} motif />
      <div className="lp-ust">
        <UstBar
          sag={
            profile && (
              <Link to="/menu" className="lp-menu-kisa" aria-label={t('acilis.menuyeGit')}>
                <Avatar avatarKey={profile.avatarKey} photoUrl={profile.photoUrl} ad={profile.displayName} boyut={28} ben />
                <span>{t('acilis.menuyeGit')}</span>
              </Link>
            )
          }
        />
      </div>
      <section className="lp-hero">
        <div className="lp-isik" aria-hidden="true" />
        <div className="lp-hero-ic">
          <div>
            <span className="etiket">{t('acilis.etiket')}</span>
            <h1>
              {t('acilis.baslik1')}
              <br />
              {t('acilis.baslik2')}<em>.</em>
            </h1>
            <p className="lp-alt">{t('acilis.alt')}</p>
            <button type="button" className="lp-ana-oyna lp-web-oyna" onClick={oyna} disabled={bekliyor}>
              <span>{t('acilis.hemenOyna')}</span>
              <IkOk />
            </button>
          </div>
          <div className="lp-secim">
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
            <button type="button" className="lp-ana-oyna lp-mobil-oyna" onClick={oyna} disabled={bekliyor}>
              <span>{t('acilis.ileOyna', { seviye: ad })}</span>
              <IkOk />
            </button>
          </div>
        </div>
      </section>
      <ol className="lp-adimlar-serit" aria-label={t('acilis.nasilOynanir')}>
        {ADIMLAR.map((a, i) => (
          <li key={a.metin}>
            <span className="lp-adim-ikon" aria-hidden="true">
              {a.ikon}
            </span>
            <span>
              <b>{i + 1}</b> {t(a.metin)}
            </span>
          </li>
        ))}
      </ol>
    </main>
  )
}
