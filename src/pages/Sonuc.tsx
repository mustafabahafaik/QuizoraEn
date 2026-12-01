import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import { Konfeti, MARKA_KONFETI } from '../components/CalismaPaneli'
import HizCizgileri from '../components/HizCizgileri'
import DamarArkaPlan from '../components/DamarArkaPlan'
import { BaglantiBandi, HataEkrani, Yukleniyor } from '../components/Durum'
import { Tac } from '../components/Ikon'
import KademeRozet from '../components/KademeRozet'
import { seviyeEtiketi } from '../components/Seviyeler'
import { UstBar } from '../components/Logo'
import { hamMesaj, hataMesaji } from '../hooks/hata'
import { useDil } from '../hooks/useDil'
import { finishGameYeniden } from '../hooks/useBitir'
import { useGame } from '../hooks/useGame'
import { useSes } from '../hooks/useSes'
import { rutbeAdi } from '../hooks/rutbe'
import { GorevBandi } from '../components/Gorevler'
import MacAnalizi from '../components/MacAnalizi'
import SoruInceleme from '../components/SoruInceleme'
import { useInceleme } from '../hooks/useInceleme'
import { getDailyTasks, gorevAnlikOku, ilerleyenler, type DailyTask } from '../hooks/gorevler'
import { api } from '../lib/client'
import type { GameResult, MyStats } from '../types'

