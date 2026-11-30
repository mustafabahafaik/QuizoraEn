import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { dersAdi, macAnalizi } from '../hooks/analiz'
import { useDil } from '../hooks/useDil'
import type { ReviewItem } from '../types'
import Button from './Button'
import { IkParilti } from './Ikon'

/**
 * Sonuç ekranı "Maç analizi": ders çubukları (doğru/toplam, %), 3 küçük istatistik ve kurallarla
 * üretilen "Akıllı öneri". Veri getGameReview'den; hesaplama analiz.ts'te.
 */
export default function MacAnalizi({ liste, onSoruAc }: { liste: ReviewItem[] | null; onSoruAc: (position: number) => void }) {
  const git = useNavigate()
  const { t, sn } = useDil()
  const a = useMemo(() => (liste?.length ? macAnalizi(liste) : null), [liste])

  if (!liste) {
    return (
      <section className="mac-analiz" aria-label={t('analiz.mac')} aria-busy="true">
        <span className="etiket">{t('analiz.mac')}</span>
        <div className="ma-iskelet" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </section>
    )
  }
  if (!a) return null

  return (
    <section className="mac-analiz" aria-label={t('analiz.mac')}>
      <span className="etiket">{t('analiz.mac')}</span>

      <ul className="ma-dersler">
        {a.dersler.map((d, i) => (
          <li key={d.ders} style={{ '--i': i } as React.CSSProperties}>
            <div className="ma-ders-ust">
              <span className="ma-ad">{d.ad}</span>
              {d.ders === a.enGuclu && <span className="ma-etiket guclu">{t('analiz.enGuclu')}</span>}
              {d.ders === a.enZayif && <span className="ma-etiket zayif">{t('analiz.calismalisin')}</span>}
              <span className="ma-oran">
                {t('analiz.oran', { d: d.dogru, t: d.toplam, y: d.yuzde })}
              </span>
            </div>
            <div className="ma-cubuk" role="img" aria-label={t('analiz.cubukAria', { ad: d.ad, t: d.toplam, d: d.dogru, y: d.yuzde })}>
              <i style={{ width: `${d.yuzde}%` }} />
            </div>
          </li>
        ))}
      </ul>

      <div className="ma-istat">
        <div className="ma-kutu">
          <span>{t('analiz.ortSure')}</span>
          <b>{a.ortSureMs !== null ? sn(a.ortSureMs) : '—'}</b>
        </div>
        <div className="ma-kutu">
          <span>{t('analiz.enHizliDogru')}</span>
          <b>{a.enHizliDogru ? sn(a.enHizliDogru.ms) : '—'}</b>
          {a.enHizliDogru && <small>{dersAdi(a.enHizliDogru.ders)}</small>}
        </div>
        {a.enUzun ? (
          <button type="button" className="ma-kutu ma-tik" onClick={() => onSoruAc(a.enUzun!.position)} aria-label={t('analiz.enUzunAria', { n: a.enUzun.position + 1, sure: sn(a.enUzun.ms) })}>
            <span>{t('analiz.enUzun')}</span>
            <b>{sn(a.enUzun.ms)}</b>
            <small>
              {dersAdi(a.enUzun.ders)} · {t('analiz.soruNo', { n: a.enUzun.position + 1 })} <em aria-hidden="true">›</em>
            </small>
          </button>
        ) : (
          <div className="ma-kutu">
            <span>{t('analiz.enUzun')}</span>
            <b>—</b>
          </div>
        )}
      </div>

      <div className="ma-oneri">
        <span className="ma-oneri-ikon">
          <IkParilti />
        </span>
        <div className="min-w-0 flex-1">
          <b>{t('analiz.akilliOneri')}</b>
          {a.oneriler.map((o, i) => (
            <p key={i}>{o.metin}</p>
          ))}
          {a.oneriler
            .filter(o => o.eylem)
            .slice(0, 1)
            .map(o => (
              <Button key="eylem" tur="iki" className="ma-eylem" onClick={() => git('/yanlislarim/coz', { state: { ders: o.eylem!.ders, konu: o.eylem!.konu } })}>
                {o.eylem!.etiket} →
              </Button>
            ))}
        </div>
      </div>

      <Link to="/performans" className="ma-tum">
        {t('analiz.tumAnalizim')} <span aria-hidden="true">→</span>
      </Link>
    </section>
  )
}
