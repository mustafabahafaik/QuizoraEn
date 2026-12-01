import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import CalismaPaneli, { DefterTemiz } from '../components/CalismaPaneli'
import HizCizgileri from '../components/HizCizgileri'
import { IkCarpi, IkDefter, IkGeri } from '../components/Ikon'
import SesButonu from '../components/SesButonu'
import { SEVIYELER, SeviyeRozeti, seviyeAdAnahtari, seviyeKod, seviyeMi } from '../components/Seviyeler'
import {
  getMistakeSummary,
  getMistakes,
  neZaman,
  removeMistake,
  tekrarSec,
  type MistakeItem,
  type MistakeSummary,
} from '../hooks/defter'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import { useWeb } from '../hooks/useWeb'
import type { Seviye } from '../types'

const K_SEVIYE = 'quizoraen.seviye'
const GERI_AL_MS = 4000
const KAYDIR_ESIK = 90

function seviyeOku(): Seviye {
  try {
    const s = localStorage.getItem(K_SEVIYE)
    return seviyeMi(s) ? s : 'a1'
  } catch {
    return 'a1'
  }
}

/** Kutusuz satır; sola kaydırınca "Defterden çıkar". */
function DefterSatir({ m, aktif, onAc, onCikar }: { m: MistakeItem; aktif: boolean; onAc: () => void; onCikar: () => void }) {
  const [dx, setDx] = useState(0)
  const bas = useRef<{ x: number; y: number; yatay: boolean | null } | null>(null)
  const kaydi = useRef(false)
  const { t } = useDil()

  return (
    <li className={`df-satir-kap${dx < 0 ? ' kayiyor' : ''}`}>
      <div className={`df-arka${dx <= -KAYDIR_ESIK ? ' hazir' : ''}`} aria-hidden="true">
        <IkCarpi boyut={18} />
        {t('defter.cikar')}
      </div>
      <button
        type="button"
        className={`df-satir${aktif ? ' aktif' : ''}`}
        style={dx ? { transform: `translateX(${dx}px)`, transition: 'none' } : undefined}
        onPointerDown={e => {
          bas.current = { x: e.clientX, y: e.clientY, yatay: null }
          kaydi.current = false
        }}
        onPointerMove={e => {
          const b = bas.current
          if (!b) return
          const ddx = e.clientX - b.x
          const ddy = e.clientY - b.y
          if (b.yatay === null && Math.hypot(ddx, ddy) > 8) b.yatay = Math.abs(ddx) > Math.abs(ddy) * 1.2
          if (b.yatay) {
            kaydi.current = true
            setDx(Math.max(-160, Math.min(0, ddx)))
          }
        }}
        onPointerUp={() => {
          if (bas.current?.yatay && dx <= -KAYDIR_ESIK) onCikar()
          bas.current = null
          setDx(0)
        }}
        onPointerCancel={() => {
          bas.current = null
          setDx(0)
        }}
        onClick={() => {
          if (kaydi.current) {
            kaydi.current = false
            return
          }
          onAc()
        }}
      >
        <span className="df-satir-ust">
          <span className="soru-etiket">
            <SeviyeRozeti level={m.level} />
            <span className="ders-cip" lang="en">{m.topic}</span>
          </span>
          <span className={`df-cevap ${m.lastAnswer ? 'y' : 'b'}`}>{m.lastAnswer ? t('defter.senin', { sik: m.lastAnswer }) : t('defter.bos')}</span>
        </span>
        <span className="df-metin">{m.text}</span>
        <small className="df-alt">
          {t('defter.kezYanlis', { n: m.wrongCount })} · {neZaman(m.lastWrongAt)}
        </small>
      </button>
      <button type="button" className="df-sil" aria-label={t('defter.cikar')} onClick={onCikar}>
        <IkCarpi boyut={16} />
      </button>
    </li>
  )
}

