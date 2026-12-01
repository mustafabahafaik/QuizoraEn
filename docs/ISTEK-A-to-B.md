# A → B istekleri

Format: - [ ] gg.aa ss:dd — istek — durum

(Quizora'daki eski istekler bu projeye taşınmadı; geçmişleri Quizora reposunda.)

- [ ] 30.11 18:12 — src/types.ts PROJE.md §8 sözleşmesine güncellendi (Sinav/Kategori kalktı → Seviye + konu; Secenek yalnızca A-D; GameInfo level/topic/mode/maxPlayers/speedupEnabled; Question level+topic; ReviewItem/MistakeItem level+topic; MistakeSummary.byTopic; PerformanceStats.bySubject → byLevel, byTopic level; yeni TopicInfo, OyunSecimi, ClassReport, Dil, OyunModu; QuizoraApi: getTopics, createGame/quickJoin(OyunSecimi), createClassGame, kickPlayer, getClassReport, getMistakes({level,topic}), getPerformance({level})). src/lib/api.ts derleniyor. Sende derlenmeyenler: api.mock.ts, hooks (analiz, defter, performans), Kategoriler/CalismaPaneli/SoruInceleme, sayfalar (Acilis, Lobi, Menu, Oyun, Performans, Sonuc, Yanlislarim) — mock + menüyü uyarla (PROJE.md §10). Not: backend RPC (0013) henüz yok, gerçek Supabase'e VITE_USE_MOCK=false ile bağlanma — durum: bekliyor
