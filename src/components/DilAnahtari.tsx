import { useDil } from '../hooks/useDil'
import { DILLER, type Dil } from '../i18n'

const AD: Record<Dil, 'dil.tr' | 'dil.en'> = { tr: 'dil.tr', en: 'dil.en' }

/**
 * TR / EN anahtarı. `buyuk`: profil formundaki geniş hâli.
 * Üst bardaki hâl dar ekranda (<520px, CSS) tek düğmeye iner: seçili dili gösterir, dokununca diğerine geçer.
 */
export default function DilAnahtari({ buyuk = false, koyu = false }: { buyuk?: boolean; koyu?: boolean }) {
  const { dil, setDil, t } = useDil()
  const diger: Dil = dil === 'tr' ? 'en' : 'tr'
  const sinif = `${buyuk ? ' buyuk' : ''}${koyu ? ' koyu' : ''}`
  return (
    <>
      <div className={`dil-anahtar${sinif}`} role="radiogroup" aria-label={t('dil.etiket')}>
        {DILLER.map(d => (
          <button key={d} type="button" role="radio" aria-checked={dil === d} lang={d} title={t(AD[d])} onClick={() => setDil(d)}>
            {buyuk ? t(AD[d]) : d.toUpperCase()}
          </button>
        ))}
      </div>
      {!buyuk && (
        <button
          type="button"
          className={`dil-tek${sinif}`}
          aria-label={`${t('dil.etiket')}: ${t(AD[dil])} → ${t(AD[diger])}`}
          onClick={() => setDil(diger)}
        >
          {dil.toUpperCase()}
        </button>
      )}
    </>
  )
}
