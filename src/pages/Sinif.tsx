import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Alevler from '../components/Alevler'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import { Konfeti, MARKA_KONFETI } from '../components/CalismaPaneli'
import Cip from '../components/Cip'
import { BaglantiBandi, HataEkrani, Yukleniyor } from '../components/Durum'
import HizCizgileri from '../components/HizCizgileri'
import DevreHatlari from '../components/DevreHatlari'
import HizRozeti from '../components/HizRozeti'
import { IkCarpi, IkKisiler, IkTik, Tac } from '../components/Ikon'
import KademeRozet from '../components/KademeRozet'
import { GeriButonu } from '../components/Logo'
import Logo from '../components/Logo'
import SesButonu from '../components/SesButonu'
import { HARFLER, SeviyeRozeti, seviyeEtiketi } from '../components/Seviyeler'
import SureHalkasi from '../components/SureHalkasi'
import DilAnahtari from '../components/DilAnahtari'
import { finishGameYeniden } from '../hooks/useBitir'
import { hataMesaji } from '../hooks/hata'
import { useCountdown } from '../hooks/useCountdown'
import { useDil } from '../hooks/useDil'
import { useGame } from '../hooks/useGame'
import { useSes } from '../hooks/useSes'
import { api } from '../lib/client'
import { rankPlayers } from '../lib/scoring'
import type { ClassReport, GameInfo, PlayerState } from '../types'

const ILK_N = 10 // yarışta canlı sıralama: ilk 10 (PROJE §5)
const SATIR = 58 // canlı sıralama satır yüksekliği (px); konum yalnızca transform ile değişir
const bekle = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * /sinif/:code — öğretmen (projeksiyon) ekranı: lobi → yarış → rapor (PROJE §5).
 * Öğretmen oyuncu değildir: soru çözmez, sıralamada yoktur. Veri useGame (snapshot) + getClassReport.
 */
