import { useMemo, useSyncExternalStore } from 'react'
import { cevir, dilAl, dilAyarla, dilDinle, yerelAyar, type Anahtar, type Parametre } from '../i18n'

/**
 * Arayüz dili: `const { t, dil, setDil } = useDil()` → `t('menu.lobiKur')`.
 * Dil değişince bu hook'u kullanan her bileşen yeniden çizilir.
 */
export function useDil() {
  const dil = useSyncExternalStore(dilDinle, dilAl, dilAl)
  return useMemo(() => {
    const yerel = yerelAyar(dil)
    return {
      dil,
      setDil: dilAyarla,
      t: (anahtar: Anahtar, p?: Parametre) => cevir(dil, anahtar, p),
      /** Intl yerel ayarı ('tr-TR' / 'en-GB'). */
      yerel,
      /** Sayıyı dile göre biçimler (1.250 / 1,250). */
      sayi: (n: number, o?: Intl.NumberFormatOptions) => n.toLocaleString(yerel, o),
      /** Milisaniyeyi tek ondalıklı saniyeye çevirir: "4,2 sn" / "4.2 s". */
      sn: (ms: number) => cevir(dil, 'ortak.sn', { n: (ms / 1000).toLocaleString(yerel, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }),
    }
  }, [dil])
}
