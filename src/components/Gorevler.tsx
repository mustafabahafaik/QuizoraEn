import { useEffect, useRef } from 'react'
import { BONUS_ID, gorevBasligi, kalanYaz, type DailyTask, type DailyTasks } from '../hooks/gorevler'
import { useDil } from '../hooks/useDil'
import type { Anahtar } from '../i18n'
import { Konfeti } from './CalismaPaneli'
import {
  IkBayrak,
  IkCarpi,
  IkDefterCizgi,
  IkHedef,
  IkHesap,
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
      <span className="gp-ikon">{g.claimed ? <IkTik boyut={18} /> : IKON[g.id]?.()}</span>
      <div className="gp-orta">
        <b>{gorevBasligi(g)}</b>
        <div className="gp-ilerleme">
          <span className="gp-cubuk" role="progressbar" aria-valuemin={0} aria-valuemax={g.target} aria-valuenow={g.progress} aria-label={gorevBasligi(g)}>
            <i style={{ width: `${(g.progress / g.target) * 100}%` }} />
          </span>
          <small>
            {g.progress}/{g.target}
          </small>
        </div>
        {durum === 'devam' && KISAYOL[g.id] && (
          <button type="button" className="gp-kisayol" onClick={() => onKisayol(g.id)}>
            {t(KISAYOL[g.id])} <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
      <div className="gp-sag">
        {durum === 'devam' && <span className="gp-xp">{t('ortak.artiXp', { xp: g.xp })}</span>}
        {durum === 'hazir' && (
          <button type="button" className="gp-al" disabled={aliniyor !== null} onClick={e => onAl(g.id, e.currentTarget)}>
            {aliniyor === g.id ? t('gorev.aliniyor') : t('gorev.al', { xp: g.xp })}
          </button>
        )}
        {durum === 'alindi' && <span className="gp-alindi">{t('gorev.alindi')}</span>}
      </div>
    </li>
  )
}

/** Görev paneli: mobilde alttan açılan sayfa, web'de sağdan yan panel. */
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

  return (
    <div className="gp-kap" role="presentation">
      <div className="gp-perde" onClick={onKapat} aria-hidden="true" />
      <section className="gp-panel" role="dialog" aria-modal="true" aria-labelledby="gp-baslik">
        {kutlama && <Konfeti />}
        <span className="gp-tutamak" aria-hidden="true" />
        <header className="gp-ust">
          <div className="min-w-0">
            <h2 id="gp-baslik">{t('gorev.baslik')}</h2>
            <p>
              {veri ? tarihYaz(veri.date, yerel) : ''} · {t('gorev.yenilenmesineOn')} <b>{kalanYaz(kalanMs)}</b>
            </p>
          </div>
          <button type="button" className="cz-kapat" ref={kapatBtn} aria-label={t('gorev.paneliKapat')} onClick={onKapat}>
            <IkCarpi boyut={20} />
          </button>
        </header>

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
              <span className="gp-ikon">{bonusDurum === 'alindi' ? <IkTik boyut={18} /> : <IkKupa />}</span>
              <div className="gp-orta">
                <b>{t('gorev.bonusBaslik', { xp: b?.xp ?? 50 })}</b>
                <small>{t(bonusDurum === 'kilitli' ? 'gorev.bonusKilitli' : bonusDurum === 'hazir' ? 'gorev.bonusHazir' : 'gorev.bonusAlindi')}</small>
              </div>
              <div className="gp-sag">
                {bonusDurum === 'hazir' ? (
                  <button type="button" className="gp-al" disabled={aliniyor !== null} onClick={e => onAl(BONUS_ID, e.currentTarget)}>
                    {aliniyor === BONUS_ID ? t('gorev.aliniyor') : t('gorev.al', { xp: b?.xp ?? 50 })}
                  </button>
                ) : bonusDurum === 'alindi' ? (
                  <span className="gp-alindi">{t('gorev.alindi')}</span>
                ) : (
                  <span className="gp-xp">{t('ortak.artiXp', { xp: b?.xp ?? 50 })}</span>
                )}
              </div>
            </div>
          </>
        )}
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
