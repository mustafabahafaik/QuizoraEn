// QuizoraEn — bellek içi sahte API (Kişi B). Gerçek backend hazır olana kadar
// oyunu baştan sona oynanabilir kılar. Kurallar docs/PROJE.md ile aynıdır (seviye + konu, 4 şık, sınıf modu).
//
// Test bayrakları (bir kez URL'ye yazmak yeter, sekme boyunca hatırlanır):
//   ?hizli=1  botlar 0,5–2 sn'de cevaplar
//   ?sinif=1  bilinmeyen bir kodla katılınca öğretmenin (bot) açtığı ~18 kişilik sınıf yarışına girilir
//   ?gorev=dolu  günün görevleri tamamlanmış ama ödülü alınmamış gelir
import type {
  AnswerResult,
  ClaimResult,
  ClassReport,
  DailyTasks,
  GameInfo,
  GameResult,
  GameReview,
  GameSnapshot,
  GlobalRow,
  MistakeItem,
  MistakeSummary,
  MyStats,
  OyunModu,
  OyunSecimi,
  PerformanceStats,
  PlayerState,
  PracticeResult,
  Profile,
  Question,
  QuizoraApi,
  RankedPlayer,
  ReviewItem,
  ReviewOutcome,
  Secenek,
  Seviye,
  TopicInfo,
  Unsubscribe,
  XpBreakdown,
} from '../types'
import { rankPlayers, remainingMs, scorePoints } from './scoring'

// ---------------------------------------------------------------------
// Yardımcılar
// ---------------------------------------------------------------------
const SURE_MS = 120_000
const SORU_SAYISI = 10
const LOBI_SINIRI = 5
const SINIF_SINIRI = 30
const KONU_ESIGI = 10 // konu kartı ≥ 10 aktif soruyla oynanabilir (§3)
const KARISIK_KONU_SINIRI = 3 // Karışık'ta tercihen aynı konudan en çok 3 soru
const SEVIYELER: readonly Seviye[] = ['a1', 'a2', 'b1', 'b2']
const HARFLER: readonly Secenek[] = ['A', 'B', 'C', 'D']

const bekle = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const ag = () => bekle(60 + Math.random() * 90) // sahte ağ gecikmesi
const rastgele = (a: number, b: number) => a + Math.random() * (b - a)
const sec = <T,>(dizi: readonly T[]) => dizi[Math.floor(Math.random() * dizi.length)]
function karistir<T>(dizi: readonly T[]): T[] {
  const k = [...dizi]
  for (let i = k.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[k[i], k[j]] = [k[j], k[i]]
  }
  return k
}
// crypto.randomUUID yalnızca güvenli bağlamda (https) var; telefondan LAN IP ile açınca yok.
function kimlik(): string {
  const h = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')
  return `${h()}${h()}-${h()}-4${h().slice(1)}-${h()}-${h()}${h()}${h()}`
}
const KOD_HARFLERI = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // I, O, 0, 1 yok
function kodUret(): string {
  let k = 'QZ-'
  for (let i = 0; i < 4; i++) k += sec(KOD_HARFLERI.split(''))
  return k
}
function kodNormalle(kod: string): string {
  const temiz = kod.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  const govde = temiz.startsWith('QZ') ? temiz.slice(2) : temiz
  return `QZ-${govde}`
}
const seviyeMi = (s: unknown): s is Seviye => typeof s === 'string' && (SEVIYELER as readonly string[]).includes(s)

function oku<T>(anahtar: string): T | null {
  try {
    const v = localStorage.getItem(anahtar)
    return v ? (JSON.parse(v) as T) : null
  } catch {
    return null
  }
}
function yaz(anahtar: string, deger: unknown) {
  try {
    localStorage.setItem(anahtar, JSON.stringify(deger))
  } catch {
    /* gizli sekme vb. — bellekte kalır */
  }
}

/** ?ad=1 bayrağını sekme boyunca hatırlar. */
function bayrak(ad: string): boolean {
  try {
    if (new URLSearchParams(location.search).get(ad) === '1') {
      sessionStorage.setItem(`quizora.mock.${ad}`, '1')
      return true
    }
    return sessionStorage.getItem(`quizora.mock.${ad}`) === '1'
  } catch {
    return false
  }
}
const hizliMi = () => bayrak('hizli')
const sinifTestiMi = () => bayrak('sinif')
hizliMi() // açılıştaki bayrakları sakla
sinifTestiMi()

// ---------------------------------------------------------------------
// XP / rütbe (PROJE.md tablosu)
// ---------------------------------------------------------------------
const KADEMELER: ReadonlyArray<{ key: string; label: string; min: number }> = [
  { key: 'caylak', label: 'Çaylak', min: 0 },
  { key: 'bronz_1', label: 'Bronz I', min: 100 },
  { key: 'bronz_2', label: 'Bronz II', min: 150 },
  { key: 'bronz_3', label: 'Bronz III', min: 200 },
  { key: 'gumus_1', label: 'Gümüş I', min: 260 },
  { key: 'gumus_2', label: 'Gümüş II', min: 330 },
  { key: 'gumus_3', label: 'Gümüş III', min: 400 },
  { key: 'altin_1', label: 'Altın I', min: 480 },
  { key: 'altin_2', label: 'Altın II', min: 570 },
  { key: 'altin_3', label: 'Altın III', min: 660 },
  { key: 'elmas_1', label: 'Elmas I', min: 760 },
  { key: 'elmas_2', label: 'Elmas II', min: 870 },
  { key: 'elmas_3', label: 'Elmas III', min: 980 },
  { key: 'efsane', label: 'Efsane', min: 1100 },
]
function kademe(xp: number) {
  let i = 0
  while (i + 1 < KADEMELER.length && xp >= KADEMELER[i + 1].min) i++
  return { simdiki: KADEMELER[i], sonraki: KADEMELER[i + 1] ?? null }
}
function istatistik(xp: number, wins: number, gamesPlayed: number): MyStats {
  const { simdiki, sonraki } = kademe(xp)
  return {
    xp,
    rankKey: simdiki.key,
    rankLabel: simdiki.label,
    nextRankLabel: sonraki?.label ?? null,
    xpToNext: sonraki ? sonraki.min - xp : null,
    progressPct: sonraki ? Math.round((100 * (xp - simdiki.min)) / (sonraki.min - simdiki.min)) : 100,
    wins,
    gamesPlayed,
  }
}
const SIRA_XP = [30, 15, 8]

// ---------------------------------------------------------------------
// Soru bankası: seviye → konu → sorular. [metin, doğru, yanlış1, yanlış2, yanlış3, çözüm açıklaması]
// Doğru şık her zaman ilk yazılır, oyuna girerken karıştırılır. Her seviyede son konu 3 sorulu:
// konu kartının "Yakında" (oynanamaz, < 10 soru) durumunu göstermek için.
// ---------------------------------------------------------------------
type HamSoru = [metin: string, dogru: string, y1: string, y2: string, y3: string, aciklama: string | null]

