# QuizoraEn — Proje Belgesi (taslak v0.1, 30 Kasım 2026)

> Quizora'nın özgün proje belgesi `docs/QUIZORA-PROJE.md` dosyasında duruyor. Bu belgede "Quizora'daki gibi" denen her şeyin ayrıntısı (RPC'ler, hata mesajları, ekran sözleşmesi) oradadır. `ENTEGRASYON.md`, `SORU-EKLEME.md` ve `YAYIN.md` şimdilik Quizora'nın hâlidir ve Kişi A tarafından uyarlanacak.

Quizora'nın İngilizce kursu için uyarlanmış **ayrı** sürümü. Aynı görsel dil ve aynı oyun mekaniği korunuyor: aynı 10 soru, eş zamanlı yarış, hız bonuslu puan, 2× mod, XP/rank. Sorular YKS/LGS yerine **CEFR seviyesine ve konuya** göre geliyor. Buna ek olarak öğretmenin tüm sınıfı tek yarışa alabileceği bir **sınıf modu** var.

**Quizora'ya dokunulmaz.** Yeni proje için ayrı GitHub reposu, ayrı Supabase projesi ve ayrı Vercel projesi açılır. Quizora'nın kodu başlangıç noktası olarak kopyalanır, sonra iki proje bağımsız ilerler.

---

## 1. Kararlar

| Konu | Karar |
|---|---|
| Seviyeler | CEFR: **A1, A2, B1, B2** |
| Seçim akışı | Seviye → konu (ya da "Karışık": seviyenin tüm konuları) |
| Lobi | 5 kişilik arkadaş lobisi + Hemen Katıl **kalır**; ek olarak **öğretmen sınıf modu** (30 öğrenciye kadar) |
| Soru ekleme | v1: CSV ile (Quizora'daki `import-questions` uyarlanır). Öğretmen paneli v2'de |
| Arayüz dili | **TR / EN seçilebilir** (sorular her zaman İngilizce) |
| Soru biçimi | 4 şık (A–D), görsel isteğe bağlı. Dinleme (ses) soruları v2'de |
| Altyapı | Ayrı repo + ayrı Supabase + ayrı Vercel |

## 2. Quizora'dan ne kalır, ne değişir

| Aynen kalır | Değişir | Yeni |
|---|---|---|
| Anonim giriş, profil, avatar | YKS/LGS sekmeleri → A1–B2 sekmeleri | Sınıf modu (öğretmen ekranı) |
| Lobi kur, kodla/QR ile katıl, Hemen Katıl | Kategori kartları → konu kartları | Öğrenciyi lobiden çıkarma |
| Puan formülü (100–200, −25, 0) | 24 ders tablosu → 4 seviye tablosu | Sınıf raporu (soru başına doğru oranı) |
| 2× hız modu, efektler, sesler | 5 şık → her zaman 4 şık | TR/EN dil seçimi |
| XP, rank, liderlik tablosu | Defter ve Performans filtreleri: sınav/ders → seviye/konu | `getTopics` (konu listesi) |
| Yanlışlarım defteri, Performansım | Günlük görev havuzu (math10 çıkar) | |
| Sonuç ekranı, soru şeritleri, açıklamalar | | |
| Sunucuda puanlama, RLS, güvenlik testleri | | |

## 3. Seviye ve konu yapısı

- **Seviye** (`level`): `a1`, `a2`, `b1`, `b2`. Ekranda "A1" gibi büyük harfle görünür.
- **Konu** (`topic`): her sorunun tam olarak bir konusu vardır. Konu adı İngilizcedir ve en çok 60 karakterdir (örn. `Present Simple`, `Vocabulary: Food`). Dil hangisi seçilirse seçilsin konu adı aynen gösterilir. Kurslarda konu adları zaten İngilizce kullanılıyor.
- **Karışık**: seviyedeki tüm aktif sorulardan 10 rastgele soru gelir. Tercihen aynı konudan en çok 3 soru seçilir.
- **Tek konu**: o konudan 10 rastgele soru gelir. Konu kartı, o konuda **en az 10 aktif soru** varsa oynanabilir olur. Daha azsa kart sönük görünür ve üzerinde "Yakında" yazar.
- Konu listesi ayrı bir tabloda tutulmaz. `getTopics(level)` soru tablosundaki konuları soru sayılarıyla birlikte döndürür. Yeni bir konu eklemek için CSV'de yeni bir konu adı yazmak yeterli.

### Örnek konu listesi (öğretmenin müfredatına göre değişecek)

| Seviye | Örnek konular |
|---|---|
| A1 | to be · Present Simple · There is / There are · can / can't · Possessives · Prepositions of Place · Vocabulary: Family · Vocabulary: Daily Routines · Vocabulary: Food |
| A2 | Past Simple · Present Continuous · Comparatives & Superlatives · going to · Countable / Uncountable · Adverbs of Frequency · Vocabulary: Travel |
| B1 | Present Perfect · Past Continuous · will vs going to · First & Second Conditional · Modals (must / have to / should) · Passive (Present / Past) · Phrasal Verbs |
| B2 | Third Conditional · Mixed Conditionals · Reported Speech · Relative Clauses · wish / if only · Collocations |

## 4. Soru biçimi

- Her zaman **4 şık (A–D)**. `secenek_e` kullanılmaz, `dogru_sik` yalnızca A–D olabilir. Quizora'daki LGS mantığı (boş E şıkkı `options`'a konmaz) zaten bunu destekliyor.
- Hepsi çoktan seçmeli olmak kaydıyla farklı soru tipleri kullanılabilir:
  - Boşluk doldurma: `She ___ to school every day.`
  - Kelime anlamı: `What does "borrow" mean?`
  - Doğru cümleyi bulma: şıklar cümledir, biri doğrudur
  - Görselden kelime (görselli): `What is this?`
  - Kısa okuma: 2–3 cümlelik metin ve bir soru
