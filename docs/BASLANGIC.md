# QuizoraEn — Başlangıç: kim, nerede, ne yazacak

Repo Baha'nın GitHub hesabında olacak (`mustafabahafaik/quizoraen`), Berat ortak çalışan (collaborator) olarak eklenecek. Komutlar VS Code / Cursor'da **Terminal → New Terminal** ile açılan terminale yazılır. Terminal açılırken proje klasörünün açık olması gerekir.

---

## 1. Baha: repoyu kur (bir kez)

**1.1** VS Code'da **File → Open Folder → Masaüstü\QuizoraEn** klasörünü aç, sonra **Terminal → New Terminal**.

**1.2** Paketleri kur ve uygulamanın açıldığını gör:
```
npm install
npm run dev
```
Tarayıcıda `http://localhost:5173` adresini aç. `.env.local` olmadığı için uygulama sahte servisle (mock) açılır ve Quizora görünür. Bu normal. Sunucuyu durdurmak için terminalde **Ctrl + C**.

**1.3** Git'i başlat ve ilk commit'i at. Hook'u henüz açma, çünkü hook `main`'e commit'i engeller:
```
git init -b main
git add .
git commit -m "QuizoraEn: Quizora'dan başlangıç kopyası"
```

**1.4** GitHub'da boş bir repo aç: **github.com/new**
- Repository name: `quizoraen`
- Public ya da Private, ikisi de olur
- **Add a README, .gitignore ve license seçeneklerini İŞARETLEME.** Repo boş olmalı.
- **Create repository**

**1.5** Kodu GitHub'a gönder, dalları aç, hook'u şimdi aç:
```
git remote add origin https://github.com/mustafabahafaik/quizoraen.git
git push -u origin main
git branch backend
git branch frontend
git push -u origin backend frontend
git config core.hooksPath .githooks
git switch frontend
```
İlk `push`'ta GitHub girişi için tarayıcı penceresi açılabilir. Giriş yapman yeterli.

**1.6** Berat'ı ekle: repo sayfasında **Settings → Collaborators → Add people** → `beratvarlik` → davet gönder.

---

## 2. Berat: repoyu al ve Supabase'i kur (bir kez)

**2.1** Daveti kabul et (e-postadan ya da github.com/notifications üzerinden).

**2.2** Masaüstünde bir terminal aç:
```
git clone https://github.com/mustafabahafaik/quizoraen.git
cd quizoraen
npm install
git config core.hooksPath .githooks
git switch backend
```
> `core.hooksPath` ayarı klonla birlikte gelmez. Her kişi kendi bilgisayarında bir kez çalıştırmalı.

**2.3** **Yeni** bir Supabase projesi aç. Quizora'nın projesi kullanılmaz.
- supabase.com → **New project** → Name: `quizoraen`, Region: **Central EU (Frankfurt)**, veritabanı şifresini bir yere kaydet → Create
- **Authentication → Sign In / Providers → Anonymous sign-ins**: aç ve kaydet
- **Project Settings → API**: Project URL, publishable (anon) key ve secret (service role) key'i kopyala

**2.4** Proje kökünde `.env.local` dosyası oluştur. Bu dosya repoya girmez:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
VITE_USE_MOCK=false
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
```
Bağlantıyı denemek için `npx tsx scripts/ping.ts` çalıştır. Sonda `OK` görmelisin.

**2.5** Supabase'de **SQL Editor → New query** aç. `supabase/migrations` klasöründeki dosyaları **bu sırayla** çalıştır: dosyayı aç, tamamını kopyala, yapıştır, **Run**.
`0001` → `0002` → `0003` → `0004` → `0005` → `0006` → `0006b` → `0007` → `0008` → `0009` → `0010` → `0011` → `0012`

Sonra kontrol et: `npx tsx scripts/check-schema.ts`

**2.6** Baha'ya yalnızca **Project URL** ve **publishable key**'i gönder. **Secret key kimseyle paylaşılmaz**, sadece Berat'ın `.env.local` dosyasında durur.

---

## 3. Baha: kendi `.env.local` dosyası

Berat'tan URL ve publishable key gelince QuizoraEn klasörünün köküne `.env.local` dosyası oluştur:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
VITE_USE_MOCK=true
```
Berat'ın Aşama 1 işi `main`'e girene kadar `VITE_USE_MOCK=true` kalsın. O zamana kadar gerçek veritabanında İngilizce soru olmadığı için yarışlar açılamaz. Berat'ın işi girince `false` yap.

---

## 4. İlk iş bölümü: Aşama 1 (`docs/PROJE.md` §13)

**Sıra önemli.** Berat önce `src/types.ts` dosyasını (sözleşme, PROJE.md §8) günceller ve hızlıca `main`'e birleştirir, çünkü Baha'nın mock'u ve menüsü bu dosyaya bağlı. Baha bu sırada TR/EN altyapısını kurar, bu iş sözleşmeden bağımsız.

> `types.ts` `main`'e girdiğinde arayüz bir süre derlenmeyebilir (eski `Kategori` / `Sinav` tipleri kalkıyor). Baha mock'u ve sayfaları uyarlayınca derleme düzelir.

**Berat, Claude Code'a (backend dalında):**
```
docs/PROJE.md ve docs/QUIZORA-PROJE.md'yi oku. Ben Kişi A'yım (backend), backend dalındayım.
Önce PROJE.md §8'deki sözleşmeyi src/types.ts'e uygula, src/lib/api.ts derlensin; commit + push et, PR'a hazır olduğunu ISTEK-A-to-B.md'ye yaz.
Sonra Aşama 1'in backend kısmını yap: 0013 migration'ı (eng_a1..eng_b2 tabloları, games.level/topic, create_game ve quick_join için seviye+konu, get_topics),
import-questions.ts'i scripts/soru-sablonu.csv biçimine uyarla. Kendi listemde olmayan dosyaya dokunma. Küçük commit'lerle push et.
```

**Baha, Claude Code'a (frontend dalında):**
```
docs/PROJE.md'yi oku. Ben Kişi B'yim (arayüz), frontend dalındayım.
Aşama 1'deki arayüz işlerine §6'daki TR/EN altyapısıyla başla: src/i18n/tr.ts ve en.ts (aynı anahtarlar), useDil hook'u,
localStorage'da saklanan dil seçimi, üst barda ve profilde TR/EN anahtarı; mevcut ekran metinlerini t() ile taşı.
Kendi listemde olmayan dosyaya dokunma; gerekirse ISTEK-B-to-A.md'ye yaz. Küçük commit'lerle push et.
```
Berat'ın `types.ts`'i `main`'e girince Baha Claude Code'a şunu söyler: *"main'deki yenilikleri dalıma al; sonra api.mock.ts'i yeni types.ts'e uyarla ve menüyü seviye → konu akışına çevir (PROJE.md §10)."*

**Birleştirme:** `docs/GIT-REHBERI.md`'deki gibi yapılır. GitHub'da PR açılır, önce A birleştirir, sonra B. Ardından ikisi de Claude Code'a *"main'deki yenilikleri dalıma al"* der.