const BANKA: Record<Seviye, Record<string, HamSoru[]>> = {
  a1: {
    'to be': [
      ['I ___ a student.', 'am', 'is', 'are', 'be', '“I” öznesiyle “to be” fiili “am” olur.'],
      ['They ___ from Spain.', 'are', 'is', 'am', 'be', '“They” çoğul öznedir; “to be” fiili “are” olur.'],
      ['My sister ___ 12 years old.', 'is', 'are', 'am', 'has', 'İngilizcede yaş “to be” ile söylenir: she is 12 years old. “Has” kullanılmaz.'],
      ['___ you hungry?', 'Are', 'Is', 'Am', 'Do', 'Soru cümlesinde “to be” özneden önce gelir: Are you hungry?'],
      ['He ___ not at home now.', 'is', 'are', 'am', 'does', '“He” ile “is” kullanılır; olumsuzda “not” fiilden sonra gelir: he is not.'],
      ['We ___ in the same class.', 'are', 'is', 'am', 'be', '“We” çoğul öznedir; “are” kullanılır.'],
      ['Where ___ my keys?', 'are', 'is', 'am', 'be', '“Keys” çoğuldur, bu yüzden “are”: Where are my keys?'],
      ['It ___ cold today.', 'is', 'are', 'am', 'be', 'Hava durumu “it” ile anlatılır ve “is” alır: It is cold.'],
      ['“Is she your teacher?” “Yes, ___.”', 'she is', 'she’s', 'she are', 'is she', 'Olumlu kısa cevaplarda kısaltma kullanılmaz: Yes, she is. (Yes, she’s yanlıştır.)'],
      ['The books ___ on the table.', 'are', 'is', 'am', 'be', '“The books” çoğul olduğu için “are” kullanılır.'],
    ],
    'Present Simple': [
      ['She ___ to school every day.', 'goes', 'go', 'going', 'gone', '“Every day” geniş zaman ister. Üçüncü tekil şahısta fiil -s/-es alır: she goes.'],
      ['I ___ coffee in the morning.', 'drink', 'drinks', 'drinking', 'am drink', '“I” ile fiil yalın hâliyle kullanılır: I drink.'],
      ['My father ___ in a bank.', 'works', 'work', 'working', 'is work', '“My father” üçüncü tekil şahıstır: works.'],
      ['___ your brother play football?', 'Does', 'Do', 'Is', 'Are', 'Üçüncü tekil şahısla soru “does” ile kurulur ve fiil yalın kalır: Does he play…?'],
      ['We don’t ___ on Sundays.', 'work', 'works', 'working', 'to work', '“Don’t” sonrasında fiil yalın hâlde kullanılır.'],
      ['He ___ like fish.', 'doesn’t', 'don’t', 'isn’t', 'not', 'Üçüncü tekil şahısta olumsuz “doesn’t + yalın fiil” ile yapılır.'],
      ['The shop usually ___ at 9 o’clock.', 'opens', 'open', 'opening', 'is opening', '“Usually” alışkanlık bildirir, geniş zaman kullanılır. “The shop” tekil: opens.'],
      ['What time ___ you get up?', 'do', 'does', 'are', 'is', '“You” ile geniş zaman sorusu “do” ile kurulur.'],
      ['Cats ___ milk.', 'like', 'likes', 'liking', 'is like', '“Cats” çoğul öznedir; fiil -s almaz: like.'],
      ['Tom ___ TV in the evening.', 'watches', 'watch', 'watchs', 'watching', '-ch ile biten fiiller üçüncü tekil şahısta -es alır: watches.'],
    ],
    'Vocabulary: Food': [
      ['Which one is a fruit?', 'banana', 'carrot', 'bread', 'cheese', 'Banana (muz) bir meyvedir. Carrot havuç, bread ekmek, cheese peynir.'],
      ['Which one is a vegetable?', 'potato', 'apple', 'orange', 'grape', 'Potato (patates) bir sebzedir; diğerleri meyve.'],
      ['We get ___ from cows.', 'milk', 'juice', 'tea', 'honey', 'İnekten süt (milk) elde edilir.'],
      ['Bees make ___.', 'honey', 'butter', 'cheese', 'sugar', 'Arılar bal (honey) yapar.'],
      ['You need ___ to make an omelette.', 'eggs', 'rice', 'bananas', 'fish', 'Omlet yumurtayla (eggs) yapılır.'],
      ['Which one is a drink?', 'tea', 'bread', 'pasta', 'cake', 'Tea (çay) bir içecektir.'],
      ['A ___ is a yellow, sour fruit.', 'lemon', 'cherry', 'strawberry', 'watermelon', 'Limon (lemon) sarı ve ekşi bir meyvedir.'],
      ['The first meal of the day is ___.', 'breakfast', 'lunch', 'dinner', 'dessert', 'Günün ilk öğünü kahvaltıdır: breakfast.'],
      ['You can make chips from ___.', 'potatoes', 'tomatoes', 'onions', 'apples', 'Patates kızartması (chips) patatesten yapılır.'],
      ['I’m thirsty. Can I have a glass of ___?', 'water', 'bread', 'rice', 'meat', '“Thirsty” susamış demektir; bir bardak su istenir.'],
    ],
    'can / can’t': [
      ['Fish ___ swim.', 'can', 'can’t', 'cans', 'to can', 'Yetenek “can + yalın fiil” ile anlatılır. “Can” hiçbir zaman -s almaz.'],
      ['I’m sorry, I ___ come to your party.', 'can’t', 'can', 'cans', 'not can', '“I’m sorry” özür bildirir; gelemiyorum: I can’t come.'],
      ['___ you speak French?', 'Can', 'Do can', 'Are', 'Does', 'Yetenek sorusu “Can + özne + yalın fiil” ile kurulur.'],
    ],
  },
  a2: {
    'Past Simple': [
      ['We ___ to Antalya last summer.', 'went', 'go', 'goes', 'have gone', '“Last summer” geçmişte bitmiş bir zamandır. “Go” düzensizdir: went.'],
      ['She ___ her homework yesterday.', 'did', 'does', 'do', 'doing', '“Yesterday” geçmiş zaman ister; “do” fiilinin geçmişi “did”.'],
      ['I ___ a great film last night.', 'saw', 'see', 'seen', 'seed', '“See” düzensiz fiildir: see – saw – seen. Geçmiş zamanda “saw”.'],
      ['Did you ___ the email?', 'read', 'reads', 'readed', 'reading', '“Did” ile soru kurulunca fiil yalın kalır: Did you read…?'],
      ['They ___ football after school yesterday.', 'played', 'play', 'plaied', 'playing', '“Play” düzenlidir; sesli + y ile bittiği için -ed alır: played.'],
      ['He didn’t ___ the bus this morning.', 'catch', 'caught', 'catches', 'catched', '“Didn’t” sonrasında fiil yalın hâlde kullanılır.'],
      ['Where ___ you yesterday evening?', 'were', 'was', 'did', 'are', '“You” ile “to be” fiilinin geçmişi “were” olur.'],
      ['My grandparents ___ in a small village 50 years ago.', 'lived', 'live', 'lives', 'living', '“50 years ago” geçmiş zaman ister: lived.'],
      ['I ___ my keys, so I couldn’t open the door.', 'lost', 'lose', 'losed', 'have lose', '“Lose” düzensizdir: lose – lost – lost.'],
      ['When ___ the Titanic sink?', 'did', 'was', 'does', 'has', 'Geçmiş zamanda soru “did + özne + yalın fiil” ile kurulur.'],
    ],
    'Comparatives & Superlatives': [
      ['An elephant is ___ than a horse.', 'bigger', 'big', 'biggest', 'more big', 'Tek heceli, sessiz-sesli-sessiz ile biten sıfatlarda son harf ikilenir: big → bigger.'],
      ['This is the ___ day of the year.', 'hottest', 'hotter', 'most hot', 'hot', '“The … of the year” en üstünlük ister: hot → the hottest.'],
      ['My bag is ___ than yours.', 'heavier', 'heavyer', 'more heavy', 'heaviest', '-y ile biten sıfatlarda y → i olur: heavy → heavier.'],
      ['For me, English is ___ than Chinese.', 'easier', 'more easy', 'easiest', 'easyer', 'easy → easier (y → i + er).'],
      ['This hotel is ___ than the other one.', 'more expensive', 'expensiver', 'most expensive', 'expensive', 'Uzun sıfatlarda karşılaştırma “more + sıfat” ile yapılır.'],
      ['Everest is the ___ mountain in the world.', 'highest', 'higher', 'most high', 'high', '“The … in the world” en üstünlüktür: the highest.'],
      ['My cooking is bad, but yours is even ___!', 'worse', 'badder', 'worst', 'more bad', '“Bad” düzensizdir: bad – worse – the worst.'],
      ['She is the ___ student in our class.', 'best', 'better', 'goodest', 'most good', '“Good” düzensizdir: good – better – the best.'],
      ['A car is ___ than a bike.', 'faster', 'more fast', 'fastest', 'fast', 'Tek heceli sıfat: fast → faster.'],
      ['Today is not as ___ as yesterday.', 'cold', 'colder', 'coldest', 'more cold', '“As … as” kalıbında sıfat yalın kullanılır.'],
    ],
    'Vocabulary: Travel': [
      ['You show your ___ at passport control.', 'passport', 'menu', 'receipt', 'wallet', 'Pasaport kontrolünde pasaport (passport) gösterilir.'],
      ['A hotel room for one person is a ___ room.', 'single', 'double', 'twin', 'family', 'Tek kişilik oda: single room.'],
      ['The plane ___ at 6:40 and lands at 9:15.', 'takes off', 'takes up', 'gets off', 'puts on', 'Uçağın kalkması “take off”, inmesi “land” ile anlatılır.'],
      ['You can buy a train ticket at the ___.', 'ticket office', 'runway', 'platform', 'luggage', 'Bilet gişesi: ticket office.'],
      ['We waited for the train on ___ 3.', 'platform', 'runway', 'check-in', 'customs', 'Tren peronu: platform. Runway uçak pistidir.'],
      ['A ___ ticket takes you there and back.', 'return', 'single', 'one-way', 'window', 'Gidiş-dönüş bilet: return ticket. Single / one-way yalnız gidiş.'],
      ['Before a flight, you need to ___ at the airport.', 'check in', 'check out', 'look after', 'get up', 'Uçuştan önce havalimanında “check in” yapılır.'],
      ['Put your ___ in the overhead locker.', 'hand luggage', 'passport photo', 'seat belt', 'timetable', 'Kabin bagajı (hand luggage) üstteki dolaba konur.'],
      ['When you leave a hotel, you ___.', 'check out', 'check in', 'book', 'land', 'Otelden ayrılırken “check out” yapılır.'],
      ['A ___ shows the times of buses or trains.', 'timetable', 'map', 'guidebook', 'receipt', 'Sefer saatleri tarifesi: timetable.'],
    ],
    'going to': [
      ['Look at those clouds! It’s ___ rain.', 'going to', 'will to', 'goes to', 'go to', 'Şu anki bir işarete dayanan tahmin “be going to” ile yapılır.'],
      ['I ___ visit my aunt this weekend.', '’m going to', 'going to', 'am go to', 'will going to', 'Plan: be + going to + yalın fiil → I’m going to visit.'],
      ['What ___ you going to do after school?', 'are', 'do', 'will', 'is', '“You” ile “be going to” sorusu “are” ile kurulur.'],
    ],
  },
  b1: {
    'Present Perfect': [
      ['I ___ never been to London.', 'have', 'has', 'am', 'was', 'Present Perfect: have/has + V3. “I” ile “have” kullanılır.'],
      ['She ___ already finished her project.', 'has', 'have', 'is', 'did', '“She” ile “has + V3”; “already” bu zamanla sık kullanılır.'],
      ['Have you ever ___ sushi?', 'eaten', 'ate', 'eat', 'eating', '“Have … ever” deneyim sorar; fiilin üçüncü hâli gelir: eat – ate – eaten.'],
      ['We’ve lived here ___ 2015.', 'since', 'for', 'ago', 'from', 'Başlangıç noktası (2015) “since” ile, süre “for” ile verilir.'],
      ['They’ve known each other ___ ten years.', 'for', 'since', 'ago', 'during', '“Ten years” bir süredir: for ten years.'],
      ['___ you finished your homework yet?', 'Have', 'Are', 'Has', 'Were', '“You” ile Present Perfect sorusu “Have” ile başlar; “yet” soruda sonda gelir.'],
      ['My brother has ___ to Paris, so he isn’t here now.', 'gone', 'been', 'went', 'go', '“Has gone” gidip henüz dönmediğini, “has been” gidip döndüğünü anlatır.'],
      ['This is the best book I ___ ever read.', 'have', 'am', 'did', 'was', '“The best … I have ever …” kalıbı Present Perfect ister.'],
      ['How long have you ___ in this city?', 'lived', 'live', 'living', 'lives', '“How long have you + V3” ile süre sorulur: lived.'],
      ['I’ve just ___ a message from Ali.', 'received', 'receive', 'receiving', 'receives', '“Just” ile yeni olmuş bir eylem: have just + V3.'],
    ],
    'First & Second Conditional': [
      ['If it rains tomorrow, we ___ at home.', 'will stay', 'would stay', 'stayed', 'would have stayed', 'Gerçek bir olasılık: If + Present Simple, will + yalın fiil (First Conditional).'],
      ['If I ___ rich, I would travel around the world.', 'were', 'am', 'will be', 'have been', 'Hayalî durum: If + Past Simple, would + yalın fiil. “To be” için tüm öznelerle “were” tercih edilir.'],
      ['If she studies hard, she ___ the exam.', 'will pass', 'would pass', 'passed', 'would have passed', 'If + Present Simple → will + yalın fiil.'],
      ['What would you do if you ___ a lion?', 'saw', 'see', 'will see', 'have seen', '“Would” olan Second Conditional’da if’li kısım Past Simple olur.'],
      ['If I ___ you, I’d apologise.', 'were', 'am', 'be', 'will be', 'Tavsiye kalıbı: If I were you, I’d …'],
      ['We’ll miss the bus if we ___ now.', 'don’t leave', 'won’t leave', 'didn’t leave', 'wouldn’t leave', 'If’li kısımda “will” kullanılmaz: if we don’t leave.'],
      ['If he had more time, he ___ a new language.', 'would learn', 'will learn', 'learns', 'learned', 'If + Past Simple (had) → would + yalın fiil.'],
      ['I ___ you if I hear any news.', '’ll call', '’d call', 'called', 'would have called', 'If + Present Simple (hear) → will: I’ll call you.'],
      ['If I won the lottery, I ___ a house by the sea.', 'would buy', 'will buy', 'buy', 'bought', 'If + Past Simple (won) → would + yalın fiil.'],
      ['Unless you hurry, you ___ late.', 'will be', 'would be', 'are being', 'were', '“Unless” = if … not. First Conditional: will be late.'],
    ],
    'Phrasal Verbs': [
      ['Please ___ your shoes before you come in.', 'take off', 'take on', 'put up', 'get off', '“Take off” giysi çıkarmak demektir.'],
      ['I need to ___ this word in a dictionary.', 'look up', 'look after', 'give up', 'turn up', '“Look up” sözlükte/kaynakta bir şeye bakmaktır.'],
      ['She ___ smoking last year.', 'gave up', 'gave in', 'gave out', 'gave away', '“Give up” bir alışkanlığı bırakmaktır.'],
      ['Can you ___ my cat while I’m on holiday?', 'look after', 'look up', 'look into', 'look out', '“Look after” birine ya da bir şeye bakmak, ilgilenmektir.'],
      ['The meeting was ___ until next week.', 'put off', 'put on', 'put out', 'put up with', '“Put off” ertelemek demektir.'],
      ['It’s cold. ___ your coat.', 'Put on', 'Put off', 'Take off', 'Put out', '“Put on” giysi giymektir.'],
      ['I ___ an old friend at the supermarket yesterday.', 'ran into', 'ran out', 'ran over', 'ran away', '“Run into” biriyle tesadüfen karşılaşmaktır.'],
      ['We’ve ___ milk. Can you buy some?', 'run out of', 'run into', 'run over', 'run away from', '“Run out of” bir şeyin tükenmesidir.'],
      ['Please ___ the TV. I’m trying to sleep.', 'turn off', 'turn up', 'turn into', 'turn over', '“Turn off” kapatmak; “turn up” sesi açmaktır.'],
      ['He ___ late again and missed the start of the film.', 'turned up', 'turned off', 'turned into', 'turned down', '“Turn up” bir yere gelmek, ortaya çıkmaktır.'],
    ],
    'Passive (Present / Past)': [
      ['English ___ in many countries.', 'is spoken', 'speaks', 'is speaking', 'spoke', 'Edilgen geniş zaman: am/is/are + V3. speak – spoke – spoken.'],
      ['This bridge ___ in 1973.', 'was built', 'built', 'is built', 'was build', 'Geçmişte edilgen: was/were + V3. build – built – built.'],
      ['The letters ___ every morning.', 'are delivered', 'deliver', 'are deliver', 'delivered', 'Çoğul özne + edilgen geniş zaman: are + V3.'],
    ],
  },
  b2: {
    'Third Conditional': [
      ['If I had known, I ___ you.', 'would have told', 'would tell', 'will tell', 'had told', 'Geçmişe dair hayalî durum: If + Past Perfect, would have + V3.'],
      ['If she ___ harder, she would have passed.', 'had studied', 'studied', 'would study', 'has studied', 'Third Conditional’da if’li kısım Past Perfect olur.'],
      ['We would have caught the train if we ___ earlier.', 'had left', 'left', 'would leave', 'have left', 'If + Past Perfect: had left.'],
      ['If it hadn’t rained, we ___ a picnic.', 'would have had', 'would have', 'had had', 'will have', 'Sonuç kısmı “would have + V3”: would have had.'],
      ['He ___ the accident if he had been more careful.', 'wouldn’t have had', 'won’t have', 'didn’t have', 'hadn’t had', 'Sonuç kısmı olumsuz: wouldn’t have + V3.'],
      ['If you had asked me, I ___ helped you.', 'would have', 'will have', 'would', 'had', 'would have + V3: would have helped.'],
      ['If they ___ the map, they wouldn’t have got lost.', 'had taken', 'took', 'would take', 'have taken', 'If + Past Perfect: had taken.'],
      ['Which sentence is correct?', 'If I had seen him, I would have said hello.', 'If I would have seen him, I would have said hello.', 'If I had seen him, I will have said hello.', 'If I have seen him, I would say hello.', 'If’li kısımda “would” kullanılmaz: If + had + V3, would have + V3.'],
      ['I wouldn’t have been late if my alarm ___.', 'had gone off', 'went off', 'would go off', 'has gone off', 'If’li kısım Past Perfect: had gone off.'],
      ['She would have won the race if she ___ fallen.', 'hadn’t', 'didn’t', 'wouldn’t have', 'hasn’t', 'Olumsuz Past Perfect: hadn’t + V3.'],
    ],
    'Reported Speech': [
      ['“I am tired,” she said. → She said that she ___ tired.', 'was', 'is', 'were', 'has been', 'Aktarılan cümlede zaman bir geri kayar: am → was.'],
      ['“I will call you,” he said. → He said he ___ call me.', 'would', 'will', 'shall', 'can', '“Will” aktarımda “would” olur.'],
      ['“We have finished,” they said. → They said they ___ finished.', 'had', 'have', 'has', 'were', 'Present Perfect aktarımda Past Perfect olur: have finished → had finished.'],
      ['“Where do you live?” she asked. → She asked me where I ___.', 'lived', 'do live', 'did I live', 'does live', 'Aktarılan soruda soru düzeni kalkar ve zaman geri kayar: where I lived.'],
      ['“Don’t touch it,” Mum said. → Mum told me ___ it.', 'not to touch', 'to not touching', 'don’t touch', 'not touch', 'Olumsuz emir: tell someone not to + yalın fiil.'],
      ['“I saw the film yesterday,” he said. → He said he had seen the film ___.', 'the day before', 'yesterday', 'tomorrow', 'the next day', 'Zaman ifadeleri de değişir: yesterday → the day before.'],
      ['“Can you help me?” she asked. → She asked if I ___ help her.', 'could', 'can', 'will', 'should', '“Can” aktarımda “could” olur.'],
      ['He ___ me that he was leaving.', 'told', 'said', 'spoke', 'explained', '“Tell” kişi nesnesi alır (told me); “say” almaz.'],
      ['“Are you coming?” Ali asked. → Ali asked ___ I was coming.', 'whether', 'that', 'what', 'do', 'Evet/hayır soruları if ya da whether ile aktarılır.'],
      ['“I’m meeting Sara here,” she said. → She said she was meeting Sara ___.', 'there', 'here', 'this place', 'now', 'Yer ifadesi de değişir: here → there.'],
    ],
    'Collocations': [
      ['Could you ___ me a favour?', 'do', 'make', 'give', 'take', 'Kalıp: do someone a favour.'],
      ['I need to ___ a decision soon.', 'make', 'do', 'say', 'put', 'Karar vermek: make a decision.'],
      ['She ___ a mistake in the test.', 'made', 'did', 'took', 'had', 'Hata yapmak: make a mistake.'],
      ['Let’s ___ a break for ten minutes.', 'take', 'make', 'do', 'put', 'Mola vermek: take a break (have a break da olur).'],
      ['It was raining ___, so we stayed at home.', 'heavily', 'strongly', 'hardly', 'largely', 'Şiddetli yağmur: rain heavily / heavy rain.'],
      ['He ___ an effort to be polite.', 'made', 'did', 'took', 'gave', 'Çaba göstermek: make an effort.'],
      ['I ___ my homework before dinner.', 'do', 'make', 'take', 'put', 'Ödev yapmak: do homework.'],
      ['There was ___ traffic on the motorway.', 'heavy', 'strong', 'thick', 'hard', 'Yoğun trafik: heavy traffic.'],
      ['Please ___ attention to the instructions.', 'pay', 'give', 'make', 'take', 'Dikkat etmek: pay attention.'],
      ['She ___ a promise to help me.', 'made', 'did', 'said', 'told', 'Söz vermek: make a promise.'],
    ],
    'wish / if only': [
      ['I wish I ___ taller.', 'were', 'am', 'will be', 'have been', 'Şimdiki zamana dair dilek: wish + Past Simple (to be için were).'],
      ['If only I ___ to the party last night.', 'had gone', 'went', 'go', 'would go', 'Geçmişe dair pişmanlık: if only + Past Perfect.'],
      ['I wish you ___ making that noise!', 'would stop', 'stop', 'will stop', 'stopping', 'Birinin davranışından şikâyet: wish + would + yalın fiil.'],
    ],
  },
}