export default function Sinif() {
  const { code = '' } = useParams()
  const git = useNavigate()
  const { snapshot, userId, offsetMs, loading, error } = useGame(code)
  const oyun = snapshot?.game
  const sayac = useCountdown(oyun, offsetMs)
  const { t } = useDil()
  const { muzikModu, baslangicPlanla, efekt } = useSes()

  const faz: 'lobi' | 'gerisayim' | 'yaris' | 'sonuc' | null = !oyun
    ? null
    : oyun.status === 'finished'
      ? 'sonuc'
      : sayac.phase === 'lobi'
        ? 'lobi'
        : sayac.phase === 'gerisayim'
          ? 'gerisayim'
          : 'yaris'

  // Müzik: lobide sakin, yarışta oyun, raporda kutlama; 3-2-1 bipleri lobiyle aynı
  useEffect(() => {
    if (faz) muzikModu(faz === 'sonuc' ? 'kutlama' : faz === 'yaris' ? 'oyun' : 'sakin')
  }, [faz, muzikModu])
  const oyunId = oyun?.id
  const baslangicZamani = oyun?.startedAt
  useEffect(() => {
    if (oyunId && baslangicZamani && sayac.phase === 'gerisayim') baslangicPlanla(oyunId, new Date(baslangicZamani).getTime(), offsetMs)
  }, [oyunId, baslangicZamani, sayac.phase, offsetMs, baslangicPlanla])

  // Öğrenci katılınca "pop"
  const kisi = snapshot?.players.length ?? 0
  const onceki = useRef<number | null>(null)
  useEffect(() => {
    if (onceki.current !== null && kisi > onceki.current && faz === 'lobi') efekt('pop')
    onceki.current = kisi
  }, [kisi, faz, efekt])

  // Süre dolunca yarışı öğretmen de kapatabilir (host üye sayılır); tek sefer, yeniden denemeli
  const bitirKilit = useRef(false)
  useEffect(() => {
    if (!oyun || oyun.status !== 'playing' || sayac.phase !== 'bitti' || bitirKilit.current) return
    bitirKilit.current = true
    finishGameYeniden(oyun.id).catch(() => {
      bitirKilit.current = false
    })
  }, [oyun, sayac.phase])

  if (loading) return <Yukleniyor />
  if (error || !snapshot || !oyun) return <HataEkrani mesaj={error ?? t('oyun.bulunamadi')} />
  if (oyun.mode !== 'class' || oyun.hostId !== userId) return <HataEkrani mesaj={t('sinif.yalnizOgretmen')} />

  const secim = seviyeEtiketi(oyun.level, oyun.topic, t('konu.karisik'))
  const hizli = sayac.hizli

  return (
    <main className={`sayfa sn-sinif${hizli && faz === 'yaris' ? ' koyu-ekran' : ''}`}>
      <BaglantiBandi />
      <DevreHatlari kose="sag-kenar" ust="orta" boyut={260} soluk koyu={hizli && faz === 'yaris'} hiz={hizli && faz === 'yaris' ? 2.5 : 1} zemin={hizli && faz === 'yaris' ? 'var(--gece)' : undefined} />
      <DevreHatlari kose="sol-alt" boyut={240} soluk koyu={hizli && faz === 'yaris'} hiz={hizli && faz === 'yaris' ? 2.5 : 1} zemin={hizli && faz === 'yaris' ? 'var(--gece)' : undefined} />
      {hizli && faz === 'yaris' && <Alevler son10={sayac.kalanMs <= 10000} />}
      <div className="icerik sn-icerik">
        <header className="ust-bar">
          <div className="ust-sol">
            <GeriButonu onClick={() => git('/menu')} etiket={t('ortak.anaMenuyeDon')} />
            <Logo />
          </div>
          <div className="ust-sag">
            <Cip dolu ikon={<IkKisiler boyut={14} />}>
              {t('sinif.baslik')} · {secim}
            </Cip>
            {faz === 'yaris' && hizli && <HizRozeti />}
            <DilAnahtari />
            <SesButonu />
          </div>
        </header>

        {faz === 'lobi' && <SinifLobi oyun={oyun} oyuncular={snapshot.players} />}
        {faz === 'yaris' && <SinifYaris oyun={oyun} oyuncular={snapshot.players} kalanMs={sayac.kalanMs} hizli={hizli} />}
        {faz === 'sonuc' && <SinifSonuc oyun={oyun} />}
      </div>

      {faz === 'gerisayim' && (
        <div className="geri-sayim" role="status" aria-live="assertive">
          <HizCizgileri kose="sag-kenar" ust="orta" boyut={240} koyu hiz={1.6} />
          <HizCizgileri kose="sol-alt" boyut={220} koyu hiz={1.6} />
          <span className="etiket gs-ust">{t('lobi.hazirOl')}</span>
          <span key={sayac.geriSayim} className="sayi">
            {sayac.geriSayim}
          </span>
        </div>
      )}
    </main>
  )
}

