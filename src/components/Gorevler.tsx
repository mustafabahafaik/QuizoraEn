import { useEffect, useRef } from 'react'
import { BONUS_ID, gorevBasligi, kalanYaz, type DailyTask, type DailyTasks } from '../hooks/gorevler'
import { useDil } from '../hooks/useDil'
import type { Anahtar } from '../i18n'
import { Konfeti } from './CalismaPaneli'
import '../styles/gorevler.css'
import {
  IkBayrak,
  IkCarpi,
  IkDefterCizgi,
  IkHedef,
  IkHesap,
  IkKilit,
  IkKisiler,
  IkKupa,
  IkOnay,
  IkSimsekCizgi,
  IkTakvim,
  IkTik,
} from './Ikon'

const IKON: Record<string, () => React.ReactNode> = {
  math10: () => <IkHesap />,
  topics2: () => <IkHesap />,
  class1: () => <IkKisiler />,
  win1: () => <IkKupa />,
  correct5: () => <IkOnay />,
  friends2: () => <IkKisiler />,
  notebook3: () => <IkDefterCizgi />,
  acc70: () => <IkHedef />,
  quick1: () => <IkSimsekCizgi />,
  games3: () => <IkBayrak />,
}

/** Devam eden görevin kısayolu (Menü yönlendirir): çeviri anahtarı. */
export const KISAYOL: Record<string, Anahtar> = {
  math10: 'gorev.oyna',
  topics2: 'gorev.oyna',
  win1: 'gorev.oyna',
  correct5: 'gorev.oyna',
  acc70: 'gorev.oyna',
  games3: 'gorev.oyna',
  friends2: 'gorev.lobiKur',
  quick1: 'gorev.hemenKatil',
  notebook3: 'gorev.defterGit',
  class1: 'gorev.kodlaKatil',
}