interface IcSoru { id: string; level: Seviye; topic: string; text: string; options: Partial<Record<Secenek, string>>; dogru: Secenek; aciklama: string | null }

/** Ham soruyu oyuna hazırlar: şıklar karıştırılır, A–D'ye dağıtılır. */
function soruHazirla(level: Seviye, topic: string, i: number, karis = true): IcSoru {
  const [text, dogru, y1, y2, y3, aciklama] = BANKA[level][topic][i]
  const siklar = karis ? karistir([dogru, y1, y2, y3]) : [y1, dogru, y2, y3]
  const options: Partial<Record<Secenek, string>> = {}
  HARFLER.forEach((h, j) => (options[h] = siklar[j]))
  return { id: `mq:${level}|${topic}|${i}`, level, topic, text, options, dogru: HARFLER[siklar.indexOf(dogru)], aciklama }
}

const konuSorulari = (level: Seviye, topic: string) => BANKA[level][topic].map((_, i) => soruHazirla(level, topic, i))

/** Konu: o konudan 10 rastgele soru. Karışık (topic null): seviyenin tüm sorularından 10, konu başına tercihen ≤ 3. */
function sorulariSec(sel: OyunSecimi): IcSoru[] {
  if (!seviyeMi(sel.level)) throw new Error('Geçersiz seviye')
  if (sel.topic !== null) {
    const konu = BANKA[sel.level][sel.topic]
    if (!konu) throw new Error('Geçersiz konu')
    if (konu.length < KONU_ESIGI) throw new Error('Bu konu için yeterli soru yok')
    return karistir(konuSorulari(sel.level, sel.topic)).slice(0, SORU_SAYISI)
  }
  const hepsi = karistir(Object.keys(BANKA[sel.level]).flatMap(k => konuSorulari(sel.level, k)))
  if (hepsi.length < SORU_SAYISI) throw new Error('Bu seviye için yeterli soru yok')
  const secilen: IcSoru[] = []
  const sayac = new Map<string, number>()
  for (const s of hepsi) {
    if (secilen.length >= SORU_SAYISI) break
    if ((sayac.get(s.topic) ?? 0) >= KARISIK_KONU_SINIRI) continue
    secilen.push(s)
    sayac.set(s.topic, (sayac.get(s.topic) ?? 0) + 1)
  }
  // Konu sayısı az kalırsa sınır gevşer (tercihen ≤ 3)
  for (const s of hepsi) if (secilen.length < SORU_SAYISI && !secilen.includes(s)) secilen.push(s)
  return karistir(secilen)
}

