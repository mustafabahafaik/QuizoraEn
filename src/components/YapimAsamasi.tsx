import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import DamarArkaPlan from './DamarArkaPlan'
import { UstBar } from './Logo'

/** B3'te dolacak sayfaların geçici iskeleti: rota çalışıyor mu görmek için. */
export default function YapimAsamasi({ baslik, children }: { baslik: string; children?: ReactNode }) {
  const { code } = useParams()
  return (
    <main className="sayfa">
      <DamarArkaPlan yogunluk="sakin" />
      <UstBar sag={<span className="etiket">{code ? `${baslik} · ${code}` : baslik}</span>} />
      <div className="px-5 pt-4">
        <h1 className="baslik">
          {baslik}
          <em>.</em>
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--soluk)]">Bu ekran B3 adımında yapılacak.</p>
        {children}
      </div>
    </main>
  )
}
