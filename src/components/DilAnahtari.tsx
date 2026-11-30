import { useDil } from '../hooks/useDil'
import { DILLER } from '../i18n'

/** TR / EN anahtarı. `buyuk`: profil formundaki geniş hâli. */
export default function DilAnahtari({ buyuk = false, koyu = false }: { buyuk?: boolean; koyu?: boolean }) {
  const { dil, setDil, t } = useDil()
  return (
    <div className={`dil-anahtar${buyuk ? ' buyuk' : ''}${koyu ? ' koyu' : ''}`} role="radiogroup" aria-label={t('dil.etiket')}>
      {DILLER.map(d => (
        <button key={d} type="button" role="radio" aria-checked={dil === d} lang={d} title={t(d === 'tr' ? 'dil.tr' : 'dil.en')} onClick={() => setDil(d)}>
          {buyuk ? t(d === 'tr' ? 'dil.tr' : 'dil.en') : d.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