function konular(level: Seviye): TopicInfo[] {
  return Object.entries(BANKA[level]).map(([topic, l]) => ({ topic, questionCount: l.length, playable: l.length >= KONU_ESIGI }))
}

// ---------------------------------------------------------------------
// Botlar
// ---------------------------------------------------------------------
const BOT_ADLARI = [
  'Elif', 'Kerem', 'Zeynep', 'Mert', 'Ada', 'Emir', 'Defne', 'Yusuf', 'Nehir', 'Arda', 'Ecrin', 'Baran', 'Ela', 'Kaan', 'Asya', 'Deniz',
  'Ömer', 'Duru', 'Can', 'Lina', 'Eymen', 'Mira', 'Aras', 'Nil', 'Efe', 'Su', 'Alp', 'Ceren', 'Batu', 'İpek', 'Tuna', 'Yağmur',
]
interface Bot { id: string; ad: string; avatarKey: string; xp: number; wins: number; gamesPlayed: number }
const botlar = new Map<string, Bot>()
function botUret(haric: Set<string>): Bot {
  const ad = sec(BOT_ADLARI.filter(a => !haric.has(a))) ?? sec(BOT_ADLARI)
  const b: Bot = {
    id: kimlik(),
    ad,
    avatarKey: `avatar-${1 + Math.floor(Math.random() * 24)}`,
    xp: Math.floor(rastgele(0, 900)),
    wins: Math.floor(rastgele(0, 12)),
    gamesPlayed: Math.floor(rastgele(12, 40)),
  }
  botlar.set(b.id, b)
  return b
}

// ---------------------------------------------------------------------
// Oturum + profil + istatistik (localStorage)
// ---------------------------------------------------------------------
const K_UID = 'quizora.mock.uid'
const K_PROFIL = 'quizora.mock.profil'
const K_STAT = 'quizora.mock.stat'
interface Stat { xp: number; wins: number; gamesPlayed: number }

let uid: string | null = null
function benimId(): string {
  if (uid) return uid
  uid = oku<string>(K_UID)
  if (!uid) {
    uid = kimlik()
    yaz(K_UID, uid)
  }
  return uid
}
let profilBellek: Profile | null = null
function benimProfil(): Profile | null {
  if (profilBellek) return profilBellek
  const p = oku<Profile>(K_PROFIL)
  if (p && p.id === benimId()) profilBellek = p
  return profilBellek
}
let statBellek: Stat | null = null
function benimStat(): Stat {
  if (!statBellek) statBellek = oku<Stat>(K_STAT) ?? { xp: 0, wins: 0, gamesPlayed: 0 }
  return statBellek
}

// ---------------------------------------------------------------------
// Günlük görevler (bellekte; PROJE §7). Günün 3 görevi İstanbul tarihine göre deterministik;
// ilerleme o günün bitmiş mock yarışlarından ve defterde doğru çözülen sorulardan sayılır.
// ---------------------------------------------------------------------
type GorevId = 'topics2' | 'class1' | 'win1' | 'correct5' | 'friends2' | 'notebook3' | 'acc70' | 'quick1' | 'games3'
const GOREV_HAVUZ: ReadonlyArray<{ id: GorevId; title: string; target: number; xp: number }> = [
  { id: 'topics2', title: 'Bugün 2 farklı konuda yarış', target: 2, xp: 30 },
  { id: 'class1', title: 'Bir sınıf yarışında cevap ver', target: 1, xp: 30 },
  { id: 'win1', title: '1 yarışma kazan', target: 1, xp: 40 },
  { id: 'correct5', title: '5 doğru cevap ver', target: 5, xp: 20 },
  { id: 'friends2', title: '2 arkadaşınla yarış (3+ kişilik)', target: 1, xp: 30 },
  { id: 'notebook3', title: "Yanlışlarım'dan 3 soru çöz", target: 3, xp: 30 },
  { id: 'acc70', title: 'Bir yarışta %70 doğruluk yakala', target: 1, xp: 30 },
  { id: 'quick1', title: 'Hemen Katıl ile 1 yarış', target: 1, xp: 20 },
  { id: 'games3', title: '3 yarışma tamamla', target: 3, xp: 30 },
]
const GOREV_BONUS_XP = 50
const GUN_SAAT_MS = 3_600_000
const IST_MS = 3 * GUN_SAAT_MS
const istGunu = (t = Date.now()) => new Date(t + IST_MS).toISOString().slice(0, 10)
const sonrakiIstGeceYarisi = () => new Date(Date.parse(`${istGunu()}T00:00:00Z`) + 24 * GUN_SAAT_MS - IST_MS).toISOString()