export default function Sonuc() {
  const { code = '' } = useParams()
  const git = useNavigate()
  const konum = useLocation()
  const { snapshot, userId, loading, error } = useGame(code)
  const oyun = snapshot?.game
  const oyunId = oyun?.id
  const inceleme = useInceleme(oyunId)
  const [acilacak, setAcilacak] = useState<{ position: number; n: number } | null>(null)
  // Oyun ekranı finishGame'i çağırıp sonucu buraya taşır; yoksa (yenileme / bağlantı) burada alınır.
  const gelen = (konum.state as { sonuc?: GameResult } | null)?.sonuc ?? null
  const [sonuc, setSonuc] = useState<GameResult | null>(gelen)
  const [gorevIlerledi, setGorevIlerledi] = useState<DailyTask | null>(null)
  // Günlük görevler: yarıştan önceki hâlle karşılaştır; ödülü bekleyen görev önce gösterilir
  const sonucVar = Boolean(sonuc)
  useEffect(() => {
    if (!sonucVar || !oyunId) return
    const once = gorevAnlikOku(oyunId)
    if (!once) return
    let iptal = false
    getDailyTasks().then(
      sonra => {
        if (iptal) return
        const l = ilerleyenler(once, sonra)
        setGorevIlerledi(l.find(t => t.completed && !t.claimed) ?? l[0] ?? null)
      },
      () => {},
    )
    return () => {
      iptal = true
    }
  }, [sonucVar, oyunId])
  const [stat, setStat] = useState<MyStats | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bar, setBar] = useState(0)
  const [kuruluyor, setKuruluyor] = useState(false)
  const [deneme, setDeneme] = useState(0)
  const [isilti, setIsilti] = useState(0)
  const ses = useSes()
  const { toren, efekt } = ses
  const { t, sayi } = useDil()
  const kilit = useRef(false)
  const bagli = useRef(true)
  useEffect(() => {
    bagli.current = true
    return () => {
      bagli.current = false
    }
  }, [])

  // Yalnızca oyun kimliğine bağlı: snapshot yenilendikçe (3 sn'de bir) yeniden başlamaz/iptal olmaz.
  useEffect(() => {
    if (!oyunId || kilit.current) return
    kilit.current = true
    ;(async () => {
      try {
        const r = sonuc ?? (await finishGameYeniden(oyunId))
        if (!bagli.current) return
        setSonuc(r)
        api.getMyStats().then(s => bagli.current && setStat(s), () => {})
      } catch (e) {
        if (!bagli.current) return
        kilit.current = false
        // Yarış sürüyorsa (doğrudan /sonuc açıldıysa) bekleme ekranına dön.
        if (/henüz bitmedi/i.test(hamMesaj(e))) git(`/oyun/${code}`, { replace: true })
        else setHata(t('sonuc.alinamadi'))
      }
    })()
  }, [oyunId, deneme, sonuc, code, git, t])

  // Tören sesleri: her sıra satırına "dum", gerilim, zafer fanfarı + tezahürat; sonra kutlama döngüsü.
  useEffect(() => {
    if (!sonuc || !oyunId) return
    const benim = sonuc.ranking.find(r => r.userId === userId)
    toren(oyunId, sonuc.ranking.length, benim?.rank ?? null, Boolean(benim?.rankedUp))
  }, [sonuc, oyunId, userId, toren])

  useEffect(() => {
    if (!stat) return
    const t = window.setTimeout(() => setBar(stat.progressPct), 250)
    return () => window.clearTimeout(t)
  }, [stat])

  async function tekrarOyna() {
    if (!oyun) return
    setKuruluyor(true)
    try {
      const { code: yeni } = await api.createGame({ level: oyun.level, topic: oyun.topic })
      git(`/lobi/${yeni}`, { replace: true })
    } catch (e) {
      setHata(hataMesaji(e))
      setKuruluyor(false)
    }
  }

  if (loading) return <Yukleniyor />
  if (error || !oyun) return <HataEkrani mesaj={error ?? t('oyun.bulunamadi')} />
  if (hata && !sonuc)
    return (
      <HataEkrani
        mesaj={hata}
        onTekrar={() => {
          setHata(null)
          setDeneme(d => d + 1)
        }}
      />
    )
  if (!sonuc) {
    return (
      <main className="sayfa">
        <BaglantiBandi />
        <UstBar />
        <div className="icerik px-5 pt-6">
          <h1 className="baslik">
            {t('sonuc.geliyor1')}
            <br />
            {t('sonuc.geliyor2')}<em>…</em>
          </h1>
          <p className="alt-metin">{t('sonuc.bekleAlt')}</p>
          <div className="yukleniyor" style={{ minHeight: 200 }}>
            <span />
          </div>
        </div>
      </main>
    )
  }

  const ranking = sonuc.ranking
  const kazanan = ranking.find(r => r.userId === sonuc.winnerId) ?? ranking[0]
  const ben = ranking.find(r => r.userId === userId)
  const benKazandim = kazanan?.userId === userId
  const b = sonuc.breakdown
  const xp = sonuc.xpBreakdown

  return (
    <main className="sayfa sn-sayfa">
      <DamarArkaPlan yogunluk="canli" />
      <BaglantiBandi />
      <div className="icerik">
        <section className="kazanan">
          <HizCizgileri kose="sag-ust" boyut={200} koyu />
          {kazanan && <Konfeti renkler={MARKA_KONFETI} adet={44} />}
          <UstBar sag={<span className="etiket">{t('sonuc.etiket', { secim: seviyeEtiketi(oyun.level, oyun.topic, t('konu.karisik')) })}</span>} />
          {kazanan && (
            <div className="sat">
              <button
                type="button"
                className={`tac-av${isilti ? ' zipla' : ''}`}
                key={isilti}
                aria-label={t('sonuc.kutla', { ad: kazanan.displayName })}
                onClick={() => {
                  efekt('isilti')
                  setIsilti(i => i + 1)
                }}
              >
                <span className="tac">
                  <Tac />
                </span>
                <Avatar avatarKey={kazanan.avatarKey} photoUrl={kazanan.photoUrl} ad={kazanan.displayName} boyut={96} ben={benKazandim} />
              </button>
              <div className="min-w-0">
                <span className="etiket">{t('sonuc.kazanan')}</span>
                <h1>{benKazandim ? t('sonuc.kazandin') : kazanan.displayName}</h1>
                <div className="alt">
                  {t('sonuc.kazananAlt', { puan: kazanan.score, d: kazanan.correctCount })}
                </div>
              </div>
            </div>
          )}
        </section>

        <div className="sn-panel">
        {gorevIlerledi && <GorevBandi gorev={gorevIlerledi} onAl={() => git('/menu?gorevler=ac')} />}
        <h2 className="sn-baslik">{t('sonuc.sonucum')}</h2>
        {ben && (
          <div className="puan-satir">
            <div>
              <span className="etiket">{t('sonuc.puanin')}</span>
              <div className="puan-dev">{ben.score}</div>
            </div>
            <div className="sira-rozet">
              {ben.rank}. <small>{t('sonuc.siraOyuncu', { n: ranking.length })}</small>
            </div>
          </div>
        )}

        <div className="sayaclar">
          <div className="sayac-k sk-d">
            <b>{b.correct}</b>
            <span>{t('sonuc.dogru')}</span>
          </div>
          <div className="sayac-k sk-y">
            <b>{b.wrong}</b>
            <span>{t('sonuc.yanlis')}</span>
          </div>
          <div className="sayac-k sk-b">
            <b>{b.blank}</b>
            <span>{t('sonuc.bos')}</span>
          </div>
        </div>

        <div className="fis kart">
          <div className="fis-satir">
            <span>{t('sonuc.dogruCevaplar', { n: b.correct })}</span>
            <b className="art">+{b.base}</b>
          </div>
          <div className="fis-satir">
            <span>{t('sonuc.hizBonusu')}</span>
            <b className="art">+{b.bonus}</b>
          </div>
          <div className="fis-satir">
            <span>{t('sonuc.yanlisCezasi', { n: b.wrong })}</span>
            <b className="eks">−{b.penalty}</b>
          </div>
          <div className="fis-satir top">
            <span>{t('sonuc.toplam')}</span>
            <span>{sayi(b.base + b.bonus - b.penalty)}</span>
          </div>
        </div>

        {oyunId && (
          <>
            <MacAnalizi liste={inceleme.liste} onSoruAc={position => setAcilacak(a => ({ position, n: (a?.n ?? 0) + 1 }))} />
            <SoruInceleme veri={inceleme} acilacak={acilacak} />
          </>
        )}

        {ben?.rankedUp && (
          <div className="rutbe-atladi" role="status">
            <KademeRozet rankKey={ben.rankKey} boyut={48} label={ben.rankLabelAfter} />
            <div>
              <b>{t('menu.rutbeAtladin')}</b>
              <span>
                {rutbeAdi(ben.rankLabelBefore)} → {rutbeAdi(ben.rankLabelAfter, ben.rankKey)}
              </span>
            </div>
          </div>
        )}

        <div className="px-5" style={{ marginTop: 26 }}>
          <span className="etiket">{t('sonuc.kazandiginXp')}</span>
        </div>
        <div className="fis kart" style={{ marginTop: 10 }}>
          {xp.total === 0 ? (
            <div className="fis-satir" style={{ border: 0 }}>
              <span>{t('sonuc.xpKosul')}</span>
            </div>
          ) : (
            <>
              <div className="fis-satir">
                <span>{t('sonuc.katilim')}</span>
                <b className="art">+{xp.participation}</b>
              </div>
              <div className="fis-satir">
                <span>{t('sonuc.puanXp')}</span>
                <b className="art">+{xp.points}</b>
              </div>
              {xp.placement > 0 && (
                <div className="fis-satir">
                  <span>{t('sonuc.siralamaXp', { n: ben?.rank ?? '' })}</span>
                  <b className="art">+{xp.placement}</b>
                </div>
              )}
              {xp.firstFinisher > 0 && (
                <div className="fis-satir">
                  <span>{t('sonuc.ilkBitiren')}</span>
                  <b className="art">+{xp.firstFinisher}</b>
                </div>
              )}
              <div className="fis-satir top">
                <span>{t('sonuc.toplam')}</span>
                <span>{t('ortak.artiXp', { xp: xp.total })}</span>
              </div>
            </>
          )}
          {stat && (
            <div style={{ padding: '4px 0 8px' }}>
              <div className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
                <span className="flex items-center gap-1.5">
                  <KademeRozet rankKey={stat.rankKey} label={stat.rankLabel} />
                  {rutbeAdi(stat.rankLabel, stat.rankKey)} · {t('ortak.xp', { xp: stat.xp })}
                </span>
                <span className="text-[color:var(--soluk)]">{stat.nextRankLabel ? t('menu.sonrakiRutbe', { rutbe: rutbeAdi(stat.nextRankLabel), xp: stat.xpToNext ?? 0 }) : t('menu.enUstRutbe')}</span>
              </div>
              <div className="xp-cubuk">
                <i style={{ width: `${bar}%` }} />
              </div>
            </div>
          )}
        </div>
        </div>

        <div className="px-5 sn-siralama-etiket" style={{ marginTop: 26 }}>
          <span className="etiket">{t('sonuc.siralama')}</span>
        </div>
        <div className="sira-liste">
          {ranking.map((r, i) => (
            <div key={r.userId} className={`sira-satir${r.rank === 1 ? ' bir' : ''}${r.userId === userId ? ' ben' : ''}`} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
              <span className="no">{r.rank}</span>
              <Avatar avatarKey={r.avatarKey} photoUrl={r.photoUrl} ad={r.displayName} boyut={40} ben={r.userId === userId} />
              <div className="min-w-0">
                <div className="ad truncate">
                  {r.displayName}
                  {r.userId === userId ? t('lobi.senEki') : ''}
                </div>
                <div className="alt2 flex items-center gap-1">
                  <KademeRozet rankKey={r.rankKey} label={r.rankLabel} boyut={14} />
                  {rutbeAdi(r.rankLabel, r.rankKey)} · {t('sonuc.dy', { d: r.correctCount, y: r.wrongCount })}
                </div>
              </div>
              <div className="p">
                {r.score}
                {r.xpGained > 0 && <small>{t('ortak.artiXp', { xp: r.xpGained })}</small>}
              </div>
            </div>
          ))}
        </div>

        {hata && <div className="hata-kutu" role="alert">{hata}</div>}
        <div className="alt-bosluk" style={{ height: 170 }} />
      </div>

      <div className="alt-cta">
        <div className="flex flex-col gap-3">
          <Button onClick={tekrarOyna} disabled={kuruluyor}>
            {t(kuruluyor ? 'menu.lobiKuruluyor' : 'sonuc.tekrarOyna')}
          </Button>
          <Button tur="uc" onClick={() => git('/menu', { replace: true })}>
            {t('ortak.anaMenuyeDon')}
          </Button>
        </div>
      </div>
    </main>
  )
}
