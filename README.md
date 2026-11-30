# QuizoraEn

Quizora'nın İngilizce kursu için uyarlanan sürümü: CEFR seviyesine (A1–B2) ve konuya göre sorular, arkadaş lobisi + öğretmenin tüm sınıfı tek yarışa aldığı sınıf modu, TR/EN arayüz.

> 🚧 Yapım aşamasında. Kod şu an Quizora'nın kopyası; uyarlama `docs/PROJE.md`'deki yol haritasına göre yapılıyor.
> Quizora'nın kendisi ayrı bir projedir ve bu repodan etkilenmez.

## Belgeler
- [`docs/PROJE.md`](docs/PROJE.md): kararlar, seviye/konu yapısı, sınıf modu, TR/EN, sözleşme değişiklikleri, yol haritası
- [`docs/QUIZORA-PROJE.md`](docs/QUIZORA-PROJE.md): Quizora'nın özgün belgesi (RPC'ler, puan, XP, ekran sözleşmesi)
- [`docs/GIT-REHBERI.md`](docs/GIT-REHBERI.md): dal ve PR kuralları
- [`scripts/soru-sablonu.csv`](scripts/soru-sablonu.csv): İngilizce soru şablonu (seviye, konu, 4 şık)

## İlk kurulum
1. `npm install`
2. `git init`, ilk commit, GitHub'da yeni repo, `main` + `backend` + `frontend` dalları
3. İlk commit'ten **sonra** hook'u aç: `git config core.hooksPath .githooks` (hook `main`'e doğrudan commit'i engeller)
4. Yeni bir Supabase projesi aç (Frankfurt, anonim giriş açık) ve `.env.example`'a bakarak `.env.local` oluştur. Quizora'nın anahtarlarını kullanma.
5. `supabase/migrations` dosyalarını numara sırasıyla SQL Editor'de çalıştır, sonra `npx tsx scripts/check-schema.ts`
6. `npm run dev`

## Ekip
- Backend (Kişi A)
- Arayüz ve tasarım (Kişi B): mustafabahafaik