export default function Yanlislarim() {
  const git = useNavigate()
  const web = useWeb()
  const { muzikModu } = useSes()
  useEffect(() => muzikModu('sakin'), [muzikModu])
  const { t } = useDil()

  const [ozet, setOzet] = useState<MistakeSummary | null>(null)
  const [liste, setListe] = useState<MistakeItem[] | null>(null)
  const [hata, setHata] = useState(false)
  const [yenile, setYenile] = useState(0)
  const [seviye, setSeviye] = useState<Seviye>(seviyeOku)
  const [konu, setKonu] = useState<string | null>(null)
  const [oturum, setOturum] = useState<{ sorular: MistakeItem[]; tur: number } | null>(null)
  const [gizli, setGizli] = useState<Set<string>>(() => new Set())
  const [tost, setTost] = useState<MistakeItem | null>(null)
  const bekleyen = useRef<{ id: string; t: number } | null>(null)
  const seviyeAyarli = useRef(false)

  // Veri (ilk yükleme iskelet; yenilemede eski liste kalır, titreme olmaz)
  useEffect(() => {
    let iptal = false
    setHata(false)
    Promise.all([getMistakeSummary(), getMistakes()]).then(
      ([o, l]) => {
        if (iptal) return
        setOzet(o)
        setListe(l)
      },
      () => !iptal && setHata(true),
    )
    return () => {
      iptal = true
    }
  }, [yenile])

  // Seçili seviyede hiç soru yoksa ama başka seviyede varsa ilk açılışta oraya geç
  useEffect(() => {
    if (!liste || seviyeAyarli.current) return
    seviyeAyarli.current = true
    if (liste.some(m => m.level === seviye)) return
    const dolu = SEVIYELER.find(s => liste.some(m => m.level === s))
    if (dolu) setSeviye(dolu)
  }, [liste, seviye])

  // Kaydırıp çıkarılan: 4 sn içinde "Geri al" yoksa kalıcı sil. Sayfadan çıkılırsa hemen sil.
  function bekleyeniBitir() {
    const b = bekleyen.current
    if (!b) return
    window.clearTimeout(b.t)
    bekleyen.current = null
    removeMistake(b.id).then(
      () => setYenile(y => y + 1),
      () => {},
    )
  }
  useEffect(() => () => bekleyeniBitir(), [])

  function cikar(m: MistakeItem) {
    bekleyeniBitir()
    setGizli(g => new Set(g).add(m.questionId))
    setTost(m)
    const t = window.setTimeout(() => {
      bekleyeniBitir()
      setTost(null)
    }, GERI_AL_MS)
    bekleyen.current = { id: m.questionId, t }
  }
  function geriAl() {
    const b = bekleyen.current
    if (b) window.clearTimeout(b.t)
    bekleyen.current = null
    if (tost)
      setGizli(g => {
        const y = new Set(g)
        y.delete(tost.questionId)
        return y
      })
    setTost(null)
  }

  const gorunur = useMemo(() => (liste ?? []).filter(m => !gizli.has(m.questionId)), [liste, gizli])
  const seviyeSayi = useMemo(() => {
    const s: Record<Seviye, number> = { a1: 0, a2: 0, b1: 0, b2: 0 }
    for (const m of gorunur) s[m.level]++
    return s
  }, [gorunur])
  const konular = useMemo(() => {
    const s = new Map<string, number>()
    for (const m of gorunur) if (m.level === seviye) s.set(m.topic, (s.get(m.topic) ?? 0) + 1)
    return [...s.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
  }, [gorunur, seviye])
  const filtreli = useMemo(() => gorunur.filter(m => m.level === seviye && (!konu || m.topic === konu)), [gorunur, seviye, konu])

  // Seçili konu boşaldıysa "Tümü"ne dön
  useEffect(() => {
    if (konu && !konular.some(([k]) => k === konu)) setKonu(null)
  }, [konu, konular])

  function seviyeDegis(s: Seviye) {
    setSeviye(s)
    setKonu(null)
    try {
      localStorage.setItem(K_SEVIYE, s)
    } catch {
      /* yok say */
    }
  }

  function baslat(sorular: MistakeItem[]) {
    if (!sorular.length) return
    if (web) setOturum({ sorular, tur: Date.now() })
    else git('/yanlislarim/coz', { state: { sorular } })
  }

  const tekrarAdet = Math.min(10, filtreli.length)
  const toplam = gorunur.length
  const cozulen = ozet?.resolvedTotal ?? 0
  const bos = liste !== null && toplam === 0

  return (
    <main className="sayfa df-sayfa">
      <HizCizgileri kose="sag-kenar" ust={260} boyut={200} soluk />
      <div className="icerik">
        <header className="ust-bar">
          <button type="button" className="geri-btn" aria-label={t('ortak.anaMenuyeDon')} onClick={() => git('/menu')}>
            <IkGeri />
          </button>
          <div className="ust-sag">
            <SesButonu />
          </div>
        </header>

        <div className="df-sol">
          <div className="px-5">
            <h1 className="baslik">
              {t('defter.baslik')}<em>.</em>
            </h1>
            <p className="alt-metin df-ozet">
              {liste === null
                ? ' '
                : bos
                  ? cozulen
                    ? t('defter.cozuldu', { n: cozulen })
                    : t('defter.henuzYok')
                  : `${t('defter.bekliyor', { n: toplam })}${cozulen ? ` · ${t('defter.cozuldu', { n: cozulen })}` : ''}`}
            </p>
          </div>

          {hata ? (
            <div className="hata-kutu" role="alert">
              {t('ortak.yuklenemedi')}{' '}
              <button type="button" className="underline" onClick={() => setYenile(y => y + 1)}>
                {t('ortak.tekrarDene')}
              </button>
            </div>
          ) : bos ? (
            <DefterTemiz onDon={() => git('/menu')} />
          ) : (
            <>
              <div className="sinav-sec seviye-sec df-sinav" role="tablist" aria-label={t('acilis.seviyeSec')}>
                {SEVIYELER.map(s => (
                  <button key={s} type="button" role="tab" className={`sv-${s}`} aria-selected={seviye === s} aria-label={`${seviyeKod(s)} · ${t(seviyeAdAnahtari(s))}`} onClick={() => seviyeDegis(s)}>
                    <b>{seviyeKod(s)}</b>
                    <span>{liste ? t('defter.soruSayisi', { n: seviyeSayi[s] }) : '…'}</span>
                  </button>
                ))}
              </div>

              <div className="df-cipler" role="tablist" aria-label={t('defter.konu')}>
                <button type="button" role="tab" aria-selected={konu === null} className="df-cip" onClick={() => setKonu(null)}>
                  {t('defter.tumu')} <b>{seviyeSayi[seviye]}</b>
                </button>
                {konular.map(([k, n]) => (
                  <button key={k} type="button" role="tab" aria-selected={konu === k} className="df-cip" lang="en" onClick={() => setKonu(k)}>
                    {k} <b>{n}</b>
                  </button>
                ))}
              </div>

              <div className="df-aksiyon">
                <Button onClick={() => baslat(tekrarSec(filtreli))} disabled={!tekrarAdet} ikonSol={<IkDefter />}>
                  {t('defter.tekrarCoz', { n: tekrarAdet })}
                </Button>
              </div>

              <ul className="df-liste ic-kaydir" aria-label={t('defter.sorular')} aria-busy={liste === null}>
                {liste === null ? (
                  Array.from({ length: 5 }, (_, k) => (
                    <li key={k} className="df-iskelet" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </li>
                  ))
                ) : filtreli.length === 0 ? (
                  <li className="df-bos">{t('defter.buSeviyedeYok')}</li>
                ) : (
                  filtreli.map(m => (
                    <DefterSatir
                      key={m.questionId}
                      m={m}
                      aktif={Boolean(oturum && oturum.sorular.length === 1 && oturum.sorular[0].questionId === m.questionId)}
                      onAc={() => baslat([m])}
                      onCikar={() => cikar(m)}
                    />
                  ))
                )}
              </ul>
            </>
          )}
        </div>

        {web && (
          <aside className="df-sag" aria-label={t('defter.calismaPaneli')}>
            {oturum ? (
              <CalismaPaneli
                key={oturum.tur}
                sorular={oturum.sorular}
                panel
                onKapat={() => setOturum(null)}
                onDeftereDon={() => setOturum(null)}
                onYeniden={k => setOturum({ sorular: k, tur: Date.now() })}
                onDegisti={() => setYenile(y => y + 1)}
              />
            ) : (
              <div className="df-sag-bos">
                <span className="defter-ikon">
                  <IkDefter boyut={28} />
                </span>
                <b>{t('defter.hazir')}</b>
                <p>{t('defter.hazirAlt')}</p>
              </div>
            )}
          </aside>
        )}
      </div>

      {tost && (
        <div className="df-tost" role="status">
          <span>{t('defter.cikarildi')}</span>
          <button type="button" onClick={geriAl}>
            {t('defter.geriAl')}
          </button>
        </div>
      )}
    </main>
  )
}
