import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import HizCizgileri from '../components/HizCizgileri'
import { DogrulukHalkasi, HaftalikGrafik } from '../components/Grafikler'
import { IkAlev, IkGeri, IkGrafik } from '../components/Ikon'
import SesButonu from '../components/SesButonu'
import { defterSayilari, dersAdi, dersKategorisi, gucluKonular, miniProgram, zorlananKonular, type ProgramEylemi } from '../hooks/analiz'
import { getMistakes } from '../hooks/defter'
import { getPerformance, yuzdeYaz, type PerformanceStats } from '../hooks/performans'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import type { Sinav } from '../types'

const K_SINAV = 'quizora.sinav'
const AZ_VERI = 10

function sinavOku(): Sinav {
  try {
    return localStorage.getItem(K_SINAV) === 'lgs' ? 'lgs' : 'yks'
  } catch {
    return 'yks'
  }
}

export default function Performans() {
  const git = useNavigate()
  const { muzikModu } = useSes()
  useEffect(() => muzikModu('sakin'), [muzikModu])
  const { t, sn } = useDil()

  const [sinav, setSinav] = useState<Sinav>(sinavOku)
  const [gun, setGun] = useState<7 | 30>(7)
  const [veri, setVeri] = useState<PerformanceStats | null>(null)
  const [defterSayi, setDefterSayi] = useState<Record<string, number>>({})
  const [hata, setHata] = useState(false)
  const [deneme, setDeneme] = useState(0)

  useEffect(() => {
    let iptal = false
    setHata(false)
    setVeri(null)
    getPerformance({ exam: sinav, days: gun }).then(
      v => !iptal && setVeri(v),
      () => !iptal && setHata(true),
    )
    return () => {
      iptal = true
    }
  }, [sinav, gun, deneme])

  useEffect(() => {
    // Defterdeki çözülmemiş sorular: ders ve ders|konu sayıları ("Çalış →" ve program için)
    getMistakes().then(
      l => setDefterSayi(defterSayilari(l)),
      () => {},
    )
  }, [])

  function sinavDegis(s: Sinav) {
    setSinav(s)
    try {
      localStorage.setItem(K_SINAV, s)
    } catch {
      /* yok say */
    }
  }

  const zor = useMemo(() => (veri ? zorlananKonular(veri) : []), [veri])
  const guclu = useMemo(() => (veri ? gucluKonular(veri) : []), [veri])
  const program = useMemo(() => (veri ? miniProgram(veri, defterSayi) : []), [veri, defterSayi])
  const dersler = useMemo(() => (veri ? [...veri.bySubject].sort((a, b) => b.accuracy - a.accuracy || b.answered - a.answered) : []), [veri])

  function eylem(e: ProgramEylemi) {
    if (e.tur === 'defter') git('/yanlislarim/coz', { state: { ders: e.ders, konu: e.konu } })
    else git(`/menu?sinav=${e.sinav}&kategori=${e.kategori}`)
  }
  /** Konunun defter soruları varsa konuya, yoksa dersin defter sorularına; hiç yoksa o kategoride yarışa. */
  function calis(subject: string, topic: string, exam: Sinav) {
    if ((defterSayi[`${subject}|${topic}`] ?? 0) > 0) git('/yanlislarim/coz', { state: { ders: subject, konu: topic } })
    else if ((defterSayi[subject] ?? 0) > 0) git('/yanlislarim/coz', { state: { ders: subject } })
    else git(`/menu?sinav=${exam}&kategori=${dersKategorisi(exam, subject)}`)
  }

  const azVeri = veri !== null && veri.totals.answered < AZ_VERI

  return (
    <main className="sayfa pr-sayfa">
      <HizCizgileri kose="sag-kenar" ust={240} boyut={200} soluk />
      <div className="icerik">
        <header className="ust-bar">
          <button type="button" className="geri-btn" aria-label={t('ortak.anaMenuyeDon')} onClick={() => git('/menu')}>
            <IkGeri />
          </button>
          <div className="ust-sag">
            <SesButonu />
          </div>
        </header>

        <div className="pr-bas px-5">
          <h1 className="baslik">
            {t('perf.baslik')}<em>.</em>
          </h1>
          <p className="alt-metin">{t('perf.alt')}</p>
        </div>

        <div className="pr-kontrol">
          <div className="sinav-sec" role="tablist" aria-label={t('menu.sinav')}>
            {(['yks', 'lgs'] as const).map(s => (
              <button key={s} type="button" role="tab" aria-selected={sinav === s} onClick={() => sinavDegis(s)}>
                <b>{s.toUpperCase()}</b>
                <span>{t(s === 'yks' ? 'menu.universite' : 'menu.sinif8')}</span>
              </button>
            ))}
          </div>
          <div className="pr-donem" role="tablist" aria-label={t('perf.donem')}>
            {([7, 30] as const).map(g => (
              <button key={g} type="button" role="tab" aria-selected={gun === g} className="df-cip" onClick={() => setGun(g)}>
                {t('perf.gun', { n: g })}
              </button>
            ))}
          </div>
        </div>

        {hata ? (
          <div className="hata-kutu" role="alert">
            {t('ortak.yuklenemedi')}{' '}
            <button type="button" className="underline" onClick={() => setDeneme(d => d + 1)}>
              {t('ortak.tekrarDene')}
            </button>
          </div>
        ) : !veri ? (
          <div className="pr-iskelet" aria-busy="true" aria-label={t('ortak.yukleniyorAria')}>
            <span />
            <span />
            <span />
          </div>
        ) : azVeri ? (
          <div className="pr-bos">
            <span className="defter-ikon">
              <IkGrafik boyut={30} />
            </span>
            <h2>{t('perf.azVeriBaslik')}</h2>
            <p>
              {t('perf.azVeriAlt', { gun, n: veri.totals.answered, esik: AZ_VERI })}
            </p>
            <Button onClick={() => git(`/menu?sinav=${sinav}`)}>{t('perf.yarisaGir')}</Button>
          </div>
        ) : (
          <div className="pr-izgara">
            <div className="pr-sol ic-kaydir">
              <div className="pr-ozet">
                <div className="pr-kutu">
                  <span>{t('perf.yaris')}</span>
                  <b>{veri.totals.games}</b>
                </div>
                <div className="pr-kutu">
                  <span>{t('perf.dogruluk')}</span>
                  <b>{t('ortak.yuzde', { y: yuzdeYaz(veri.totals.accuracy) })}</b>
                </div>
                <div className="pr-kutu">
                  <span>{t('perf.ortSure')}</span>
                  <b>{sn(veri.totals.avgTimeMs)}</b>
                </div>
                <div className="pr-kutu seri">
                  <span>{t('perf.seri')}</span>
                  <b>
                    <IkAlev /> {t('perf.gun', { n: veri.streakDays })}
                  </b>
                </div>
              </div>

              <section className="pr-bolum" aria-label={t('perf.son7')}>
                <h2 className="etiket">{t('perf.son7')}</h2>
                <HaftalikGrafik daily={veri.daily} />
              </section>

              <section className="pr-bolum" aria-label={t('perf.dersler')}>
                <h2 className="etiket">{t('perf.dersler')}</h2>
                <ul className="pr-dersler">
                  {dersler.map((d, i) => (
                    <li key={d.subject} className="pr-ders" style={{ '--i': i } as React.CSSProperties}>
                      <DogrulukHalkasi yuzde={yuzdeYaz(d.accuracy)} />
                      <div className="min-w-0">
                        <b>{dersAdi(d.subject)}</b>
                        <small>
                          {t('perf.dersAlt', { n: d.answered, d: d.correct })}
                        </small>
                        <small>{t('perf.ort', { sure: sn(d.avgTimeMs) })}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="pr-sag ic-kaydir">
              <section className="pr-bolum" aria-label={t('perf.zorlandigin')}>
                <h2 className="etiket">{t('perf.zorlandigin')}</h2>
                <ul className="pk-liste">
                  {zor.map(k => {
                    const defterde = (defterSayi[`${k.subject}|${k.topic}`] ?? defterSayi[k.subject] ?? 0) > 0
                    return (
                      <li key={`${k.subject}|${k.topic}`} className="pk-satir">
                        <div className="min-w-0 flex-1">
                          <span className="ders-cip">{dersAdi(k.subject)}</span>
                          <b className="pk-konu">{k.topic}</b>
                          <small>
                            {t('perf.sorudanDogru', { n: k.answered, d: k.correct })}
                          </small>
                        </div>
                        <span className="pk-yuzde zayif">{t('ortak.yuzde', { y: yuzdeYaz(k.accuracy) })}</span>
                        <button type="button" className="pk-btn" onClick={() => calis(k.subject, k.topic, k.exam)}>
                          {t(defterde ? 'perf.calis' : 'perf.yarisBtn')} <span aria-hidden="true">→</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>

              {guclu.length > 0 && (
                <section className="pr-bolum" aria-label={t('perf.guclu')}>
                  <h2 className="etiket">{t('perf.guclu')}</h2>
                  <ul className="pg-liste">
                    {guclu.map(k => (
                      <li key={`${k.subject}|${k.topic}`}>
                        <span className="min-w-0">
                          <b>{k.topic}</b> <small>· {dersAdi(k.subject)}</small>
                        </span>
                        <span className="pk-yuzde guclu">{t('ortak.yuzde', { y: yuzdeYaz(k.accuracy) })}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {program.length > 0 && (
                <section className="pr-bolum" aria-label={t('perf.program')}>
                  <h2 className="etiket">{t('perf.program')}</h2>
                  <ol className="pp-liste">
                    {program.map(g => (
                      <li key={g.gun} className="pp-gun">
                        <span className="pp-no">
                          {t('perf.gunNo')} <b>{g.gun}</b>
                        </span>
                        <p>{g.metin}</p>
                        <button type="button" className="pk-btn" onClick={() => eylem(g.eylem)}>
                          {g.eylem.etiket} <span aria-hidden="true">→</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
