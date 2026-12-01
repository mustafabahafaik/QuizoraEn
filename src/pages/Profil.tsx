import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Avatar, { AVATAR_KEYS, avatarAnahtari } from '../components/Avatar'
import AvatarSecici from '../components/AvatarSecici'
import Button from '../components/Button'
import DilAnahtari from '../components/DilAnahtari'
import DevreHatlari from '../components/DevreHatlari'
import { BaglantiBandi, Yukleniyor } from '../components/Durum'
import { IkKamera, IkOk } from '../components/Ikon'
import KademeRozet from '../components/KademeRozet'
import { UstBar } from '../components/Logo'
import { hataMesaji } from '../hooks/hata'
import { useDil } from '../hooks/useDil'
import { useSession } from '../hooks/useSession'
import { rutbeAdi } from '../hooks/rutbe'
import { api } from '../lib/client'
import type { MyStats } from '../types'

const AD_EN_AZ = 2
const AD_EN_COK = 20

/** Güvenli yönlendirme: yalnızca uygulama içi yollar. */
function sonrakiYol(ham: string | null): string {
  return ham && ham.startsWith('/') && !ham.startsWith('//') ? ham : '/menu'
}

export default function Profil() {
  const git = useNavigate()
  const [params] = useSearchParams()
  const sonra = sonrakiYol(params.get('sonra'))
  const { profile, loading } = useSession()
  const { t } = useDil()

  const [ad, setAd] = useState('')
  const [avatar, setAvatar] = useState<string | null>(null)
  const [foto, setFoto] = useState<File | null>(null)
  const [fotoUrl, setFotoUrl] = useState<string | null>(null)
  const [stat, setStat] = useState<MyStats | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const [zipla, setZipla] = useState(0)
  const dosya = useRef<HTMLInputElement>(null)
  const dolduruldu = useRef(false)

  // Profil gelince formu bir kez doldur; yoksa rastgele avatar öner.
  useEffect(() => {
    if (loading || dolduruldu.current) return
    dolduruldu.current = true
    if (profile) {
      setAd(profile.displayName)
      setAvatar(avatarAnahtari(profile.avatarKey))
      setFotoUrl(profile.photoUrl)
    } else {
      setAvatar(AVATAR_KEYS[Math.floor(Math.random() * AVATAR_KEYS.length)])
    }
  }, [loading, profile])

  useEffect(() => {
    api.getMyStats().then(setStat, () => {})
  }, [])

  // Seçilen dosyanın önizlemesi
  useEffect(() => {
    if (!foto) return
    const url = URL.createObjectURL(foto)
    setFotoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [foto])

  const temizAd = ad.trim()
  const gecerli = temizAd.length >= AD_EN_AZ && temizAd.length <= AD_EN_COK
  const yeni = !profile
  const onizlemeAd = useMemo(() => temizAd || t('profil.varsayilanAd'), [temizAd, t])

  function avatarSec(k: string) {
    setAvatar(k)
    setFoto(null)
    setFotoUrl(null)
    setZipla(z => z + 1)
  }

  function dosyaSec(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) return setHata(t('profil.fotoSec'))
    if (f.size > 5 * 1024 * 1024) return setHata(t('profil.fotoBuyuk'))
    setHata(null)
    setFoto(f)
    setZipla(z => z + 1)
  }

  async function kaydet() {
    if (!gecerli) {
      setHata(t('profil.adUzunluk', { min: AD_EN_AZ, max: AD_EN_COK }))
      return
    }
    setKaydediliyor(true)
    setHata(null)
    try {
      await api.saveProfile({ displayName: temizAd, avatarKey: avatar, photoFile: foto ?? undefined })
      git(sonra, { replace: true })
    } catch (e) {
      setHata(hataMesaji(e))
      setKaydediliyor(false)
    }
  }

  if (loading) return <Yukleniyor />

  return (
    <main className="sayfa pf-sayfa">
      <BaglantiBandi />
      <DevreHatlari kose="sag-kenar" ust={116} boyut={200} />
      <DevreHatlari kose="sol-kenar" ust={300} boyut={150} />
      <div className="icerik">
        <UstBar
          sag={<span className="etiket">{t(yeni ? 'profil.adim1' : 'profil.etiket')}</span>}
          geri={() => git(yeni ? '/' : '/menu')}
          geriEtiket={t(yeni ? 'ortak.acilisaDon' : 'ortak.anaMenuyeDon')}
          dil={false}
        />
        <div className="pf-sol">
        <div className="px-5 pt-2">
          <h1 className="baslik">
            {t('profil.baslik1')}{' '}
            <br />
            {t('profil.baslik2')}<em>?</em>
          </h1>
          <p className="alt-metin">{t('profil.altMetin')}</p>
        </div>

        <div className="oyuncu-karti kart">
          <div className="kart-bant">
            <span className="kb-baslik"><span>{t('profil.oyuncuKarti')}</span></span><span className="sag">{stat ? t('ortak.xp', { xp: stat.xp }) : ''}</span>
          </div>
          <div className="govde">
            <span key={zipla} className={zipla ? 'zipla' : ''} style={{ display: 'inline-flex', borderRadius: '50%' }}>
              <Avatar avatarKey={avatar} photoUrl={fotoUrl} ad={onizlemeAd} boyut={104} ben />
            </span>
            <div className="min-w-0">
              <div className="isim">{onizlemeAd}</div>
              {stat && (
                <div className="bilgi">
                  <KademeRozet rankKey={stat.rankKey} label={stat.rankLabel} />
                  <span>{rutbeAdi(stat.rankLabel, stat.rankKey)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        </div>
        <div className="pf-sag">
        <div className="px-5 pf-avatar-etiket" style={{ marginTop: 28 }}>
          <span className="etiket">{t('profil.avatar')}</span>
        </div>
        <div className="mt-3 px-5 pf-izgara">
          <AvatarSecici secili={foto || fotoUrl ? null : avatar} onSec={avatarSec} />
        </div>
        <button type="button" className="yukle-btn" aria-pressed={Boolean(fotoUrl)} onClick={() => dosya.current?.click()}>
          <IkKamera />
          {t(fotoUrl ? 'profil.fotoDegistir' : 'profil.fotoYukle')}
        </button>
        <input ref={dosya} type="file" accept="image/*" hidden onChange={dosyaSec} />

        <div className="alan">
          <label className="etiket" htmlFor="ad-in">
            {t('profil.adin')}
          </label>
          <div className="isim-giris">
            <input
              id="ad-in"
              value={ad}
              maxLength={AD_EN_COK}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={t('profil.adOrnek')}
              onChange={e => setAd(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && kaydet()}
            />
            <span className="sayac">
              {ad.length}/{AD_EN_COK}
            </span>
          </div>
        </div>
        <div className="alan">
          <span className="etiket">
            {t('dil.etiket')}
          </span>
          <DilAnahtari buyuk />
          <p className="ipucu pf-dil-not">{t('profil.dilAciklama')}</p>
        </div>
        {hata && <div className="hata-kutu" role="alert">{hata}</div>}
        </div>
        <div className="alt-bosluk" />
      </div>

      <div className="alt-cta">
        <Button onClick={kaydet} disabled={kaydediliyor || !gecerli} ikonSag={<IkOk />}>
          {t(kaydediliyor ? 'profil.kaydediliyor' : yeni ? 'profil.devam' : 'profil.kaydet')}
        </Button>
      </div>
    </main>
  )
}