/** Tarihe göre deterministik 3 görev (aynı gün → herkes için aynı görevler, aynı sıra). */
function gununGorevleri(gun: string): GorevId[] {
  let h = 2166136261
  for (let i = 0; i < gun.length; i++) h = Math.imul(h ^ gun.charCodeAt(i), 16777619)
  const l = GOREV_HAVUZ.map(g => g.id)
  for (let i = l.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0
    const j = h % (i + 1)
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l.slice(0, 3)
}

let gorevDoluIstendi = false
try {
  gorevDoluIstendi = new URLSearchParams(window.location.search).get('gorev') === 'dolu'
} catch {
  /* yok say */
}
let gorevDurum: { gun: string; ilerleme: Record<string, number>; alinan: Set<string>; konular: Set<string> } | null = null
function gorevGuncel() {
  const gun = istGunu()
  if (!gorevDurum || gorevDurum.gun !== gun) {
    const ilerleme: Record<string, number> = {}
    for (const id of gununGorevleri(gun)) ilerleme[id] = gorevDoluIstendi ? GOREV_HAVUZ.find(g => g.id === id)!.target : 0
    gorevDurum = { gun, ilerleme, alinan: new Set(), konular: new Set() }
  }
  return gorevDurum
}
function gorevIlerlet(id: GorevId, n: number) {
  const d = gorevGuncel()
  if (n > 0 && id in d.ilerleme) d.ilerleme[id] += n
}
function gorevGorunum(): DailyTasks {
  const d = gorevGuncel()
  const tasks = gununGorevleri(d.gun).map(id => {
    const h = GOREV_HAVUZ.find(g => g.id === id)!
    const progress = Math.min(h.target, d.ilerleme[id] ?? 0)
    return { id, title: h.title, target: h.target, progress, xp: h.xp, completed: progress >= h.target, claimed: d.alinan.has(id) }
  })
  return {
    date: d.gun,
    resetsAt: sonrakiIstGeceYarisi(),
    tasks,
    bonus: { xp: GOREV_BONUS_XP, completed: tasks.every(t => t.claimed), claimed: d.alinan.has('bonus') },
  }
}
interface YarisOzeti { cevaplanan: number; dogru: number; kazandi: boolean; oyuncu: number; herkeseAcik: boolean; sinif: boolean; konu: string }
/** Bitmiş yarıştan görev ilerlemesi (en az 1 soru cevaplanmış yarışlar). */
function gorevYarisBitti(o: YarisOzeti) {
  if (o.cevaplanan < 1) return
  gorevIlerlet('games3', 1)
  gorevIlerlet('correct5', o.dogru)
  if (o.kazandi) gorevIlerlet('win1', 1)
  if (o.cevaplanan >= 5 && o.dogru / o.cevaplanan >= 0.7) gorevIlerlet('acc70', 1)
  if (o.herkeseAcik) gorevIlerlet('quick1', 1)
  if (o.oyuncu >= 3 && !o.sinif) gorevIlerlet('friends2', 1)
  if (o.sinif) gorevIlerlet('class1', 1)
  // topics2: bugün yarışılan farklı konular (Karışık da bir konu sayılır)
  const d = gorevGuncel()
  if (!d.konular.has(o.konu)) {
    d.konular.add(o.konu)
    gorevIlerlet('topics2', 1)
  }
}

function fotoKucult(dosya: File): Promise<string> {
  return new Promise((coz, reddet) => {
    const url = URL.createObjectURL(dosya)
    const img = new Image()
    img.onload = () => {
      const boy = 256
      const c = document.createElement('canvas')
      c.width = boy
      c.height = boy
      const ctx = c.getContext('2d')
      if (!ctx) return reddet(new Error('Fotoğraf işlenemedi'))
      const kenar = Math.min(img.width, img.height)
      ctx.drawImage(img, (img.width - kenar) / 2, (img.height - kenar) / 2, kenar, kenar, 0, 0, boy, boy)
      URL.revokeObjectURL(url)
      coz(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reddet(new Error('Fotoğraf açılamadı'))
    }
    img.src = url
  })
}

// ---------------------------------------------------------------------
// Oyun durumu
// ---------------------------------------------------------------------
interface Cevap { secenek: Secenek | null; dogru: boolean | null; puan: number; sureMs: number }
interface IcOyuncu {
  id: string
  bot: boolean
  ad: string
  avatarKey: string | null
  photoUrl: string | null
  score: number
  currentQ: number
  correctCount: number
  wrongCount: number
  finished: boolean
  totalTimeMs: number
  qStartedAt: number | null
  cevaplar: Map<number, Cevap>
}
interface IcOyun {
  info: GameInfo
  oyuncular: IcOyuncu[] // sınıf modunda öğretmen (host) burada DEĞİL
  cikarilanlar: Set<string>
  sorular: IcSoru[]
  dinleyiciler: Set<(s: GameSnapshot) => void>
  zamanlayicilar: number[]
  saat: number | null
  sonuc: { ranking: RankedPlayer[]; xp: Map<string, XpBreakdown> } | null
}
const oyunlar = new Map<string, IcOyun>()
const kodlar = new Map<string, string>() // kod → id

function oyuncuXp(o: IcOyuncu): number {
  return o.bot ? (botlar.get(o.id)?.xp ?? 0) : benimStat().xp
}
function disOyuncu(o: IcOyuncu): PlayerState {
  const { simdiki } = kademe(oyuncuXp(o))
  return {
    userId: o.id,
    displayName: o.ad,
    avatarKey: o.avatarKey,
    photoUrl: o.photoUrl,
    score: o.score,
    currentQ: o.currentQ,
    correctCount: o.correctCount,
    wrongCount: o.wrongCount,
    finished: o.finished,
    totalTimeMs: o.totalTimeMs,
    rankKey: simdiki.key,
    rankLabel: simdiki.label,
  }
}
function anlik(g: IcOyun): GameSnapshot {
  return { game: { ...g.info }, players: g.oyuncular.map(disOyuncu) }
}
function yayinla(g: IcOyun) {
  const s = anlik(g)
  for (const cb of g.dinleyiciler) {
    try {
      cb(s)
    } catch (e) {
      console.error(e)
    }
  }
}
function zamanla(g: IcOyun, ms: number, is: () => void) {
  g.zamanlayicilar.push(window.setTimeout(is, ms))
}
function oyunBul(id: string): IcOyun {
  const g = oyunlar.get(id)
  if (!g) throw new Error('Oyun bulunamadı')
  return g
}
function oyuncuEkle(g: IcOyun, o: Omit<IcOyuncu, 'score' | 'currentQ' | 'correctCount' | 'wrongCount' | 'finished' | 'totalTimeMs' | 'qStartedAt' | 'cevaplar'>) {
  g.oyuncular.push({ ...o, score: 0, currentQ: 0, correctCount: 0, wrongCount: 0, finished: false, totalTimeMs: 0, qStartedAt: null, cevaplar: new Map() })
}
function botEkle(g: IcOyun) {
  if (g.info.status !== 'lobby' || g.oyuncular.length >= g.info.maxPlayers) return
  // Sunucudaki quick_join gibi: geri sayımın bitmesine 4 sn'den az kalan lobiye yeni oyuncu girmez
  if (g.info.isPublic && g.info.autoStartAt && Date.parse(g.info.autoStartAt) <= Date.now() + 4000) return
  const b = botUret(new Set(g.oyuncular.map(o => o.ad)))
  oyuncuEkle(g, { id: b.id, bot: true, ad: b.ad, avatarKey: b.avatarKey, photoUrl: null })
  otoBaslatGuncelle(g)
  yayinla(g)
}

/**
 * Herkese açık lobi auto_start kuralı (0009_hemen_katil.sql ile aynı):
 * oyuncu sayısı 2'ye ulaşınca şimdi + 10 sn, 5'e ulaşınca şimdi, 2'nin altına düşünce null.
 * 3. ve 4. oyuncu süreyi uzatmaz.
 */
function otoBaslatGuncelle(g: IcOyun) {
  if (!g.info.isPublic) return
  const n = g.oyuncular.length
  if (n < 2) g.info.autoStartAt = null
  else if (n >= g.info.maxPlayers) g.info.autoStartAt = new Date().toISOString()
  else if (n === 2 && !g.info.autoStartAt) g.info.autoStartAt = new Date(Date.now() + 10_000).toISOString()
}

function oyunuSil(g: IcOyun) {
  for (const t of g.zamanlayicilar) window.clearTimeout(t)
  if (g.saat !== null) window.clearInterval(g.saat)
  g.zamanlayicilar = []
  g.dinleyiciler.clear()
  oyunlar.delete(g.info.id)
  kodlar.delete(g.info.code)
}
function yeniOyun(sel: OyunSecimi, hostId: string, ayar: { mod?: OyunModu; kod?: string; speedupEnabled?: boolean } = {}): IcOyun {
  const sorular = sorulariSec(sel) // geçersiz seviye/konu ya da az soru: oyun açılmadan hata
  let kod = ayar.kod ?? kodUret()
  while (kodlar.has(kod)) kod = kodUret()
  const mod = ayar.mod ?? 'normal'
  const g: IcOyun = {
    info: {
      id: kimlik(),
      code: kod,
      level: sel.level,
      topic: sel.topic,
      mode: mod,
      maxPlayers: mod === 'class' ? SINIF_SINIRI : LOBI_SINIRI,
      speedupEnabled: ayar.speedupEnabled ?? true,
      status: 'lobby',
      hostId,
      speedupBy: null,
      startedAt: null,
      speedupAt: null,
      speedupRemainingMs: null,
      durationMs: SURE_MS,
      totalQuestions: SORU_SAYISI,
      isPublic: false,
      autoStartAt: null,
    },
    oyuncular: [],
    cikarilanlar: new Set(),
    sorular,
    dinleyiciler: new Set(),
    zamanlayicilar: [],
    saat: null,
    sonuc: null,
  }
  oyunlar.set(g.info.id, g)
  kodlar.set(kod, g.info.id)
  return g
}

function benOyuncuyum(g: IcOyun): IcOyuncu {
  const ben = g.oyuncular.find(o => o.id === benimId())
  if (!ben) throw new Error('Bu oyuna erişimin yok')
  return ben
}
/** Sınıf modunda öğretmen oyuncu değildir ama oyunun üyesidir (is_member host'u da sayar). */
const benHostum = (g: IcOyun) => g.info.hostId === benimId()

/** İlk bitiren 2× modu başlatır: kalan süre o andan itibaren iki kat hızlı akar. Öğretmen kapattıysa olmaz. */
function hizlandir(g: IcOyun, kimId: string, simdi: number): boolean {
  if (g.info.speedupAt || !g.info.speedupEnabled) return false
  g.info.speedupRemainingMs = remainingMs(g.info, simdi)
  g.info.speedupAt = new Date(simdi).toISOString()
  g.info.speedupBy = kimId
  return true
}

function cevapKaydet(g: IcOyun, o: IcOyuncu, secenek: Secenek | null, sureMs: number): { cevap: Cevap; hizlandi: boolean } {
  const soru = g.sorular[o.currentQ]
  const dogru = secenek === null ? null : secenek === soru.dogru
  const puan = scorePoints(dogru, sureMs / 1000)
  const cevap: Cevap = { secenek, dogru, puan, sureMs }
  o.cevaplar.set(o.currentQ, cevap)
  o.score += puan
  if (dogru === true) o.correctCount++
  if (dogru === false) o.wrongCount++
  o.totalTimeMs += Math.round(sureMs)
  o.currentQ++
  o.qStartedAt = null
  let hizlandi = false
  if (o.currentQ >= g.info.totalQuestions) {
    o.finished = true
    hizlandi = hizlandir(g, o.id, Date.now())
  }
  return { cevap, hizlandi }
}

/** Bot isabeti seviyeyle düşer (A1 kolay, B2 zor). */
const BOT_ISABET: Record<Seviye, number> = { a1: 0.78, a2: 0.7, b1: 0.62, b2: 0.55 }

function botCevaplat(g: IcOyun, o: IcOyuncu) {
  const gecikme = hizliMi() ? rastgele(500, 2000) : rastgele(3000, 12000)
  zamanla(g, gecikme, () => {
    if (g.info.status !== 'playing' || o.finished) return
    if (remainingMs(g.info, Date.now()) <= 0) return
    const soru = g.sorular[o.currentQ]
    const harfler = HARFLER.filter(h => soru.options[h])
    const r = Math.random()
    const secenek = r < BOT_ISABET[g.info.level] ? soru.dogru : r < 0.94 ? sec(harfler.filter(h => h !== soru.dogru)) : null
    cevapKaydet(g, o, secenek, gecikme)
    yayinla(g)
    bitisKontrol(g)
    if (!o.finished) botCevaplat(g, o)
  })
}

function bitisKontrol(g: IcOyun) {
  if (g.info.status !== 'playing') return
  const kalan = remainingMs(g.info, Date.now())
  const herkesBitti = g.oyuncular.every(o => o.finished) // öğretmen dahil değil
  if (kalan <= 0 || herkesBitti) sonlandir(g)
}

// ---------------------------------------------------------------------
// Yanlışlarım defteri (bellekte). Yarış bitince (sonlandir) insan oyuncunun gördüğü yanlış/boş
// soruları yazar; doğru yaptığı defter sorusunu çözer. Çözülmüş soru tekrar yanlışsa geri döner.
// ---------------------------------------------------------------------
interface DefterKaydi { item: MistakeItem; dogru: Secenek; aciklama: string | null; cozuldu: boolean }
const defter = new Map<string, DefterKaydi>()
const defterOyun = new Map<string, number>() // gameId → bu yarıştan deftere giren soru sayısı
const SAAT_MS = 3_600_000

/** Bankadaki bir soruyu deftere örnek kayıt olarak yazar (şık sırası sabit: B doğru). */
function ornekKayit(level: Seviye, topic: string, i: number, lastAnswer: Secenek | null, wrongCount: number, onceMs: number, aciklamaYok = false) {
  const s = soruHazirla(level, topic, i, false)
  defter.set(s.id, {
    item: { questionId: s.id, level, topic, text: s.text, imageUrl: null, options: s.options, lastAnswer, wrongCount, lastWrongAt: new Date(Date.now() - onceMs).toISOString() },
    dogru: s.dogru,
    aciklama: aciklamaYok ? null : s.aciklama,
    cozuldu: false,
  })
}
ornekKayit('a1', 'to be', 8, 'A', 2, 2 * 24 * SAAT_MS)
ornekKayit('a1', 'Present Simple', 5, 'C', 1, 5 * SAAT_MS)
ornekKayit('a2', 'Past Simple', 8, null, 1, 26 * SAAT_MS)
ornekKayit('a2', 'Comparatives & Superlatives', 6, 'D', 3, 3 * 24 * SAAT_MS)
ornekKayit('b1', 'Present Perfect', 6, 'A', 2, 4 * 24 * SAAT_MS)
ornekKayit('b1', 'Phrasal Verbs', 7, 'C', 1, 2 * SAAT_MS, true) // bilerek açıklamasız: "açıklama henüz yok" durumu
ornekKayit('b2', 'Reported Speech', 4, 'A', 1, 6 * 24 * SAAT_MS)
ornekKayit('b2', 'Collocations', 3, null, 1, 24 * SAAT_MS)

/** finish_game gibi: yarış başına bir kez. Hiç görülmeyen (süre bittiği için açılmayan) sorular girmez. */
function defteriYaz(g: IcOyun) {
  if (defterOyun.has(g.info.id)) return
  const ben = g.oyuncular.find(o => !o.bot)
  if (!ben) return
  const simdi = new Date().toISOString()
  let eklenen = 0
  g.sorular.forEach((s, i) => {
    const c = ben.cevaplar.get(i)
    const gordu = c !== undefined || (i === ben.currentQ && ben.qStartedAt !== null)
    if (!gordu) return
    const k = defter.get(s.id)
    if (c?.dogru) {
      if (k) k.cozuldu = true // yarışta doğru yapınca defterden de çözülür
      return
    }
    eklenen++
    const lastAnswer = c?.secenek ?? null
    if (k) {
      k.item.wrongCount++
      k.item.lastAnswer = lastAnswer
      k.item.lastWrongAt = simdi
      // Mock şıkları her yarışta karıştırır: son cevap harfi son yarıştaki sıraya göre, şıkları da güncelle
      k.item.options = { ...s.options }
      k.dogru = s.dogru
      k.aciklama = s.aciklama ?? k.aciklama
      k.cozuldu = false
    } else {
      defter.set(s.id, {
        item: { questionId: s.id, level: s.level, topic: s.topic, text: s.text, imageUrl: null, options: { ...s.options }, lastAnswer, wrongCount: 1, lastWrongAt: simdi },
        dogru: s.dogru,
        aciklama: s.aciklama,
        cozuldu: false,
      })
    }
  })
  defterOyun.set(g.info.id, eklenen)
}
const defterAcik = () => [...defter.values()].filter(k => !k.cozuldu)

// ---------------------------------------------------------------------
// Akıllı analiz / Performansım (sabit örnek veri; tanımlar 0011_akilli_analiz.sql ile aynı):
// answered = correct + wrong (boşlar ayrı), accuracy 0-100 bir ondalık, lowSample = answered < 3,
// byTopic: önce yeterli örnekliler (doğruluk artan), sonra lowSample; byLevel en çok çözülen önce;
// daily her zaman son 7 gün; streakDays filtrelerden bağımsız.
// ---------------------------------------------------------------------
type PerfHam = [topic: string, correct: number, wrong: number, blank: number]
const PERF_KONU: Record<Seviye, PerfHam[]> = {
  a1: [['to be', 12, 1, 0], ['Present Simple', 9, 4, 1], ['Vocabulary: Food', 8, 2, 1]],
  a2: [['Past Simple', 7, 5, 1], ['Comparatives & Superlatives', 6, 2, 0], ['Vocabulary: Travel', 3, 5, 2]],
  b1: [['Present Perfect', 4, 6, 2], ['Phrasal Verbs', 3, 4, 1], ['First & Second Conditional', 1, 1, 0]],
  b2: [],
}
const PERF_SURE: Record<Seviye, number> = { a1: 5600, a2: 7200, b1: 9100, b2: 10400 }
/** Son 7 gün (eskiden yeniye): inişli çıkışlı; 2. gün boş → seri 5 gün. */
const PERF_GUN: Record<Seviye, number[]> = {
  a1: [0.15, 0, 0.12, 0.2, 0.1, 0.18, 0.25],
  a2: [0.1, 0, 0.2, 0.15, 0.1, 0.2, 0.25],
  b1: [0, 0, 0.2, 0.25, 0, 0.25, 0.3],
  b2: [0, 0, 0, 0, 0, 0, 0],
}
const PERF_ISABET = [0.6, 0, 0.64, 0.7, 0.55, 0.68, 0.74]
const oran1 = (d: number, t: number) => (t ? Math.round((1000 * d) / t) / 10 : 0)
function istanbulGunu(onceGun: number): string {
  // Europe/Istanbul = UTC+3 (yaz saati yok)
  const d = new Date(Date.now() + 3 * SAAT_MS - onceGun * 24 * SAAT_MS)
  return d.toISOString().slice(0, 10)
}
function performansHesapla(levels: readonly Seviye[], days: number): PerformanceStats {
  const kat = days <= 7 ? 1 : days <= 30 ? 3 : 6
  const byTopic = levels.flatMap(level =>
    PERF_KONU[level].map(([topic, c, w]) => {
      const az = c + w < 3 // az örnekli konular pencereyle büyümez (örnek veri: lowSample kalsın)
      const correct = az ? c : c * kat
      const answered = az ? c + w : (c + w) * kat
      return { level, topic, answered, correct, accuracy: oran1(correct, answered), lowSample: answered < 3 }
    }),
  )
  byTopic.sort((a, b) => Number(a.lowSample) - Number(b.lowSample) || a.accuracy - b.accuracy || a.topic.localeCompare(b.topic, 'en'))
  const byLevel = levels
    .map(level => {
      const l = byTopic.filter(t => t.level === level)
      const answered = l.reduce((t, k) => t + k.answered, 0)
      const correct = l.reduce((t, k) => t + k.correct, 0)
      return { level, answered, correct, accuracy: oran1(correct, answered), avgTimeMs: PERF_SURE[level] }
    })
    .filter(d => d.answered > 0)
    .sort((a, b) => b.answered - a.answered)
  const answered = byLevel.reduce((t, d) => t + d.answered, 0)
  const correct = byLevel.reduce((t, d) => t + d.correct, 0)
  const blank = levels.flatMap(l => PERF_KONU[l]).reduce((t, [, , , b]) => t + b * kat, 0)
  const avgTimeMs = answered ? Math.round(byLevel.reduce((t, d) => t + d.avgTimeMs * d.answered, 0) / answered) : 0

  const haftalik = (l: Seviye) => PERF_KONU[l].reduce((t, [, c, w, b]) => t + c + w + b, 0)
  const daily = Array.from({ length: 7 }, (_, i) => {
    let a = 0
    let c = 0
    for (const l of levels) {
      const n = Math.round(haftalik(l) * PERF_GUN[l][i])
      a += n
      c += Math.min(n, Math.round(n * PERF_ISABET[i]))
    }
    return { date: istanbulGunu(6 - i), answered: a, correct: c }
  })
  // Seri filtrelerden bağımsız: tüm seviyelerin günleri birlikte
  let streakDays = 0
  for (let i = 6; i >= 0 && SEVIYELER.some(l => PERF_GUN[l][i] > 0); i--) streakDays++

  return {
    totals: { games: Math.max(1, Math.round((answered + blank) / 10)), answered, correct, wrong: answered - correct, blank, avgTimeMs, accuracy: oran1(correct, answered) },
    byLevel,
    byTopic,
    daily,
    streakDays,
  }
}

/** Yarışı kapatır: sıralama + XP bir kez hesaplanır (finish_game ile aynı kurallar). Öğretmen XP almaz. */
function sonlandir(g: IcOyun) {
  if (g.info.status === 'finished') return
  g.info.status = 'finished'
  if (g.saat !== null) clearInterval(g.saat)
  g.saat = null
  g.zamanlayicilar.forEach(t => clearTimeout(t))
  g.zamanlayicilar = []
  defteriYaz(g) // bitiş işaretinden önce: currentQ / qStartedAt ile "görüldü mü" belirlenir
  for (const o of g.oyuncular) o.finished = true

  const sirali = rankPlayers(g.oyuncular.map(disOyuncu))
  const xpUygula = g.oyuncular.length >= 2
  const xp = new Map<string, XpBreakdown>()
  const ranking: RankedPlayer[] = sirali.map(p => {
    const ic = g.oyuncular.find(o => o.id === p.userId)!
    const cevapladi = ic.cevaplar.size >= 1
    const kazanc: XpBreakdown = { participation: 0, points: 0, placement: 0, firstFinisher: 0, total: 0 }
    if (xpUygula && cevapladi) {
      kazanc.participation = 20
      kazanc.points = Math.max(0, Math.floor(p.score / 10))
      kazanc.placement = SIRA_XP[p.rank - 1] ?? 0
      kazanc.firstFinisher = g.info.speedupBy === p.userId ? 10 : 0
      kazanc.total = kazanc.participation + kazanc.points + kazanc.placement + kazanc.firstFinisher
    }
    xp.set(p.userId, kazanc)
    const once = oyuncuXp(ic)
    const sonra = once + kazanc.total
    if (ic.bot) {
      const b = botlar.get(ic.id)
      if (b) {
        b.xp = sonra
        if (cevapladi) b.gamesPlayed++
        if (p.rank === 1 && xpUygula) b.wins++
      }
    } else {
      const s = benimStat()
      s.xp = sonra
      if (cevapladi) s.gamesPlayed++
      if (p.rank === 1 && xpUygula && cevapladi) s.wins++
      yaz(K_STAT, s)
    }
    const kOnce = kademe(once).simdiki
    const kSonra = kademe(sonra).simdiki
    return {
      ...p,
      rankKey: kSonra.key,
      rankLabel: kSonra.label,
      xpGained: kazanc.total,
      xpBefore: once,
      xpAfter: sonra,
      rankLabelBefore: kOnce.label,
      rankLabelAfter: kSonra.label,
      rankedUp: kOnce.key !== kSonra.key,
    }
  })
  g.sonuc = { ranking, xp }
  // Günlük görevler (mock): insan oyuncunun yarış özeti (öğretmen oyuncu değil → görev ilerlemez)
  const insan = g.oyuncular.find(o => !o.bot)
  if (insan) {
    const sira = ranking.find(p => p.userId === insan.id)?.rank ?? 99
    gorevYarisBitti({
      cevaplanan: insan.correctCount + insan.wrongCount,
      dogru: insan.correctCount,
      kazandi: g.oyuncular.length >= 2 && sira === 1,
      oyuncu: g.oyuncular.length,
      herkeseAcik: g.info.isPublic,
      sinif: g.info.mode === 'class',
      konu: `${g.info.level}|${g.info.topic ?? '*'}`,
    })
  }
  yayinla(g)
  liderlikYayinla()
}

// ---------------------------------------------------------------------
// Genel liderlik
// ---------------------------------------------------------------------
const lbDinleyiciler = new Set<(r: GlobalRow[]) => void>()
const sahteLider: Bot[] = [
  { id: kimlik(), ad: 'Elif', avatarKey: 'avatar-7', xp: 1180, wins: 41, gamesPlayed: 88 },
  { id: kimlik(), ad: 'Kerem', avatarKey: 'avatar-12', xp: 905, wins: 30, gamesPlayed: 71 },
  { id: kimlik(), ad: 'Zeynep', avatarKey: 'avatar-3', xp: 640, wins: 19, gamesPlayed: 52 },
  { id: kimlik(), ad: 'Mert', avatarKey: 'avatar-18', xp: 415, wins: 11, gamesPlayed: 34 },
  { id: kimlik(), ad: 'Defne', avatarKey: 'avatar-21', xp: 180, wins: 4, gamesPlayed: 15 },
]
function satir(id: string, ad: string, avatarKey: string | null, photoUrl: string | null, s: Stat): GlobalRow {
  const { simdiki } = kademe(s.xp)
  return { userId: id, displayName: ad, avatarKey, photoUrl, xp: s.xp, rankKey: simdiki.key, rankLabel: simdiki.label, wins: s.wins, gamesPlayed: s.gamesPlayed }
}
function liderlik(): GlobalRow[] {
  const satirlar = sahteLider.map(b => satir(b.id, b.ad, b.avatarKey, null, b))
  const p = benimProfil()
  const s = benimStat()
  if (p && s.gamesPlayed > 0) satirlar.push(satir(p.id, p.displayName, p.avatarKey, p.photoUrl, s))
  return satirlar.sort((a, b) => b.xp - a.xp || b.wins - a.wins).slice(0, 20)
}
function liderlikYayinla() {
  const r = liderlik()
  lbDinleyiciler.forEach(cb => cb(r))
}

function profilGerekli(): Profile {
  const p = benimProfil()
  if (!p) throw new Error('Önce profilini oluştur')
  return p
}

/** Bilinmeyen kod: botun kurduğu sahte bir lobi (Karışık, rastgele seviye). ?sinif=1 ise öğretmenin açtığı sınıf yarışı. */
function sahteLobi(kod: string, p: Profile): IcOyun {
  const sel: OyunSecimi = { level: sec(SEVIYELER), topic: null }
  if (sinifTestiMi()) {
    const ogretmen = botUret(new Set())
    const g = yeniOyun(sel, ogretmen.id, { mod: 'class', kod })
    oyuncuEkle(g, { id: p.id, bot: false, ad: p.displayName, avatarKey: p.avatarKey, photoUrl: p.photoUrl })
    for (let i = 0; i < 17; i++) zamanla(g, 300 + i * 250, () => botEkle(g))
    zamanla(g, 6500, () => {
      if (g.info.status === 'lobby') baslat(g)
    })
    return g
  }
  const host = botUret(new Set())
  const g = yeniOyun(sel, host.id, { kod })
  oyuncuEkle(g, { id: host.id, bot: true, ad: host.ad, avatarKey: host.avatarKey, photoUrl: null })
  oyuncuEkle(g, { id: p.id, bot: false, ad: p.displayName, avatarKey: p.avatarKey, photoUrl: p.photoUrl })
  zamanla(g, 2000, () => botEkle(g))
  zamanla(g, 5000, () => {
    if (g.info.status === 'lobby') baslat(g)
  })
  return g
}

// ---------------------------------------------------------------------
// API
// ---------------------------------------------------------------------
export const api: QuizoraApi = {
  async ensureSession() {
    return benimId()
  },

  async getServerOffsetMs() {
    return 0
  },

  async getProfile() {
    await ag()
    const p = benimProfil()
    return p ? { ...p } : null
  },

  async saveProfile({ displayName, avatarKey, photoFile }) {
    await ag()
    const ad = displayName.trim()
    if (ad.length < 2 || ad.length > 20) throw new Error('Ad 2–20 karakter olmalı')
    let photoUrl = benimProfil()?.photoUrl ?? null
    if (photoFile) {
      if (photoFile.size > 5 * 1024 * 1024) throw new Error('Fotoğraf çok büyük (en fazla 5 MB)')
      photoUrl = await fotoKucult(photoFile)
    }
    const p: Profile = { id: benimId(), displayName: ad, avatarKey, photoUrl }
    profilBellek = p
    yaz(K_PROFIL, p)
    return { ...p }
  },

  async getTopics(level) {
    await ag()
    if (!seviyeMi(level)) throw new Error('Geçersiz seviye')
    return konular(level)
  },

  async createGame(sel) {
    await ag()
    const p = profilGerekli()
    const g = yeniOyun(sel, p.id)
    oyuncuEkle(g, { id: p.id, bot: false, ad: p.displayName, avatarKey: p.avatarKey, photoUrl: p.photoUrl })
    zamanla(g, 1500, () => botEkle(g))
    zamanla(g, 3000, () => botEkle(g))
    return { gameId: g.info.id, code: g.info.code }
  },

  /** Öğretmen sınıf yarışı açar: kendisi oyuncu değildir; öğrenciler (botlar) ~0,5 sn arayla katılır. */
  async createClassGame(sel, opts = {}) {
    await ag()
    const p = profilGerekli()
    const g = yeniOyun(sel, p.id, { mod: 'class', speedupEnabled: opts.speedupEnabled ?? true })
    const n = 12 + Math.floor(Math.random() * 10)
    let t = 1200
    for (let i = 0; i < n; i++) {
      zamanla(g, t, () => botEkle(g))
      t += rastgele(300, 1100)
    }
    return { gameId: g.info.id, code: g.info.code }
  },

  async kickPlayer(gameId, userId) {
    await ag()
    const g = oyunBul(gameId)
    if (!benHostum(g)) throw new Error('Bu oyuna erişimin yok')
    if (g.info.status !== 'lobby') throw new Error('Oyun başladı')
    if (!g.oyuncular.some(o => o.id === userId)) throw new Error('Oyuncu bulunamadı')
    g.oyuncular = g.oyuncular.filter(o => o.id !== userId)
    g.cikarilanlar.add(userId) // aynı oyuna tekrar giremez
    yayinla(g)
  },

  async getClassReport(gameId): Promise<ClassReport> {
    await ag()
    const g = oyunBul(gameId)
    if (!benHostum(g)) throw new Error('Bu oyuna erişimin yok')
    if (g.info.mode !== 'class') throw new Error('Bu oyun bir sınıf yarışı değil')
    if (g.info.status !== 'finished' || !g.sonuc) throw new Error('Yarış henüz bitmedi')
    const kisi = g.oyuncular.length
    const questions = g.sorular.map((s, i) => {
      let answeredCount = 0
      let correctCount = 0
      for (const o of g.oyuncular) {
        const c = o.cevaplar.get(i)
        if (c && c.secenek !== null) answeredCount++
        if (c?.dogru) correctCount++
      }
      return {
        position: i,
        topic: s.topic,
        text: s.text,
        imageUrl: null,
        options: { ...s.options },
        correctOption: s.dogru,
        explanation: s.aciklama,
        answeredCount,
        correctCount,
        blankCount: kisi - answeredCount,
        correctPct: kisi ? Math.round((100 * correctCount) / kisi) : 0,
      }
    })
    questions.sort((a, b) => a.correctPct - b.correctPct || a.position - b.position)
    return { questions, ranking: g.sonuc.ranking.map(r => ({ ...r })) }
  },

  async joinGame(kod) {
    await ag()
    const p = profilGerekli()
    const temiz = kodNormalle(kod)
    if (!/^QZ-[A-Z0-9]{4}$/.test(temiz)) throw new Error('Oyun kodu geçersiz')
    const varOlan = kodlar.get(temiz)
    if (varOlan) {
      const g = oyunBul(varOlan)
      if (g.oyuncular.some(o => o.id === p.id) || g.info.hostId === p.id) return { gameId: g.info.id }
      if (g.cikarilanlar.has(p.id)) throw new Error('Bu oyundan çıkarıldın')
      if (g.info.status !== 'lobby') throw new Error('Bu yarış çoktan başladı')
      if (g.oyuncular.length >= g.info.maxPlayers) throw new Error(`Lobi dolu (en fazla ${g.info.maxPlayers} kişi)`)
      if (g.info.isPublic && g.info.autoStartAt && Date.parse(g.info.autoStartAt) <= Date.now()) throw new Error('Oyun başlamak üzere')
      oyuncuEkle(g, { id: p.id, bot: false, ad: p.displayName, avatarKey: p.avatarKey, photoUrl: p.photoUrl })
      otoBaslatGuncelle(g)
      yayinla(g)
      return { gameId: g.info.id }
    }
    return { gameId: sahteLobi(temiz, p).info.id }
  },

  async getGameByCode(kod) {
    await ag()
    const id = kodlar.get(kodNormalle(kod))
    if (!id) throw new Error('Oyun bulunamadı')
    return anlik(oyunBul(id))
  },

  async startGame(gameId) {
    await ag()
    const g = oyunBul(gameId)
    if (g.info.hostId !== benimId()) throw new Error('Yarışı yalnızca lobiyi kuran başlatabilir')
    if (g.info.status !== 'lobby') throw new Error('Yarış zaten başladı')
    if (g.oyuncular.length < 2) throw new Error('Başlamak için en az 2 oyuncu gerekli')
    baslat(g)
  },

  /**
   * Hemen Katıl: mock her zaman yeni herkese açık lobi açar (aynı seviye + konuda hâlâ beklediğin
   * lobin varsa onu döndürür, created=false). 2 sn sonra bir bot girer → autoStartAt = +10 sn;
   * ardından 1-2 bot daha 3-6 sn arayla katılabilir.
   */
  async quickJoin(sel) {
    await ag()
    const p = profilGerekli()
    for (const g of oyunlar.values()) {
      if (
        g.info.isPublic && g.info.status === 'lobby' && g.info.level === sel.level && g.info.topic === sel.topic &&
        g.oyuncular.some(o => o.id === p.id)
      ) {
        return { gameId: g.info.id, code: g.info.code, created: false }
      }
    }
    const g = yeniOyun(sel, p.id)
    g.info.isPublic = true
    oyuncuEkle(g, { id: p.id, bot: false, ad: p.displayName, avatarKey: p.avatarKey, photoUrl: p.photoUrl })
    let t = 2000
    zamanla(g, t, () => botEkle(g))
    const ekBot = Math.random() < 0.5 ? 1 : 2
    for (let i = 0; i < ekBot; i++) {
      t += rastgele(3000, 6000)
      zamanla(g, t, () => botEkle(g))
    }
    return { gameId: g.info.id, code: g.info.code, created: true }
  },

  /** autoStartAt geçmişse ve en az 2 oyuncu varsa başlatır; aksi hâlde sessizce hiçbir şey yapmaz. */
  async startIfReady(gameId) {
    await ag()
    const g = oyunBul(gameId)
    benOyuncuyum(g)
    if (
      g.info.status === 'lobby' &&
      g.info.isPublic &&
      g.info.autoStartAt !== null &&
      Date.parse(g.info.autoStartAt) <= Date.now() &&
      g.oyuncular.length >= 2
    ) {
      baslat(g)
    }
  },

  /** Lobiden çık. Başlamış oyunda 'Oyun başladı'. İnsan kalmazsa (ya da öğretmen çıkarsa) oyun silinir; host ayrılırsa devredilir. */
  async leaveGame(gameId) {
    await ag()
    const g = oyunlar.get(gameId)
    if (!g) return
    const benim = benimId()
    if (g.info.mode === 'class' && benHostum(g)) {
      if (g.info.status === 'lobby') oyunuSil(g)
      return
    }
    if (!g.oyuncular.some(o => o.id === benim)) throw new Error('Bu oyuna erişimin yok')
    if (g.info.status !== 'lobby') throw new Error('Oyun başladı')
    g.oyuncular = g.oyuncular.filter(o => o.id !== benim)
    // Mock'ta botlar tek başına oynamaz: insan oyuncu kalmadıysa lobiyi kapat
    if (!g.oyuncular.some(o => !o.bot)) {
      oyunuSil(g)
      return
    }
    if (g.info.hostId === benim) g.info.hostId = g.oyuncular[0].id
    otoBaslatGuncelle(g)
    yayinla(g)
  },

  async getQuestion(gameId, position) {
    await ag()
    const g = oyunBul(gameId)
    const ben = benOyuncuyum(g) // öğretmen soru almaz: 'Bu oyuna erişimin yok'
    const simdi = Date.now()
    if (g.info.status === 'finished') throw new Error('Oyun bitti')
    if (g.info.status !== 'playing' || !g.info.startedAt || simdi < new Date(g.info.startedAt).getTime()) throw new Error('Oyun başlamadı')
    if (remainingMs(g.info, simdi) <= 0) throw new Error('Süre doldu')
    if (position < 0 || position >= g.info.totalQuestions || position !== ben.currentQ) throw new Error('Sıra dışı soru')
    if (ben.qStartedAt === null) ben.qStartedAt = simdi // tekrar istekte sıfırlanmaz
    const s = g.sorular[position]
    const q: Question = { position, level: s.level, topic: s.topic, text: s.text, imageUrl: null, options: { ...s.options } }
    return q
  },

  async submitAnswer(gameId, position, secenek) {
    await ag()
    const g = oyunBul(gameId)
    const ben = benOyuncuyum(g)
    const simdi = Date.now()
    if (g.info.status === 'finished') throw new Error('Oyun bitti')
    if (g.info.status !== 'playing') throw new Error('Oyun başlamadı')
    if (secenek !== null && !HARFLER.includes(secenek)) throw new Error('Geçersiz şık')
    if (ben.cevaplar.has(position)) throw new Error('Bu soru zaten cevaplandı')
    if (position !== ben.currentQ) throw new Error('Sıra dışı soru')
    if (remainingMs(g.info, simdi) <= 0) throw new Error('Süre doldu')
    if (ben.qStartedAt === null) throw new Error('Soru henüz açılmadı')
    const soru = g.sorular[position]
    const { cevap, hizlandi } = cevapKaydet(g, ben, secenek, simdi - ben.qStartedAt)
    const sonuc: AnswerResult = {
      correct: cevap.dogru === true,
      points: cevap.puan,
      correctOption: soru.dogru,
      newScore: ben.score,
      finished: ben.finished,
      speedupTriggered: hizlandi,
    }
    yayinla(g)
    bitisKontrol(g)
    return sonuc
  },

  async finishGame(gameId) {
    await ag()
    const g = oyunBul(gameId)
    const ben = g.oyuncular.find(o => o.id === benimId()) ?? null
    if (!ben && !benHostum(g)) throw new Error('Bu oyuna erişimin yok')
    if (g.info.status !== 'finished') {
      if (g.info.status === 'lobby') throw new Error('Yarış henüz bitmedi')
      if (remainingMs(g.info, Date.now()) > 0 && g.oyuncular.some(o => !o.finished)) throw new Error('Yarış henüz bitmedi')
      sonlandir(g)
    }
    const { ranking, xp } = g.sonuc!
    let toplamDogru = 0
    if (ben) for (const c of ben.cevaplar.values()) if (c.dogru) toplamDogru += c.puan
    const dogru = ben?.correctCount ?? 0
    const yanlis = ben?.wrongCount ?? 0
    const result: GameResult = {
      winnerId: ranking[0]?.userId ?? '',
      ranking: ranking.map(r => ({ ...r })),
      breakdown: {
        base: 100 * dogru,
        bonus: toplamDogru - 100 * dogru,
        penalty: 25 * yanlis,
        correct: dogru,
        wrong: yanlis,
        blank: ben ? Math.max(0, g.info.totalQuestions - dogru - yanlis) : 0,
      },
      xpBreakdown: { ...((ben && xp.get(ben.id)) || { participation: 0, points: 0, placement: 0, firstFinisher: 0, total: 0 }) },
    }
    return result
  },

  async getGlobalLeaderboard() {
    await ag()
    return liderlik()
  },

  /** Yarış sonrası soru incelemesi (yalnızca çağıran oyuncunun cevapları). Bitmeden: 'Yarış henüz bitmedi'. */
  async getGameReview(gameId): Promise<GameReview> {
    await ag()
    const g = oyunBul(gameId)
    const ben = benOyuncuyum(g)
    if (g.info.status !== 'finished') throw new Error('Yarış henüz bitmedi')
    const items: ReviewItem[] = g.sorular.map((s, i) => {
      const c = ben.cevaplar.get(i)
      const outcome: ReviewOutcome = !c || c.secenek === null ? 'blank' : c.dogru ? 'correct' : 'wrong'
      return {
        position: i,
        level: s.level,
        topic: s.topic,
        text: s.text,
        imageUrl: null,
        options: { ...s.options },
        selected: outcome === 'blank' ? null : (c?.secenek ?? null),
        correctOption: s.dogru,
        outcome,
        points: c?.puan ?? 0,
        timeMs: outcome === 'blank' || !c ? null : Math.round(c.sureMs),
        // Son sorunun açıklaması bilerek boş: gerçek veride bazı açıklamalar henüz yüklenmemiş olabilir
        explanation: i === g.sorular.length - 1 ? null : s.aciklama,
      }
    })
    return { items, addedToNotebook: defterOyun.get(g.info.id) ?? 0 }
  },

  async getMistakeSummary(): Promise<MistakeSummary> {
    await ag()
    const sayac = new Map<string, { level: Seviye; topic: string; count: number }>()
    const acik = defterAcik()
    for (const { item } of acik) {
      const a = `${item.level}|${item.topic}`
      const s = sayac.get(a) ?? { level: item.level, topic: item.topic, count: 0 }
      s.count++
      sayac.set(a, s)
    }
    return {
      total: acik.length,
      resolvedTotal: defter.size - acik.length,
      byTopic: [...sayac.values()].sort((a, b) => b.count - a.count || a.level.localeCompare(b.level) || a.topic.localeCompare(b.topic, 'en')),
    }
  },

  async getMistakes(opts = {}): Promise<MistakeItem[]> {
    await ag()
    if (opts.level && !seviyeMi(opts.level)) throw new Error('Geçersiz seviye')
    let l = defterAcik().map(k => k.item)
    if (opts.level) l = l.filter(m => m.level === opts.level)
    if (opts.topic) l = l.filter(m => m.topic === opts.topic)
    l.sort((a, b) => Date.parse(b.lastWrongAt) - Date.parse(a.lastWrongAt))
    if (opts.limit) l = l.slice(0, opts.limit)
    return l.map(m => ({ ...m, options: { ...m.options } })) // doğru şık ve açıklama YOK
  },

  async practiceAnswer(questionId, selected): Promise<PracticeResult> {
    await ag()
    const k = defter.get(questionId)
    if (!k || k.cozuldu) throw new Error('Bu soru defterinde yok')
    if (!k.item.options[selected]) throw new Error('Geçersiz şık')
    const isCorrect = selected === k.dogru
    if (isCorrect) {
      k.cozuldu = true
      gorevIlerlet('notebook3', 1)
    } else {
      k.item.wrongCount++
      k.item.lastAnswer = selected
      k.item.lastWrongAt = new Date().toISOString()
    }
    return { isCorrect, correctOption: k.dogru, explanation: k.aciklama, resolved: isCorrect }
  },

  async getDailyTasks(): Promise<DailyTasks> {
    await ag()
    return gorevGorunum()
  },

  /** Görev (ya da 'bonus') ödülü: XP eklenir; tier = rütbe etiketi. Hatalar 0012 ile aynı. */
  async claimDailyTask(taskId): Promise<ClaimResult> {
    await ag()
    if (!taskId) throw new Error('Geçersiz görev')
    const d = gorevGuncel()
    const v = gorevGorunum()
    let xpGained: number
    if (taskId === 'bonus') {
      if (v.bonus.claimed) throw new Error('Ödül zaten alındı')
      if (!v.bonus.completed) throw new Error('Önce üç görevin ödülünü al')
      xpGained = v.bonus.xp
    } else {
      const t = v.tasks.find(x => x.id === taskId)
      if (!t) throw new Error('Bu görev bugünün görevi değil')
      if (t.claimed) throw new Error('Ödül zaten alındı')
      if (!t.completed) throw new Error('Görev henüz tamamlanmadı')
      xpGained = t.xp
    }
    d.alinan.add(taskId)
    const st = benimStat()
    const once = st.xp
    st.xp += xpGained
    yaz(K_STAT, st)
    liderlikYayinla()
    return { xpGained, newXp: st.xp, tierBefore: kademe(once).simdiki.label, tierAfter: kademe(st.xp).simdiki.label }
  },

  async getPerformance(opts = {}): Promise<PerformanceStats> {
    await ag()
    if (opts.level && !seviyeMi(opts.level)) throw new Error('Geçersiz seviye')
    const days = Math.min(365, Math.max(1, Math.round(opts.days ?? 30)))
    return performansHesapla(opts.level ? [opts.level] : SEVIYELER, days)
  },

  async removeMistake(questionId) {
    await ag()
    const k = defter.get(questionId)
    if (!k || k.cozuldu) throw new Error('Bu soru defterinde yok')
    k.cozuldu = true
  },

  async getMyStats() {
    await ag()
    const s = benimStat()
    return istatistik(s.xp, s.wins, s.gamesPlayed)
  },

  subscribeGame(gameId, cb): Unsubscribe {
    const g = oyunlar.get(gameId)
    if (!g) return () => {}
    g.dinleyiciler.add(cb)
    const s = anlik(g)
    queueMicrotask(() => {
      if (g.dinleyiciler.has(cb)) cb(s)
    })
    return () => {
      g.dinleyiciler.delete(cb)
    }
  },

  subscribeGlobalLeaderboard(cb): Unsubscribe {
    lbDinleyiciler.add(cb)
    const r = liderlik()
    queueMicrotask(() => {
      if (lbDinleyiciler.has(cb)) cb(r)
    })
    return () => {
      lbDinleyiciler.delete(cb)
    }
  },
}

function baslat(g: IcOyun) {
  g.info.status = 'playing'
  g.info.startedAt = new Date(Date.now() + 3000).toISOString() // 3-2-1 geri sayım
  yayinla(g)
  for (const o of g.oyuncular) if (o.bot) zamanla(g, 3000, () => botCevaplat(g, o))
  g.saat = window.setInterval(() => bitisKontrol(g), 250)
}