// ---------------------------------------------------------------------
// Lobi: büyük QR + kod, öğrenci ızgarası (çıkarma), sayaç, Başlat
// ---------------------------------------------------------------------
function SinifLobi({ oyun, oyuncular }: { oyun: GameInfo; oyuncular: PlayerState[] }) {
  const git = useNavigate()
  const { t } = useDil()
  const [onay, setOnay] = useState<string | null>(null) // çıkarılmak üzere olan öğrenci
  const [kapatOnay, setKapatOnay] = useState(false)
  const [basliyor, setBasliyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const adres = `${window.location.origin}/join/${oyun.code}`
  const kisaAdres = `${window.location.host}/join/${oyun.code}`
  const yeterli = oyuncular.length >= 2

  async function cikar(id: string) {
    setOnay(null)
    setHata(null)
    try {
      await api.kickPlayer(oyun.id, id)
    } catch (e) {
      setHata(hataMesaji(e))
    }
  }
  async function baslat() {
    if (!yeterli || basliyor) return
    setBasliyor(true)
    setHata(null)
    try {
      await api.startGame(oyun.id)
    } catch (e) {
      setHata(hataMesaji(e))
      setBasliyor(false)
    }
  }
  async function kapat() {
    await api.leaveGame(oyun.id).catch(() => {})
    git('/menu', { replace: true })
  }

  return (
    <div className="sn-lobi">
      <section className="sn-katil kart" aria-label={t('sinif.katilin')}>
        <div className="sn-qr">
          <QRCodeSVG value={adres} size={320} level="M" bgColor="#FFFFFF" fgColor="#161A45" />
        </div>
        <div className="sn-kod-alan">
          <span className="etiket">{t('sinif.katilin')}</span>
          <b className="sn-kod">{oyun.code}</b>
          <p>{t('sinif.katilinAlt', { adres: kisaAdres })}</p>
          <div className="sn-bilgi">
            <SeviyeRozeti level={oyun.level} buyuk />
            <span lang="en">{oyun.topic ?? t('konu.karisik')}</span>
            <span className={`sn-hiz${oyun.speedupEnabled ? ' acik' : ''}`}>{t(oyun.speedupEnabled ? 'sinif.hizAcik' : 'sinif.hizKapali')}</span>
          </div>
        </div>
      </section>

      <section className="sn-ogrenciler" aria-label={t('sinif.ogrenciler')}>
        <div className="sn-ogr-baslik">
          <span className="etiket">{t('sinif.ogrenciler')}</span>
          <b className="sn-sayac" aria-live="polite">
            {oyuncular.length} <small>/ {oyun.maxPlayers}</small>
          </b>
        </div>
        {oyuncular.length === 0 ? (
          <p className="sn-bos">{t('sinif.kimseYok')}</p>
        ) : (
          <ul className="sn-izgara ic-kaydir">
            {oyuncular.map(p => (
              <li key={p.userId} className={`sn-ogrenci${onay === p.userId ? ' onay' : ''}`}>
                <Avatar avatarKey={p.avatarKey} photoUrl={p.photoUrl} ad={p.displayName} boyut={44} />
                <span className="ad">{p.displayName}</span>
                {onay === p.userId ? (
                  <span className="sn-onay">
                    <button type="button" className="sn-onay-evet" onClick={() => void cikar(p.userId)}>
                      {t('sinif.cikar')}
                    </button>
                    <button type="button" className="sn-onay-hayir" aria-label={t('ortak.vazgec')} onClick={() => setOnay(null)}>
                      <IkCarpi boyut={14} />
                    </button>
                  </span>
                ) : (
                  <button type="button" className="sn-cikar" aria-label={t('sinif.cikarAria', { ad: p.displayName })} onClick={() => setOnay(p.userId)}>
                    <IkCarpi boyut={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="sn-alt">
        {hata && (
          <div className="hata-kutu" role="alert">
            {hata}
          </div>
        )}
        <Button onClick={baslat} disabled={!yeterli || basliyor}>
          {t(basliyor ? 'lobi.basliyor' : 'sinif.baslat')}
        </Button>
        <p className="bekle-not">{yeterli ? t('sinif.hazir', { n: oyuncular.length }) : t('sinif.enAz2')}</p>
        {kapatOnay ? (
          <p className="sn-kapat-onay" role="alert">
            {t('sinif.kapatOnay')}{' '}
            <button type="button" className="underline" onClick={() => void kapat()}>
              {t('sinif.kapat')}
            </button>{' '}
            ·{' '}
            <button type="button" className="underline" onClick={() => setKapatOnay(false)}>
              {t('ortak.vazgec')}
            </button>
          </p>
        ) : (
          <button type="button" className="sn-kapat" onClick={() => setKapatOnay(true)}>
            {t('sinif.kapat')}
          </button>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------
// Yarış: büyük sayaç, "12 / 25 bitirdi", canlı ilk 10
// ---------------------------------------------------------------------
function SinifYaris({ oyun, oyuncular, kalanMs, hizli }: { oyun: GameInfo; oyuncular: PlayerState[]; kalanMs: number; hizli: boolean }) {
  const { t, sayi } = useDil()
  const sirali = useMemo(() => rankPlayers(oyuncular), [oyuncular])
  const ilk = sirali.slice(0, ILK_N)
  const bitiren = oyuncular.filter(p => p.finished).length
  const ilkBitiren = oyun.speedupBy ? oyuncular.find(p => p.userId === oyun.speedupBy) : null
  // Satırlar kimliğe göre sabit sırada çizilir; konum = sıradaki yer (sollamada kayar)
  const yer = new Map(ilk.map((p, i) => [p.userId, i]))
  const cizim = [...ilk].sort((a, b) => a.userId.localeCompare(b.userId))

  return (
    <div className="sn-yaris">
      <section className="sn-durum" aria-label={t('sinif.durum')}>
        <div className="sn-saat">
          <SureHalkasi kalanMs={kalanMs} toplamMs={oyun.durationMs} hizli={hizli} />
        </div>
        <p className="sn-bitirdi" aria-live="polite">
          <b>{bitiren}</b> / {oyuncular.length}
          <span>{t('sinif.bitirdi')}</span>
        </p>
        <div className="sn-bitirdi-cubuk" aria-hidden="true">
          <i style={{ width: `${oyuncular.length ? (100 * bitiren) / oyuncular.length : 0}%` }} />
        </div>
        {hizli && ilkBitiren && <p className="sn-hiz-not">{t('sinif.hizBasladi', { ad: ilkBitiren.displayName })}</p>}
      </section>

      <section className="sn-canli" aria-label={t('sinif.canliIlk10')}>
        <div className="ds-ust">
          <span className="canli" />
          <span className="etiket">{t('sinif.canliIlk10')}</span>
        </div>
        <ol className="sn-liste" style={{ height: ilk.length * SATIR }}>
          {cizim.map(p => {
            const i = yer.get(p.userId) ?? 0
            const r = ilk[i].rank
            return (
              <li key={p.userId} className={`sn-satir${r === 1 ? ' sn-lider' : ''}${p.finished ? ' bitti' : ''}`} style={{ transform: `translateY(${i * SATIR}px)` }}>
                <span className="sn-no">{r}</span>
                <Avatar avatarKey={p.avatarKey} photoUrl={p.photoUrl} ad={p.displayName} boyut={40} />
                <span className="sn-ad">{p.displayName}</span>
                <span className="sn-ilerleme" aria-label={t('yaris.soruIlerleme', { a: p.currentQ, b: oyun.totalQuestions })}>
                  <i style={{ width: `${(100 * p.currentQ) / oyun.totalQuestions}%` }} />
                </span>
                <span className="sn-puan">{sayi(p.score)}</span>
                {p.finished ? (
                  <span className="sn-tik" aria-label={t('yaris.bitirdiAria')}>
                    <IkTik boyut={14} />
                  </span>
                ) : (
                  <span className="sn-tik bos" aria-hidden="true" />
                )}
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------
// Sonuç: podyum, tam sıralama, sınıf raporu (en zor soru önce)
// ---------------------------------------------------------------------
function SinifSonuc({ oyun }: { oyun: GameInfo }) {
  const git = useNavigate()
  const { t, sayi } = useDil()
  const [rapor, setRapor] = useState<ClassReport | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [deneme, setDeneme] = useState(0)
  const [acik, setAcik] = useState<number | null>(null)
  const [kuruluyor, setKuruluyor] = useState(false)

  // Rapor bitişten hemen sonra hazır olmayabilir: birkaç kez dene
  useEffect(() => {
    let iptal = false
    setHata(null)
    ;(async () => {
      let son: unknown
      for (let d = 0; d < 5 && !iptal; d++) {
        try {
          const r = await api.getClassReport(oyun.id)
          if (iptal) return
          setRapor(r)
          setAcik(r.questions[0]?.position ?? null) // en zor soru açık gelir
          return
        } catch (e) {
          son = e
          await bekle(600)
        }
      }
      if (!iptal) setHata(hataMesaji(son))
    })()
    return () => {
      iptal = true
    }
  }, [oyun.id, deneme])

  async function yeniYaris() {
    setKuruluyor(true)
    try {
      const { code } = await api.createClassGame({ level: oyun.level, topic: oyun.topic }, { speedupEnabled: oyun.speedupEnabled })
      git(`/sinif/${code}`, { replace: true })
    } catch (e) {
      setHata(hataMesaji(e))
      setKuruluyor(false)
    }
  }

  if (hata && !rapor)
    return (
      <div className="hata-kutu" role="alert">
        {hata}{' '}
        <button type="button" className="underline" onClick={() => setDeneme(d => d + 1)}>
          {t('ortak.tekrarDene')}
        </button>
      </div>
    )
  if (!rapor) return <div className="yukleniyor" role="status" aria-label={t('ortak.yukleniyorAria')}><span /></div>

  const [bir, iki, uc] = rapor.ranking
  const podyum = [iki, bir, uc].filter(Boolean)

  return (
    <div className="sn-sonuc">
      <section className="sn-sol ic-kaydir">
        <div className="sn-podyum" aria-label={t('sinif.podyum')}>
          <Konfeti renkler={MARKA_KONFETI} adet={50} />
          {podyum.map(p => (
            <div key={p.userId} className={`sn-basamak s${p.rank}`}>
              <span className="sn-pd-av">
                {p.rank === 1 && (
                  <span className="tac">
                    <Tac />
                  </span>
                )}
                <Avatar avatarKey={p.avatarKey} photoUrl={p.photoUrl} ad={p.displayName} boyut={p.rank === 1 ? 88 : 68} />
              </span>
              <b className="sn-pd-ad">{p.displayName}</b>
              <span className="sn-pd-puan">{sayi(p.score)}</span>
              <span className="sn-pd-blok">
                <span>{p.rank}</span>
              </span>
            </div>
          ))}
        </div>

        <h2 className="etiket sn-alt-baslik">{t('sinif.tamSiralama')}</h2>
        <ol className="sira-liste sn-tam">
          {rapor.ranking.map(p => (
            <li key={p.userId} className={`sira-satir${p.rank === 1 ? ' bir' : ''}`}>
              <span className="no">{p.rank}</span>
              <Avatar avatarKey={p.avatarKey} photoUrl={p.photoUrl} ad={p.displayName} boyut={36} />
              <div className="min-w-0">
                <div className="ad">{p.displayName}</div>
                <div className="alt2">
                  <KademeRozet rankKey={p.rankKey} label={p.rankLabel} boyut={14} /> {t('sonuc.dy', { d: p.correctCount, y: p.wrongCount })}
                </div>
              </div>
              <span className="p">
                {sayi(p.score)}
                {p.xpGained > 0 && <small>{t('ortak.artiXp', { xp: p.xpGained })}</small>}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="sn-rapor ic-kaydir" aria-label={t('sinif.rapor')}>
        <h2 className="sn-rapor-baslik">{t('sinif.rapor')}</h2>
        <p className="sn-rapor-alt">{t('sinif.raporAlt')}</p>
        <ol className="sn-sorular">
          {rapor.questions.map(q => {
            const ac = acik === q.position
            const yanlis = q.answeredCount - q.correctCount
            return (
              <li key={q.position} className={`sn-soru${q.correctPct < 50 ? ' zor' : ''}`}>
                <button type="button" className="sn-soru-ust" aria-expanded={ac} onClick={() => setAcik(ac ? null : q.position)}>
                  <span className="sn-soru-no">{q.position + 1}</span>
                  <span className="sn-soru-metin">{q.text}</span>
                  <span className="sn-oran">{t('ortak.yuzde', { y: q.correctPct })}</span>
                </button>
                <div className="sn-oran-cubuk" role="img" aria-label={t('sinif.oranAria', { y: q.correctPct })}>
                  <i style={{ width: `${q.correctPct}%` }} />
                </div>
                <small className="sn-soru-alt">
                  <span lang="en">{q.topic}</span> · {t('sinif.raporSayilar', { d: q.correctCount, y: yanlis, b: q.blankCount })}
                </small>
                {ac && (
                  <div className="sn-soru-detay">
                    <div className="siklar siklar-4 inc-siklar">
                      {HARFLER.filter(h => q.options[h]?.trim()).map(h => (
                        <div key={h} className={`sik ${h === q.correctOption ? 'dogrusu' : 'soluk'}`}>
                          <span className="harf">{h}</span>
                          <span className="sik-metin">{q.options[h]}</span>
                          {h === q.correctOption && (
                            <span className="sik-ikon">
                              <IkTik boyut={16} />
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    {q.explanation && (
                      <div className="inc-neden">
                        <div>
                          <b>{t('inceleme.nedenDogru')}</b>
                          <p>{q.explanation}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <div className="sn-sonuc-alt">
        <Button onClick={yeniYaris} disabled={kuruluyor} ikonSol={<IkKisiler boyut={20} />}>
          {t(kuruluyor ? 'sinif.aciliyor' : 'sinif.yeniYaris')}
        </Button>
        <Button tur="uc" onClick={() => git('/menu')}>
          {t('sinif.menuye')}
        </Button>
      </div>
    </div>
  )
}
