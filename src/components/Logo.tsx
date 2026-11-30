import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useDil } from '../hooks/useDil'
import DilAnahtari from './DilAnahtari'
import { IkGeri } from './Ikon'
import SesButonu from './SesButonu'

/**
 * English Express logosu + altında ürün etiketi ("Quiz Arena", i18n: marka.urun). Ana sayfaya götürür.
 * Görsel 440×72: yükseklik CSS'te ekrana göre 26 → 34px; kaynak bunun ≥2 katı olduğundan retina'da keskin kalır.
 */
export default function Logo({ className = '' }: { className?: string }) {
  const { t } = useDil()
  return (
    <Link to="/" className={`logo ${className}`} aria-label={t('ortak.anaSayfa')}>
      <img className="logo-gorsel" src="/brand/english-express-logo.png" alt="English Express" width={440} height={72} decoding="async" draggable={false} />
      <span className="logo-urun">{t('marka.urun')}</span>
    </Link>
  )
}

/** Yuvarlak geri butonu (40px daire, 44px dokunma alanı). */
export function GeriButonu({ onClick, etiket }: { onClick: () => void; etiket: string }) {
  return (
    <button type="button" className="geri-daire" aria-label={etiket} onClick={onClick}>
      <IkGeri />
    </button>
  )
}

/**
 * Sayfa üst çubuğu: solda (isteğe bağlı geri +) logo, sağda isteğe bağlı öğe (adım, buton, rozet) + dil anahtarı + ses butonu.
 * `dil={false}`: dil anahtarı gizlenir (sayfada başka yerde varsa, ör. profil formu).
 */
export function UstBar({ sag, geri, geriEtiket, dil = true }: { sag?: ReactNode; geri?: () => void; geriEtiket?: string; dil?: boolean }) {
  const { t } = useDil()
  return (
    <header className="ust-bar">
      {geri ? (
        <div className="ust-sol">
          <GeriButonu onClick={geri} etiket={geriEtiket ?? t('ortak.geriDon')} />
          <Logo />
        </div>
      ) : (
        <Logo />
      )}
      <div className="ust-sag">
        {sag}
        {dil && <DilAnahtari />}
        <SesButonu />
      </div>
    </header>
  )
}