- Telefonda rahat okunması için soru metni tercihen **en çok 300 karakter** olmalı.
- `cozum_aciklamasi` (en çok 400 karakter) yarıştan sonra öğrenciye gösterilir. Öğretmen hangi dilde yazdıysa o dilde, aynen gösterilir.
- `aciklama` dahili nottur, öğrenciye gösterilmez. Quizora'daki gibi.
- **v2:** `ses_url` ile dinleme sorusu (Storage'da ses dosyası, soru ekranında oynatma düğmesi).

### CSV şablonu

Dosya: `scripts/soru-sablonu.csv`. Quizora'daki `tablo` sütununun yerine `seviye` sütunu gelir, `topic` sütunu zorunludur:

```
seviye,topic,soru_metni,secenek_a,secenek_b,secenek_c,secenek_d,dogru_sik,gorsel_dosya,aciklama,cozum_aciklamasi
```

Öğretmen şablonu Google Sheets'te ya da Excel'de doldurur ve **CSV UTF-8** olarak kaydeder. Sonra `import-questions.ts` ile yüklenir. Kişi A, Quizora'daki betiği `seviye → eng_<seviye>` tablosuna yazacak şekilde uyarlar. Dry-run ve görsel klasörü aynen korunur.

## 5. Sınıf modu (öğretmen)

Amaç şu: öğretmen derste projeksiyona bir lobi açar, öğrenciler telefonlarından QR ile girer ve tüm sınıf aynı 10 soruda yarışır.

### Akış

1. Menüde **"Sınıf yarışı (öğretmen)"** düğmesi bulunur. Öğretmen seviyeyi ve konuyu (ya da Karışık'ı) seçer, isteğe bağlı olarak 2× modu açıp kapatır.
2. `createClassGame` çağrılır ve öğretmen `/sinif/:code` ekranına gider. Bu ekran projeksiyon için tasarlanır: yatay, büyük yazılı.
3. **Lobi:** büyük QR ve kod, katılan öğrencilerin ızgarası (avatar + isim), "18 / 30" sayacı, **Başlat** düğmesi (en az 2 öğrenci gerekir). Uygunsuz isim yazılırsa öğretmen öğrenciyi **lobiden çıkarabilir**.
4. **Yarış:** büyük sayaç, canlı ilk 10 sıralaması, "12 / 25 bitirdi" göstergesi, 2× modu açıksa efektler. Öğretmen soru çözmez.
5. **Sonuç:** ilk 3'ün podyumu, tam sıralama ve **sınıf raporu**. Rapor her soru için doğru oranını, boş sayısını, doğru şıkkı ve açıklamayı gösterir. En çok yanlış yapılan soru en üstte gelir, böylece öğretmen derste o soruları konuşabilir.

### Kurallar

- Öğretmen (host) **oyuncu değildir**. Soru almaz, puanı yoktur, sıralamada görünmez, XP almaz.
- En fazla 30 öğrenci katılabilir, başlatmak için en az 2 öğrenci gerekir. Süre 120 sn, 10 soru ve puan formülü normal modla aynıdır.
- 2× modu varsayılan olarak **açıktır** ve öğretmen kapatabilir. 30 kişilik sınıfta ilk bitiren öğrenci herkesin süresini kısaltmasın diye bu seçenek var.
- Sınıf lobileri her zaman **özeldir** (`is_public = false`). Hemen Katıl bu lobilere girmez.
- Öğrenciler XP kazanır. Normal moddaki kurallar geçerlidir: en az 2 oyuncu ve en az 1 cevap.
- Öğrenci ekranları (`/lobi`, `/oyun`, `/sonuc`) aynıdır. Tek fark, canlı sıralamada 30 kişi yerine **ilk 5 ve kendi sırasının** gösterilmesidir.
- **Öğretmen doğrulaması v1'de yok.** Herkes sınıf yarışı açabilir; bu zararsız, çünkü yalnızca bir lobi açılıyor. Öğretmen girişi v2'de panel ile birlikte gelecek.

### Teknik notlar (Kişi A)

- `games` tablosuna şu sütunlar eklenir: `mode text default 'normal'` (`normal` | `class`), `max_players int default 5` (sınıf modunda 30), `speedup_enabled bool default true`.
- Öğretmen `game_players`'ta olmadığı için `is_member` (ve `get_game`, `get_game_by_id`, `finish_game`, realtime okuma izinleri) **host'u da üye saymalı**.
- "Herkes bitirdi" hesabı ve `min_players` yalnızca `game_players` üzerinden yapılır. Öğretmen bu sayıya dahil edilmez.
- `submit_answer` ve `get_question`: oyuncu olmayan host'a 'Bu oyuna erişimin yok' hatası döner.
- **Realtime yükü:** Quizora'da her cevaptan sonra her istemci tam snapshot çekiyor (50 ms debounce). 30 öğrenciyle bu yük yaklaşık 30 kat artar. Sınıf modunda öğrenci tarafında debounce yaklaşık 500 ms–1 sn olmalı. İsteğe bağlı olarak hafif bir snapshot (ilk 10 + kendi satırı) kullanılabilir. 30 sanal oyuncuyla `e2e-sim` denenmeli.
- Eklenecek güvenlik testleri: öğrenci `kick_player` ve `get_class_report` çağıramamalı, 31. öğrenci girememeli, öğretmen cevap gönderememeli, çıkarılan öğrenci aynı oyuna tekrar katılamamalı.

## 6. Çift dil (TR / EN)

- **Yeni paket eklenmez.** `src/i18n/tr.ts` ve `src/i18n/en.ts` dosyaları aynı anahtarları taşır. Metinler `useDil()` hook'u ve `t('menu.lobiKur')` gibi çağrılarla alınır.
- Seçilen dil `localStorage`'da saklanır. Varsayılan dil tarayıcıdan gelir: `navigator.language` `tr` ile başlıyorsa TR, değilse EN. Dil anahtarı üst barda ve profil ekranında bulunur.
- **Sunucuda bir şey değişmez.** Sunucudan gelen Türkçe metinler arayüzde çevrilir:
  - Hata mesajları: `hooks/hata.ts` içinde Türkçe mesaj → çeviri anahtarı eşlemesi yapılır. Bilinmeyen mesaj aynen gösterilir.
  - Rank adları `rank_key` ile çevrilir: caylak → Rookie, bronz_1 → Bronze I, efsane → Legend. `gumus_*`, `altin_*` ve `elmas_*` de aynı şekilde Silver, Gold ve Diamond olur.
  - Günlük görev başlıkları görev `id`'si ile çevrilir.
- Tarih ve sayı biçimleri seçilen dile göre `Intl` ile yapılır.
- Sorular her zaman İngilizcedir. Açıklamalar öğretmenin yazdığı dilde gösterilir.
- **Öneri:** Kişi B, ekranları değiştirmeye başlamadan **önce** i18n altyapısını kursun. Böylece her yeni metin baştan `t()` ile yazılır ve sonradan toplu çeviri gerekmez.

## 7. Günlük görevler

Havuz Quizora'daki gibi kalır, yalnızca iki değişiklik var:

- `math10` çıkar. Yerine **`topics2`** gelir: bugün 2 farklı konuda yarış (+30 XP).
- **`class1`** eklenir: bir sınıf yarışında en az 1 cevap ver (+30 XP).

Diğer görevler (win1, correct5, friends2, notebook3, acc70, quick1, games3) ve bonus (+50 XP) aynen kalır.

## 8. Sözleşme değişiklikleri (`src/types.ts`)

Quizora'daki `types.ts` temel alınır. Değişen ve eklenen kısımlar:

```ts
export type Seviye = 'a1' | 'a2' | 'b1' | 'b2';
export type Dil = 'tr' | 'en';
export type Secenek = 'A' | 'B' | 'C' | 'D';           // E yok
export type OyunModu = 'normal' | 'class';
// Sinav ve Kategori KALDIRILDI → seviye + konu
export interface OyunSecimi { level: Seviye; topic: string | null } // topic null = Karışık
export interface TopicInfo { topic: string; questionCount: number; playable: boolean } // playable = ≥ 10 aktif soru

export interface GameInfo {
  id: string; code: string; level: Seviye; topic: string | null; mode: OyunModu;
  maxPlayers: number; speedupEnabled: boolean;
  status: GameStatus; hostId: string; speedupBy: string | null;
  startedAt: string | null; speedupAt: string | null; speedupRemainingMs: number | null;
  durationMs: number; totalQuestions: number; isPublic: boolean; autoStartAt: string | null;
}
export interface Question { position: number; level: Seviye; topic: string; text: string; imageUrl: string | null; options: Partial<Record<Secenek, string>> }
// ReviewItem: ders → level + topic.  MistakeItem: exam/subject → level + topic.
export interface MistakeSummary { total: number; resolvedTotal: number; byTopic: { level: Seviye; topic: string; count: number }[] }
// PerformanceStats: bySubject → byLevel { level, answered, correct, accuracy, avgTimeMs }[]; byTopic öğelerinde exam/subject → level.

export interface ClassReport {
  questions: {
    position: number; topic: string; text: string; imageUrl: string | null;
    options: Partial<Record<Secenek, string>>; correctOption: Secenek; explanation: string | null;
    answeredCount: number; correctCount: number; blankCount: number; correctPct: number; // 0-100
  }[]; // correctPct artan (en zor soru önce)
  ranking: RankedPlayer[];
}

export interface QuizoraApi {
  // ... Quizora'daki diğer metotlar aynen ...
  getTopics(level: Seviye): Promise<TopicInfo[]>;
  createGame(sel: OyunSecimi): Promise<{ gameId: string; code: string }>;
  quickJoin(sel: OyunSecimi): Promise<{ gameId: string; code: string; created: boolean }>; // aynı seviye + aynı konu eşleşir
  createClassGame(sel: OyunSecimi, opts?: { speedupEnabled?: boolean }): Promise<{ gameId: string; code: string }>;
  kickPlayer(gameId: string, userId: string): Promise<void>;   // yalnızca host, yalnızca lobide
  getClassReport(gameId: string): Promise<ClassReport>;        // yalnızca host, yalnızca bitmiş sınıf oyununda
  getMistakes(opts?: { level?: Seviye; topic?: string; limit?: number }): Promise<MistakeItem[]>;
  getPerformance(opts?: { level?: Seviye; days?: number }): Promise<PerformanceStats>;
}
```

Sözleşme Quizora'daki gibi `api.mock.ts` ile de uygulanır. Böylece B, backend hazır olmadan çalışabilir.

## 9. Veritabanı önerisi (Kişi A son kararı verir)

- **Migration zinciri:** Quizora'nın `0001`–`0012` dosyaları yeni Supabase'e aynen kurulur. İngilizce değişiklikler `0013`'ten itibaren yeni dosyalarda yapılır. Eski migration'lar değiştirilmez kuralı korunur. Böylece test edilmiş lobi, oyun, bitirme, XP ve güvenlik mantığı olduğu gibi kalır. Kullanılmayan YKS/LGS tabloları `0013`'te kaldırılabilir.
- **4 soru tablosu:** `eng_a1`, `eng_a2`, `eng_b1`, `eng_b2`. Şema Quizora'daki soru tablolarıyla aynıdır: `secenek_e` boş kalır, `dogru_sik` A–D, `topic` zorunlu, `cozum_aciklamasi` ≤ 400. Tek tablo yerine seviye başına tablo seçilmesinin nedeni şu: Quizora'daki bütün RPC'ler `source_table` ve dinamik SQL ile çalışıyor, seviye başına tablo kullanınca bu kod değişmeden kullanılabiliyor.
- **`games`:** `kategori` yerine `level` gelir (a1–b2 kısıtı). Ayrıca `topic text null`, §5'teki `mode`, `max_players` ve `speedup_enabled` sütunları eklenir. `sinav` sütunu kaldırılır.
- **Yeni RPC'ler:** `get_topics(p_level)`, `create_class_game(p_level, p_topic, p_speedup)`, `kick_player(p_game_id, p_user_id)` (çıkarılan oyuncu aynı oyuna tekrar giremez), `get_class_report(p_game_id)`.
- **Değişen RPC'ler:**
  - `create_game` ve iç yardımcısı: `(p_level, p_topic)`
  - `quick_join(p_level, p_topic)`
  - `join_game`: kapasite kontrolü `max_players`'a göre yapılır
  - `get_question`: `level` ve `topic` de döner
  - `get_game_review`, `get_mistakes`, `get_mistake_summary`, `get_performance`: sınav/ders → seviye/konu
  - `question_label`: `eng_a1` → `A1`
  - `_daily_pool`: §7'deki değişiklikler
- **Scriptler:** `check-schema`, `soru-durumu`, `import-questions`, `seed-test-questions`, `e2e-sim` (`--oyuncu 30` ve `--sinif` seçenekleri), `security-test` (§5'teki yeni testler).

## 10. Ekranlar (Kişi B)

- `/` Açılış: tanıtım, 4 seviye kartı (A1–B2), dil anahtarı, kodla katıl alanı, canlı liderlik tablosu.
- `/profil`: isim ve avatar (aynı), ek olarak dil seçimi.
- `/menu`:
  - Seviye sekmeleri (A1 · A2 · B1 · B2), Quizora'daki YKS/LGS sekmelerinin yerini alır.
  - Konu ızgarası: ilk kart "Karışık", konu kartlarında soru sayısı görünür, oynanamayan kartlar sönük ve "Yakında" yazılı.
  - Lobi kur / Hemen Katıl / kodla katıl.
  - Ayrı bir **"Sınıf yarışı (öğretmen)"** düğmesi.
  - Rank, XP, günlük görevler ve liderlik tablosu aynen kalır.
- `/sinif/:code`: öğretmen ekranı (lobi → yarış → rapor), projeksiyon yerleşimi.
- `/lobi/:code`, `/oyun/:code`, `/sonuc/:code`: aynı ekranlar. Her zaman 4 şık gösterilir, sorunun üstünde "A2 · Past Simple" etiketi bulunur, sınıf modunda sıralama ilk 5 ve kendi sıran olarak gösterilir.
- `/yanlislarim`, `/performans`: filtreler seviye ve konuya göre. "Yarışa gir" bağlantısı `?level=a2&topic=...` adresine gider.
- Kategori ikonları yerine seviye rozetleri kullanılır: A1'den B2'ye koyulaşan bir renk skalası, marka renkleri (#702B3A, #F15A24, #F5F2ED) içinde.

## 11. Roller ve dosya sahipliği

Quizora'daki bölüşüm aynen geçerli: **Kişi A** backend (`supabase/**`, `scripts/**`, `src/lib/api.ts`, `src/types.ts`, belgeler), **Kişi B** arayüz (`src/pages/**`, `src/components/**`, `src/hooks/**`, `src/styles/**`, `src/i18n/**`, `src/lib/api.mock.ts`, `public/**`). `.githooks/pre-commit` bu listeleri uygular. Sözleşme (`types.ts`) iki tarafın onayıyla değişir. İstekler `ISTEK-A-to-B.md` / `ISTEK-B-to-A.md` dosyalarına yazılır. Git kuralları `GIT-REHBERI.md`'deki gibi.

## 12. Yeni projeyi açma adımları

1. ✅ **Klasörü kopyala** (30 Kasım'da yapıldı: `Desktop\QuizoraEn`). Quizora'dan şunlar kopyalandı: `src`, `public`, `scripts`, `supabase`, `docs`, `index.html`, `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `vercel.json`, `.gitignore`, `.githooks`, `.env.example`.
   **Şunlar kopyalanmadı:** `.git`, `node_modules`, `dist`, `.env.local`, `.claude`. Paket adı `quizoraen` yapıldı, `.githooks/pre-commit` frontend listesine `src/i18n/` eklendi.
   > ⚠️ `.git` kopyalanırsa yeni projeden yapılan `git push` **Quizora'nın reposuna** gider.
2. `npm install`, `git init`, ilk commit, GitHub'da yeni repo, `main` + `backend` + `frontend` dalları. Hook'u (`git config core.hooksPath .githooks`) **ilk commit'ten sonra** aç, çünkü hook `main`'e commit'i engelliyor.
3. **Yeni Supabase projesi aç** (Frankfurt) ve anonim girişi etkinleştir. Yeni bir `.env.local` oluştur. Quizora'nın anahtarları kullanılmaz.
4. Migration'ları çalıştır: `0001`–`0012` sırayla, ardından yeni `0013+` dosyaları. Sonra `check-schema`.
5. Vercel'de yeni proje aç. Ortam değişkenleri yeni Supabase'e göre ayarlanır.
6. **Öğretmenden ilk soru seti:** demo için A1 ve A2'den 2'şer konu × 10 soru (toplam 40 soru) yeter. Karışık modun çalışması için her seviyede en az 10 soru gerekir.

## 13. Yol haritası

| Aşama | Kişi A (backend) | Kişi B (arayüz) | Bitince |
|---|---|---|---|
| 1. İskelet | Yeni Supabase, `0013` (4 tablo, level/topic, `create_game`/`quick_join`, `get_topics`), CSV yükleme | i18n altyapısı, `types.ts` + mock, menü (seviye → konu), 4 şık | Normal mod İngilizce sorularla oynanıyor |
| 2. Dil | Hata mesajı listesinin güncel hâli | Tüm ekranların TR/EN çevirisi, rank ve görev çevirileri | TR/EN tam |
| 3. Sınıf modu | `mode`/`max_players`, `create_class_game`, `kick_player`, `get_class_report`, host üyeliği, testler | `/sinif/:code` (lobi, yarış, rapor), öğrenci tarafında ilk 5 + kendi sıran | Derste denenebilir |
| 4. Uyarlama ve yayın | Defter, Performans, günlük görevler, 30 kişilik `e2e-sim`, güvenlik testleri | Defter ve Performans filtreleri, son cilalar | Yayında |
| v2 | Öğretmen girişi ve soru paneli, dinleme soruları, sınıf bazlı liderlik | Panel ekranları, ses oynatıcı | |

## 14. Öğretmenle netleşecekler

- Her seviyenin konu listesi (§3'teki tablo yalnızca örnek)
- Sınıflar kaç kişilik, 30 öğrenci sınırı yeterli mi
- Çözüm açıklamaları Türkçe mi yazılacak, İngilizce mi
- İlk soru setini kim, ne zamana kadar hazırlayacak
