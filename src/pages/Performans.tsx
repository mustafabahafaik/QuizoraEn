import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/Button'
import HizCizgileri from '../components/HizCizgileri'
import { DogrulukHalkasi, HaftalikGrafik } from '../components/Grafikler'
import { IkAlev, IkGeri, IkGrafik } from '../components/Ikon'
import SesButonu from '../components/SesButonu'
import { SEVIYELER, SeviyeRozeti, menuAdresi, seviyeAdAnahtari, seviyeKod, seviyeMi } from '../components/Seviyeler'
import { defterSayilari, gucluKonular, miniProgram, zorlananKonular, type ProgramEylemi } from '../hooks/analiz'
import { getMistakes } from '../hooks/defter'
import { getPerformance, yuzdeYaz, type PerformanceStats } from '../hooks/performans'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import type { Seviye } from '../types'

const K_SEVIYE = 'quizoraen.seviye'
const AZ_VERI = 10

/** Menüde son seçilen seviye: "Yarışa gir" oraya gider. */
function sonSeviye(): Seviye {
  try {
    const s = localStorage.getItem(K_SEVIYE)
    return seviyeMi(s) ? s : 'a1'
  } catch {
    return 'a1'
  }
}

export default function Performans() {
  const git = useNavigate()
  const { muzikModu } = useSes()
  useEffect(() => muzikModu('sakin'), [muzikModu])
  const { t, sn } = useDil()

  /** null = tüm seviyeler */
  const [seviye, setSeviye] = useState<Seviye | null>(null)
  const [gun, setGun] = useState<7 | 30>(7)
  const [veri, setVeri] = useState<PerformanceStats | null>(null)
  const [defterSayi, setDefterSayi] = useState<Record<string, number>>({})
  const [hata, setHata] = useState(false)
  const [deneme, setDeneme] = useState(0)

  useEffect(() => {
    let iptal = false
    setHata(false)
    setVeri(null)
    getPerformance({ ...(seviye ? { level: seviye } : {}), days: gun }).then(
      v => !iptal && setVeri(v),
      () => !iptal && setHata(true),
    )
    return () => {
      iptal = true
    }
  }, [seviye, gun, deneme])

  useEffect(() => {
    // Defterdeki çözülmemiş sorular: seviye ve seviye|konu sayıları ("Çalış →" ve program için)
    getMistakes().then(
      l => setDefterSayi(defterSayilari(l)),
      () => {},
    )
  }, [])


  const zor = useMemo(() => (veri ? zorlananKonular(veri) : []), [veri])
  const guclu = useMemo(() => (veri ? gucluKonular(veri) : []), [veri])
  const program = useMemo(() => (veri ? miniProgram(veri, defterSayi) : []), [veri, defterSayi])
  const seviyeler = useMemo(() => (veri ? [...veri.byLevel].sort((a, b) => a.level.localeCompare(b.level)) : []), [veri])

  function eylem(e: ProgramEylemi) {
    if (e.tur === 'defter') git('/yanlislarim/coz', { state: { seviye: e.level, konu: e.konu } })
    else git(menuAdresi(e.level, e.topic))
  }
  /** Konunun defter soruları varsa onlara; yoksa o seviye + konuda yarışa (menüde konu seçili gelir). */
  function calis(level: Seviye, topic: string) {
    if ((defterSayi[`${level}|${topic}`] ?? 0) > 0) git('/yanlislarim/coz', { state: { seviye: level, konu: topic } })
    else git(menuAdresi(level, topic))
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
          <div className="sinav-sec seviye-sec tumu-var" role="tablist" aria-label={t('acilis.seviyeSec')}>
            <button type="button" role="tab" aria-selected={seviye === null} onClick={() => setSeviye(null)}>
              <b>{t('perf.tumSeviyeler')}</b>
            </button>
            {SEVIYELER.map(s => (
              <button key={s} type="button" role="tab" className={`sv-${s}`} aria-selected={seviye === s} aria-label={`${seviyeKod(s)} · ${t(seviyeAdAnahtari(s))}`} onClick={() => setSeviye(s)}>
                <b>{seviyeKod(s)}</b>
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
            <Button onClick={() => git(menuAdresi(seviye ?? sonSeviye()))}>{t('perf.yarisaGir')}</Button>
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

              <section className="pr-bolum" aria-label={t('perf.seviyeler')}>
                <h2 className="etiket">{t('perf.seviyeler')}</h2>
                <ul className="pr-dersler">
                  {seviyeler.map((d, i) => (
                    <li key={d.level} className="pr-ders" style={{ '--i': i } as React.CSSProperties}>
                      <DogrulukHalkasi yuzde={yuzdeYaz(d.accuracy)} />
                      <div className="min-w-0">
                        <b className="pr-seviye">
                          <SeviyeRozeti level={d.level} /> {t(seviyeAdAnahtari(d.level))}
                        </b>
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
                    const defterde = (defterSayi[`${k.level}|${k.topic}`] ?? 0) > 0
                    return (
                      <li key={`${k.level}|${k.topic}`} className="pk-satir">
                        <div className="min-w-0 flex-1">
                          <SeviyeRozeti level={k.level} />
                          <b className="pk-konu" lang="en">{k.topic}</b>
                          <small>
                            {t('perf.sorudanDogru', { n: k.answered, d: k.correct })}
                          </small>
                        </div>
                        <span className="pk-yuzde zayif">{t('ortak.yuzde', { y: yuzdeYaz(k.accuracy) })}</span>
                        <button type="button" className="pk-btn" onClick={() => calis(k.level, k.topic)}>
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
                      <li key={`${k.level}|${k.topic}`}>
                        <span className="min-w-0">
                          <b lang="en">{k.topic}</b> <small>· {seviyeKod(k.level)}</small>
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
