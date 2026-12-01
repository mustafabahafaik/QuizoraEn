import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import CalismaPaneli, { DefterTemiz } from '../components/CalismaPaneli'
import DevreHatlari from '../components/DevreHatlari'
import { HataEkrani, Yukleniyor } from '../components/Durum'
import { getMistakes, tekrarSec, type MistakeItem } from '../hooks/defter'
import { useDil } from '../hooks/useDil'
import { useSes } from '../hooks/useSes'
import { useWeb } from '../hooks/useWeb'
import type { Seviye } from '../types'

/**
 * /yanlislarim/coz: çalışma modu (mobilde tam sayfa). Sorular state'ten gelir; yoksa defterden 10 tane seçilir
 * (state.seviye verilirse yalnızca o seviyeden; state.konu da varsa o konudan, konuda soru yoksa seviyeden).
 */
export default function Coz() {
  const git = useNavigate()
  const web = useWeb()
  const durum = useLocation().state as { sorular?: MistakeItem[]; seviye?: Seviye; konu?: string } | null
  const gelen = durum?.sorular
  const seviyeFiltre = durum?.seviye
  const konuFiltre = durum?.konu
  const [sorular, setSorular] = useState<MistakeItem[] | null>(gelen?.length ? gelen : null)
  const [tur, setTur] = useState(0)
  const [hata, setHata] = useState(false)
  const { muzikModu } = useSes()
  const { t } = useDil()
  useEffect(() => muzikModu('sakin'), [muzikModu])

  useEffect(() => {
    if (sorular) return
    getMistakes(seviyeFiltre ? { level: seviyeFiltre } : undefined).then(
      l => {
        // Konu süzgeci istemcide: konuda soru kalmadıysa seviyenin tümü
        const konuda = konuFiltre ? l.filter(m => m.topic === konuFiltre) : l
        setSorular(tekrarSec(konuda.length ? konuda : l))
      },
      () => setHata(true),
    )
  }, [sorular, seviyeFiltre, konuFiltre])

  if (hata) return <HataEkrani mesaj={t('ortak.yuklenemedi')} onTekrar={() => setHata(false)} />
  if (!sorular) return <Yukleniyor />

  return (
    <main className="sayfa cz-sayfa">
      <DevreHatlari kose="sag-kenar" ust={300} boyut={200} soluk />
      <div className="icerik">
        {sorular.length === 0 ? (
          <DefterTemiz onDon={() => git('/menu')} />
        ) : (
          <CalismaPaneli
            key={tur}
            sorular={sorular}
            panel={web}
            onKapat={() => git('/yanlislarim')}
            onDeftereDon={() => git('/yanlislarim')}
            onYeniden={k => {
              setSorular(k)
              setTur(t => t + 1)
            }}
          />
        )}
      </div>
    </main>
  )
}
