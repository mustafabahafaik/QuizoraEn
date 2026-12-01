import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useBaglanti } from '../hooks/useBaglanti'
import { useDil } from '../hooks/useDil'
import { isMock } from '../lib/client'
import Button from './Button'
import HizCizgileri from './HizCizgileri'
import { UstBar } from './Logo'

/** Yükleniyor ekranı. */
export function Yukleniyor({ sag }: { sag?: ReactNode }) {
  const { t } = useDil()
  return (
    <main className="sayfa">
      <UstBar sag={sag} />
      <div className="yukleniyor" role="status" aria-label={t('ortak.yukleniyorAria')}>
        <span />
      </div>
    </main>
  )
}

/** Tam sayfa hata ekranı: mesaj + ana menüye dön. */
export function HataEkrani({ mesaj, onTekrar }: { mesaj: string; onTekrar?: () => void }) {
  const git = useNavigate()
  const { t } = useDil()
  return (
    <main className="sayfa">
      <HizCizgileri kose="sag-kenar" ust={120} boyut={200} />
      <UstBar />
      <div className="icerik px-5 pt-6">
        <h1 className="baslik">
          {t('durum.hataBaslik')}<em>.</em>
        </h1>
        <p className="alt-metin">{mesaj}</p>
        <div className="mt-8 flex flex-col gap-3">
          {onTekrar && <Button onClick={onTekrar}>{t('ortak.tekrarDene')}</Button>}
          <Button tur="uc" onClick={() => git('/menu')}>
            {t('ortak.anaMenuyeDon')}
          </Button>
        </div>
      </div>
    </main>
  )
}

/** Bağlantı koptuğunda üstte görünen bant + sahte API rozeti. */
export function BaglantiBandi() {
  const cevrimici = useBaglanti()
  const { t } = useDil()
  return (
    <>
      {!cevrimici && (
        <div className="baglanti-bandi" role="alert">
          {t('durum.baglantiKoptu')}
        </div>
      )}
      {isMock && <span className="mock-not">DEMO</span>}
    </>
  )
}