function tarihYaz(gun: string, yerel: string): string {
  try {
    return new Date(`${gun}T12:00:00Z`).toLocaleDateString(yerel, { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul' })
  } catch {
    return gun
  }
}

/** Menünün üstündeki kompakt kart: "2/3 tamamlandı", canlı geri sayım, 3 ince çubuk. */
export function GorevKarti({ veri, tamam, kalanMs, bekleyen, onAc }: { veri: DailyTasks | null; tamam: number; kalanMs: number; bekleyen: boolean; onAc: () => void }) {
  const { t } = useDil()
  return (
    <button type="button" className={`gorev-kart${bekleyen ? ' bekliyor' : ''}`} onClick={onAc} aria-haspopup="dialog" aria-label={t('gorev.kartAria', { n: tamam }) + (bekleyen ? t('gorev.kartAriaOdul') : '')}>
      <span className="gk-ikon">
        <IkTakvim />
      </span>
      <span className="gk-orta">
        <span className="gk-ust">
          <b>{t('gorev.baslik')}</b>
          {bekleyen && <span className="gk-rozet">{t('gorev.odulunuAl')}</span>}
        </span>
        <span className="gk-alt">
          <span>{veri ? t('gorev.tamamlandi', { n: tamam }) : '…'}</span>
          <span className="gk-sure">{t('gorev.yenilenmesine', { sure: kalanYaz(kalanMs) })}</span>
        </span>
        <span className="gk-cubuklar" aria-hidden="true">
          {(veri?.tasks ?? [null, null, null]).map((t, i) => (
            <i key={t?.id ?? i} className={t?.completed ? 'tamam' : ''}>
              <b style={{ width: t ? `${(t.progress / t.target) * 100}%` : 0 }} />
            </i>
          ))}
        </span>
      </span>
    </button>
  )
}

interface PanelProps {
  veri: DailyTasks | null
  hata: boolean
  kalanMs: number
  aliniyor: string | null
  kutlama: boolean
  onKapat: () => void
  onAl: (id: string, kaynak: HTMLElement) => void
  onKisayol: (id: string) => void
  onYenile: () => void
}

function GorevSatiri({ t: g, aliniyor, onAl, onKisayol }: { t: DailyTask; aliniyor: string | null; onAl: PanelProps['onAl']; onKisayol: PanelProps['onKisayol'] }) {
  const { t } = useDil()
  const durum = g.claimed ? 'alindi' : g.completed ? 'hazir' : 'devam'
  return (
    <li className={`gp-satir ${durum}`}>
      <span className="gp-ikon">
        {g.claimed ? <IkTik boyut={24} /> : IKON[g.id]?.()}
        {durum === 'hazir' && (
          <span className="gp-tamam-isaret" role="img" aria-label={t('gorev.tamam')}>
            <IkTik boyut={14} />
          </span>
        )}
      </span>
      <div className="gp-orta">
        <b>{gorevBasligi(g)}</b>
        <div className="gp-ilerleme">
          <span className="gp-cubuk" role="progressbar" aria-valuemin={0} aria-valuemax={g.target} aria-valuenow={g.progress} aria-label={gorevBasligi(g)}>
            <i style={{ width: `${(g.progress / g.target) * 100}%` }} />
          </span>
          <span className="gp-sayac">
            {g.progress}/{g.target}
          </span>
        </div>
        {durum === 'devam' && KISAYOL[g.id] && (
          <button type="button" className="gp-kisayol" onClick={() => onKisayol(g.id)}>
            {t(KISAYOL[g.id])} <span aria-hidden="true">→</span>
          </button>
        )}
        {durum === 'hazir' && (
          <button type="button" className="gp-al" disabled={aliniyor !== null} onClick={e => onAl(g.id, e.currentTarget)}>
            {aliniyor === g.id ? t('gorev.aliniyor') : t('gorev.odulAl')}
          </button>
        )}
      </div>
      <div className="gp-sag">
        {durum === 'alindi' ? (
          <span className="gp-alindi">
            <IkTik boyut={16} /> {t('gorev.alindi')}
          </span>
        ) : (
          <span className="gp-xp">{t('ortak.artiXp', { xp: g.xp })}</span>
        )}
      </div>
    </li>
  )
}

/** "0/3 tamamlandı" halkası (başlık bandında, beyaz). */
function IlerlemeHalkasi({ n, toplam }: { n: number; toplam: number }) {
  const { t } = useDil()
  const r = 25
  const cevre = 2 * Math.PI * r
  const oran = toplam ? Math.min(1, n / toplam) : 0
  return (
    <div className="gp-halka" role="img" aria-label={t('gorev.tamamlandi', { n })}>
      <span className="gp-halka-daire" aria-hidden="true">
        <svg viewBox="0 0 60 60">
          <circle className="iz" cx="30" cy="30" r={r} />
          <circle className="dolu" cx="30" cy="30" r={r} strokeDasharray={cevre} strokeDashoffset={cevre * (1 - oran)} />
        </svg>
        <b>
          {n}/{toplam}
        </b>
      </span>
      <small aria-hidden="true">{t('gorev.tamamlandiKisa')}</small>
    </div>
  )
}

/** Görev paneli: telefonda tam ekran, tablette 480px, masaüstünde 560px sağdan çekmece. */
export function GorevPaneli({ veri, hata, kalanMs, aliniyor, kutlama, onKapat, onAl, onKisayol, onYenile }: PanelProps) {
  const kapatBtn = useRef<HTMLButtonElement>(null)
  const { t, yerel } = useDil()
  useEffect(() => {
    kapatBtn.current?.focus()
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && onKapat()
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onKapat])

  const b = veri?.bonus
  const bonusDurum = !b ? 'kilitli' : b.claimed ? 'alindi' : b.completed ? 'hazir' : 'kilitli'
  const tamam = veri?.tasks.filter(x => x.completed).length ?? 0

  return (
    <div className="gp-kap" role="presentation">
      <div className="gp-perde" onClick={onKapat} aria-hidden="true" />
      <section className="gp-panel" role="dialog" aria-modal="true" aria-labelledby="gp-baslik">
        {kutlama && <Konfeti />}
        {/* Lacivert başlık bandı: alt kenarı logodaki gibi hafif yatık */}
        <header className="gp-ust">
          <div className="gp-ust-metin">
            <h2 id="gp-baslik">{t('gorev.baslik')}</h2>
            <p>
              {veri ? tarihYaz(veri.date, yerel) : ''} · {t('gorev.yenilenmesineOn')} <b>{kalanYaz(kalanMs)}</b>
            </p>
          </div>
          {veri && <IlerlemeHalkasi n={tamam} toplam={veri.tasks.length} />}
          <button type="button" className="gp-kapat" ref={kapatBtn} aria-label={t('gorev.paneliKapat')} onClick={onKapat}>
            <IkCarpi boyut={22} />
          </button>
        </header>

        <div className="gp-govde">
          {hata ? (
            <div className="hata-kutu" role="alert">
              {t('gorev.yuklenemedi')}{' '}
              <button type="button" className="underline" onClick={onYenile}>
                {t('ortak.tekrarDene')}
              </button>
            </div>
          ) : !veri ? (
            <div className="gp-iskelet" aria-busy="true">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <>
              {kutlama && (
                <p className="gp-kutlama" role="status">
                  {t('gorev.hepsiTamam')}
                </p>
              )}
              <ul className="gp-liste">
                {veri.tasks.map(t => (
                  <GorevSatiri key={t.id} t={t} aliniyor={aliniyor} onAl={onAl} onKisayol={onKisayol} />
                ))}
              </ul>
              <div className={`gp-bonus ${bonusDurum}`}>
                <span className="gp-ikon">{bonusDurum === 'alindi' ? <IkTik boyut={24} /> : bonusDurum === 'kilitli' ? <IkKilit boyut={26} /> : <IkKupa boyut={26} />}</span>
                <div className="gp-orta">
                  <b>{t('gorev.bonusBaslik', { xp: b?.xp ?? 50 })}</b>
                  <small>{t(bonusDurum === 'kilitli' ? 'gorev.bonusKilitli' : bonusDurum === 'hazir' ? 'gorev.bonusHazir' : 'gorev.bonusAlindi')}</small>
                </div>
                <div className="gp-sag">
                  {bonusDurum === 'hazir' ? (
                    <button type="button" className="gp-al" disabled={aliniyor !== null} onClick={e => onAl(BONUS_ID, e.currentTarget)}>
                      {aliniyor === BONUS_ID ? t('gorev.aliniyor') : t('gorev.odulAl')}
                    </button>
                  ) : bonusDurum === 'alindi' ? (
                    <span className="gp-alindi">
                      <IkTik boyut={16} /> {t('gorev.alindi')}
                    </span>
                  ) : (
                    <span className="gp-ikon-kupa" aria-hidden="true">
                      <IkKupa boyut={26} />
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

/** Sonuç / çalışma modu bandı: "Görev ilerledi: 5 doğru cevap ver (5/5) ✓ Ödülünü al →" */
export function GorevBandi({ gorev, onAl }: { gorev: DailyTask; onAl: () => void }) {
  const { t } = useDil()
  return (
    <div className={`gorev-bandi${gorev.completed ? ' tamam' : ''}`} role="status">
      <span className="gb-ikon">{IKON[gorev.id]?.()}</span>
      <span className="gb-metin">
        {t('gorev.ilerledi')} <b>{gorevBasligi(gorev)}</b> ({gorev.progress}/{gorev.target}){gorev.completed ? ' ✓' : ''}
      </span>
      {gorev.completed && !gorev.claimed && (
        <button type="button" className="gb-al" onClick={onAl}>
          {t('gorev.odulAl')} <span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  )
}
