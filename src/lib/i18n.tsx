// -----------------------------------------------------------------------------
// Lightweight bilingual (Azerbaijani / English) i18n.
//
// The game itself is an Azerbaijani word game, but the *interface* ships full
// English so the site satisfies AdSense's supported-language policy (Azerbaijani
// is not a supported publishing language). Players pick their language in
// Settings; it also drives <html lang> and the meta description.
//
// Usage:  const t = useT();  t('mode.daily')  /  t('footer.dailyPuzzle', { n: 42 })
// Arrays: winMessages(lang), monthNames(lang), weekdayNames(lang)
// -----------------------------------------------------------------------------

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Lang } from './storage'

type Dict = Record<string, string>

const az: Dict = {
  // header
  'mode.daily': 'Gündəlik',
  'mode.unlimited': 'Limitsiz',
  'mode.blitz': '⚡Blitz',
  'mode.more': 'Daha çox rejim',
  'mode.new': 'yeni rejim',
  'mode.precision': 'Dəqiqlik',
  'mode.precisionDesc': 'Sözü cəmi 3 cəhddə tap',
  'mode.marathon': 'Marafon',
  'mode.marathonDesc': 'Düşünmək üçün 8 cəhdin var',
  'length.suffix': 'hərf',
  'length.choose': 'Söz uzunluğunu seçin',
  'a11y.hint': 'İpucu',
  'a11y.stats': 'Statistika',
  'a11y.leaderboard': 'Reytinq',
  'a11y.calendar': 'Təqvim',
  'a11y.settings': 'Tənzimləmələr',
  'a11y.help': 'Necə oynanılır?',
  'a11y.length': 'Söz uzunluğu',
  'a11y.mode': 'Rejim',
  'a11y.close': 'Bağla',
  'a11y.keyboard': 'Azərbaycan klaviaturası',
  'keyboard.backspace': 'Son hərfi sil',
  'keyboard.enter': 'Təxmini yoxla',
  'keyboard.enterShort': 'Yoxla',
  'streak.title': 'Cari qalibiyyət seriyası',

  // footer
  'footer.dailyPuzzle': 'Gündəlik tapmaca #{n}',
  'footer.unlimited': 'Limitsiz rejim',
  'footer.pack': 'Mövzu seç',
  'footer.packAll': 'Mövzu: Hamısı',
  'footer.giveUp': 'Təslim ol',
  'footer.giveUpTitle': 'Təslim ol — sözü göstər',
  'footer.newGame': 'Yeni oyun',
  'footer.loading': 'Yüklənir…',

  // blitz
  'blitz.start': 'Başla',
  'blitz.startTitle': '{n} saniyə · Blitz',
  'blitz.startHint': '{n} saniyədə neçə söz tapa bilərsən?',
  'blitz.duration': 'Müddət',
  'blitz.custom': 'Öz vaxtın',
  'blitz.seconds': 'saniyə',
  'blitz.points': 'xal',
  'blitz.words': 'söz',
  'blitz.over': '⚡ Blitz bitdi!',
  'blitz.solved': '{n} söz tapıldı · {len} hərf',
  'blitz.lastWord': 'Son söz',
  'blitz.playAgain': 'Yenidən oyna',
  'blitz.firstLetterStarts': 'Vaxt ilk hərflə başlayır',

  // toasts / results
  'toast.word': 'Söz: {w}',
  'toast.points': '+{n} xal',
  'toast.hintSoon': 'İpucu tezliklə! 💡 Reklama baxıb bir hərf açacaqsınız.',
  'toast.timeLimit': '1 saatlıq oyun limiti bitdi — söz açıqlandı.',
  'toast.extremeExcluded': '"{L}" artıq istisna olunub',
  'share.label': 'Nəticəni paylaş',
  'share.button': 'Paylaş',
  'share.copiedShort': 'Kopyalandı ✓',
  'share.copied': 'Nəticə kopyalandı',
  'share.failed': 'Paylaşmaq alınmadı',
  'share.imgSaved': 'Şəkil yükləndi',
  'share.imgFailed': 'Şəkil yaradılmadı',
  'share.image': 'Şəkil kimi paylaş',
  'replay.title': 'Nəticə təkrarı',
  'replay.caption': '{n} cəhdin rəngli hekayəsi',
  'replay.playAgain': 'Yenidən göstər',
  'replay.shareVideo': 'Video kimi paylaş',
  'replay.rendering': 'Video hazırlanır…',
  'replay.note': 'Animasiya cavabın hərflərini göstərmir — paylaşmaq təhlükəsizdir.',
  'replay.saved': 'Animasiya cihazınıza endirildi',
  'replay.failed': 'Bu brauzerdə video yaratmaq alınmadı',
  'replay.fallbackImage': 'Video dəstəklənmir — nəticə şəkil kimi hazırlanır',

  // stats modal
  'stats.title': 'Statistika',
  'stats.result': 'Nəticə',
  'stats.played': 'Oyun',
  'stats.winPct': 'Qalibiyyət',
  'stats.streak': 'Seriya',
  'stats.maxStreak': 'Ən uzun',
  'stats.distribution': 'Təxmin paylanması',
  'stats.goals': 'Şəxsi hədəflər',
  'stats.streakGoal': 'Növbəti seriya hədəfi',
  'stats.gamesGoal': 'Oyun mərhələsi',
  'stats.fastest': 'Ən sürətli',
  'stats.slowest': 'Ən yavaş',
  'stats.avgTries': 'Orta cəhd',
  'stats.avgTime': 'Orta vaxt',
  'stats.bestScore': 'Ən yüksək xal',
  'stats.nextDaily': 'Növbəti gündəlik',
  'stats.answer': 'Söz',
  'stats.newRecord': 'YENİ REKORD',
  'stats.attemptTime': '{n}-cü cəhddə · {t}',
  'stats.lostDaily': 'Sözü tapa bilmədin — sabah yeni şans!',
  'stats.lostOther': 'Sözü tapa bilmədin — yenidən cəhd et!',
  'stats.pointsGuess': 'Təxmin',
  'stats.pointsTime': 'Vaxt',
  'stats.pointsLength': 'Uzunluq',
  'stats.next': 'Növbəti',
  'stats.nextWord': 'Növbəti söz',

  // win headlines (joined with |)
  'win.headlines': 'Möhtəşəm!|Əla!|Afərin!|Çox gözəl!|Yaxşı!|Fürsət son anda!',

  // settings
  'settings.title': 'Tənzimləmələr',
  'settings.appearance': 'Görünüş',
  'settings.appearanceDesc': 'Klassik qaranlıq və ya işıqlı görünüş',
  'settings.theme.dark': 'Qaranlıq',
  'settings.theme.light': 'İşıqlı',
  'settings.language': 'Dil / Language',
  'settings.languageDesc': 'İnterfeys dili',
  'settings.hard': 'Çətin rejim',
  'settings.hardLocked': 'Oyun bitdikdən sonra dəyişdirilə bilər',
  'settings.hardDesc': 'Aşkarlanan ipuçları sonrakı təxminlərdə istifadə olunmalıdır',
  'settings.extreme': 'Çətin+ rejim',
  'settings.extremeDesc': 'İstisna olunmuş (boz) hərflər ümumiyyətlə yığıla bilməz',
  'settings.contrast': 'Yüksək kontrast',
  'settings.contrastDesc': 'Rəng korluğu üçün əlçatan rənglər',
  'settings.autoStats': 'Nəticəni avtomatik göstər',
  'settings.autoStatsDesc':
    'Oyun bitəndə statistikanı aç. Söndürsəniz, ard-arda oynaya bilərsiniz (nəticəni statistika düyməsindən görə bilərsiniz)',
  'settings.credit': 'Sözlə · Azərbaycan dilində söz oyunu',
  'settings.privacy': 'Məxfilik Siyasəti',
  'settings.terms': 'İstifadə Şərtləri',
  'settings.install': 'Sözlə-ni quraşdır',
  'settings.installDesc': 'Oyunu ayrıca tətbiq kimi quraşdır və internet olmayanda da oyna',
  'settings.installedDesc': 'Sözlə bu cihazda tətbiq kimi quraşdırılıb',
  'settings.installed': 'Quraşdırılıb',
  'settings.installButton': 'Quraşdır',
  'settings.installMenu': 'Brauzer menyusundan əlavə et',
  'install.guideTitle': 'Telefona əlavə etmə qaydası',
  'install.guideDesc': 'Bir dəfə əlavə edin, sonra tətbiq kimi açın.',
  'install.android1': 'Chrome-da yuxarıdakı ⋮ menyusunu açın.',
  'install.android2': '“Tətbiqi quraşdır” və ya “Əsas ekrana əlavə et” seçin.',
  'install.android3': '“Quraşdır” düyməsi ilə təsdiqləyin.',
  'install.ios1': 'Saytı Safari-də açın.',
  'install.ios2': 'Paylaş düyməsinə (□↑) toxunun.',
  'install.ios3': '“Əsas ekrana əlavə et” → “Əlavə et” seçin.',
  'install.offline': 'İlk açılışdan sonra əsas oyun internet olmadan da işləyir.',

  // help
  'help.title': 'Necə oynanılır?',
  'help.p1a': 'Gizli sözü',
  'help.p1b': '6 cəhddə',
  'help.p1c': ' tap. Hər cəhd siyahıda olan həqiqi bir söz olmalıdır.',
  'help.p2': 'Hər təxmindən sonra xanaların rəngi sözə nə qədər yaxın olduğunu göstərir.',
  'help.ruleCorrect': 'hərfi sözdə var və düzgün yerdədir.',
  'help.rulePresent': 'hərfi sözdə var, amma başqa yerdədir.',
  'help.ruleAbsent': 'hərfi sözdə heç yerdə yoxdur.',
  'help.note':
    'Söz uzunluğunu yuxarıdan seçə bilərsən. Hər gün üçün yeni Gündəlik tapmaca var, ya da Limitsiz rejimdə istədiyin qədər oyna.',
  'help.gotIt': 'Başa düşdüm — oynayaq',
  'help.eyebrow': 'Sürətli başlanğıc',
  'help.heroTitle': 'Gizli sözü 6 cəhddə tap',
  'help.heroText': 'Həqiqi Azərbaycan sözü yazın, “Yoxla” düyməsinə basın və rənglərin köməyi ilə cavaba yaxınlaşın.',
  'help.quickFacts': 'Oyunun qısa qaydaları',
  'help.tries': 'cəhd',
  'help.hiddenWord': 'gizli söz',
  'help.fun': 'əyləncə',
  'help.readColours': 'Rəngləri belə oxu',
  'help.correctTitle': 'Düzgün yer',
  'help.presentTitle': 'Sözdə var',
  'help.absentTitle': 'Sözdə yoxdur',
  'help.chooseMode': 'Öz ritmini seç',
  'help.chooseModeDesc': 'Hər rejimin fərqli məqsədi var.',
  'help.dailyDesc': 'Hamı üçün eyni gündəlik söz',
  'help.unlimitedDesc': 'Dayanmadan yeni sözlər',
  'help.blitzDesc': 'Vaxta qarşı xal yarışı',
  'help.hardTitle': 'Çətin və Çətin+ rejimi',
  'help.hardDesc': 'Çətin rejim bütün açılmış ipuclarını məcburi edir. Çətin+ boz hərflərin yenidən yazılmasını da bloklayır.',
  'help.shortcuts': 'Klaviatura qısayolları',
  'help.submit': 'Yoxla',
  'help.delete': 'Sil',
  'help.newRound': 'Yeni oyun',
  'help.exampleLabel': 'Nümunə təxmin',
  'help.exampleGameplay': 'Rənglər cavaba necə aparır?',
  'help.exampleHint': 'Hər sətirdə vurğulanan xanaya baxın',
  'help.exampleCaption': 'Yaşıl S yerindədir; sarı Ö və Ə sözdədir, amma başqa mövqelərdədir.',
  'help.ruleCorrectShort': 'Hərf və mövqeyi düzdür.',
  'help.rulePresentShort': 'Hərf var, mövqeyi səhvdir.',
  'help.ruleAbsentShort': 'Bu hərf sözdə yoxdur.',
  'help.stepsLabel': 'Oyunun üç addımı',
  'help.stepType': 'Sözü yazın',
  'help.stepCheck': 'Yoxlayın',
  'help.stepLearn': 'Rəngdən nəticə çıxarın',
  'help.hardDescShort': 'Tapdığınız ipuclarından növbəti təxminlərdə mütləq istifadə edin.',

  // leaderboard
  'lb.title': '🏆 Reytinq',
  'lb.bestTime': 'Ən yaxşı vaxt',
  'lb.mostWords': 'Ən çox söz',
  'lb.bestScore': 'Ən yüksək xal',
  'lb.avgTime': 'Orta vaxt',
  'lb.avgTries': 'Orta cəhd',
  'lb.avgWords': 'Orta söz',
  'lb.loading': 'Yüklənir…',
  'lb.global': '🌍 Qlobal · {n} oyun · adsız',
  'lb.local': '📱 Yalnız bu cihaz · {n} oyun (qlobal reytinq üçün Supabase qoşun)',

  // calendar
  'cal.title': '📅 Təqvim',
  'cal.won': 'Qazanılıb',
  'cal.lost': 'Uduzulub',
  'cal.notPlayed': 'Oynanılmayıb',
  'cal.streak': '{n}/{total} gün',
  'cal.empty': 'Hələ oyun yoxdur',
}

const en: Dict = {
  'mode.daily': 'Daily',
  'mode.unlimited': 'Unlimited',
  'mode.blitz': '⚡Blitz',
  'mode.more': 'More game modes',
  'mode.new': 'new modes',
  'mode.precision': 'Precision',
  'mode.precisionDesc': 'Find the word in only 3 tries',
  'mode.marathon': 'Marathon',
  'mode.marathonDesc': 'You have 8 attempts to think it through',
  'length.suffix': 'letters',
  'length.choose': 'Choose word length',
  'a11y.hint': 'Hint',
  'a11y.stats': 'Statistics',
  'a11y.leaderboard': 'Leaderboard',
  'a11y.calendar': 'Calendar',
  'a11y.settings': 'Settings',
  'a11y.help': 'How to play?',
  'a11y.length': 'Word length',
  'a11y.mode': 'Mode',
  'a11y.close': 'Close',
  'a11y.keyboard': 'Azerbaijani keyboard',
  'keyboard.backspace': 'Delete last letter',
  'keyboard.enter': 'Submit guess',
  'keyboard.enterShort': 'Enter',
  'streak.title': 'Current win streak',

  'footer.dailyPuzzle': 'Daily puzzle #{n}',
  'footer.unlimited': 'Unlimited mode',
  'footer.pack': 'Pick a topic',
  'footer.packAll': 'Topic: All',
  'footer.giveUp': 'Give up',
  'footer.giveUpTitle': 'Give up — reveal the word',
  'footer.newGame': 'New game',
  'footer.loading': 'Loading…',

  'blitz.start': 'Start',
  'blitz.startTitle': '{n} seconds · Blitz',
  'blitz.startHint': 'How many words can you find in {n} seconds?',
  'blitz.duration': 'Duration',
  'blitz.custom': 'Custom time',
  'blitz.seconds': 'seconds',
  'blitz.points': 'pts',
  'blitz.words': 'words',
  'blitz.over': '⚡ Blitz over!',
  'blitz.solved': '{n} words solved · {len} letters',
  'blitz.lastWord': 'Last word',
  'blitz.playAgain': 'Play again',
  'blitz.firstLetterStarts': 'Timer starts with your first letter',

  'toast.word': 'Word: {w}',
  'toast.points': '+{n} pts',
  'toast.hintSoon': 'Hints coming soon! 💡 Watch an ad to reveal a letter.',
  'toast.timeLimit': 'The 1-hour round limit ended — the word was revealed.',
  'toast.extremeExcluded': '"{L}" is already excluded',
  'share.label': 'Share result',
  'share.button': 'Share',
  'share.copiedShort': 'Copied ✓',
  'share.copied': 'Result copied',
  'share.failed': 'Sharing failed',
  'share.imgSaved': 'Image saved',
  'share.imgFailed': "Couldn't create image",
  'share.image': 'Share as image',
  'replay.title': 'Result replay',
  'replay.caption': 'The colour story of {n} guesses',
  'replay.playAgain': 'Replay',
  'replay.shareVideo': 'Share as video',
  'replay.rendering': 'Rendering video…',
  'replay.note': 'The animation hides all answer letters, so it is safe to share.',
  'replay.saved': 'Replay downloaded to your device',
  'replay.failed': 'This browser could not create the replay video',
  'replay.fallbackImage': 'Video is unavailable — preparing a result image instead',

  'stats.title': 'Statistics',
  'stats.result': 'Result',
  'stats.played': 'Played',
  'stats.winPct': 'Win %',
  'stats.streak': 'Streak',
  'stats.maxStreak': 'Best',
  'stats.distribution': 'Guess distribution',
  'stats.goals': 'Personal goals',
  'stats.streakGoal': 'Next streak target',
  'stats.gamesGoal': 'Games milestone',
  'stats.fastest': 'Fastest',
  'stats.slowest': 'Slowest',
  'stats.avgTries': 'Avg tries',
  'stats.avgTime': 'Avg time',
  'stats.bestScore': 'Best score',
  'stats.nextDaily': 'Next daily',
  'stats.answer': 'Word',
  'stats.newRecord': 'NEW RECORD',
  'stats.attemptTime': 'in {n} tries · {t}',
  'stats.lostDaily': "You didn't get it — a new chance tomorrow!",
  'stats.lostOther': "You didn't get it — try again!",
  'stats.pointsGuess': 'Guess',
  'stats.pointsTime': 'Time',
  'stats.pointsLength': 'Length',
  'stats.next': 'Next',
  'stats.nextWord': 'Next word',

  'win.headlines': 'Spectacular!|Excellent!|Well done!|Very nice!|Good!|Just in time!',

  'settings.title': 'Settings',
  'settings.appearance': 'Appearance',
  'settings.appearanceDesc': 'Classic dark or light look',
  'settings.theme.dark': 'Dark',
  'settings.theme.light': 'Light',
  'settings.language': 'Language / Dil',
  'settings.languageDesc': 'Interface language',
  'settings.hard': 'Hard mode',
  'settings.hardLocked': 'Can be changed after the game ends',
  'settings.hardDesc': 'Revealed hints must be used in later guesses',
  'settings.extreme': 'Hard+ mode',
  'settings.extremeDesc': "Excluded (grey) letters can't be typed at all",
  'settings.contrast': 'High contrast',
  'settings.contrastDesc': 'Colour-blind friendly colours',
  'settings.autoStats': 'Show result automatically',
  'settings.autoStatsDesc':
    "Open statistics when the game ends. Turn it off to play back-to-back (you can still open stats from the button).",
  'settings.credit': 'Sözlə · An Azerbaijani word game',
  'settings.privacy': 'Privacy Policy',
  'settings.terms': 'Terms of Use',
  'settings.install': 'Install Sözlə',
  'settings.installDesc': 'Install it as an app and keep playing when you are offline',
  'settings.installedDesc': 'Sözlə is installed as an app on this device',
  'settings.installed': 'Installed',
  'settings.installButton': 'Install',
  'settings.installMenu': 'Add from browser menu',
  'install.guideTitle': 'Add it to your phone',
  'install.guideDesc': 'Add it once, then open it like an app.',
  'install.android1': 'Open Chrome’s ⋮ menu.',
  'install.android2': 'Choose “Install app” or “Add to Home screen”.',
  'install.android3': 'Confirm by tapping “Install”.',
  'install.ios1': 'Open the site in Safari.',
  'install.ios2': 'Tap Share (□↑).',
  'install.ios3': 'Choose “Add to Home Screen” → “Add”.',
  'install.offline': 'After the first visit, the core game works without internet.',

  'help.title': 'How to play?',
  'help.p1a': 'Guess the hidden word in',
  'help.p1b': '6 tries',
  'help.p1c': '. Every guess must be a real word from the list.',
  'help.p2': 'After each guess the tile colours show how close you are.',
  'help.ruleCorrect': 'is in the word and in the right spot.',
  'help.rulePresent': 'is in the word but in a different spot.',
  'help.ruleAbsent': 'is not in the word at all.',
  'help.note':
    'Pick the word length above. There is a fresh Daily puzzle each day, or play as much as you like in Unlimited mode.',
  'help.gotIt': 'Got it — let’s play',
  'help.eyebrow': 'Quick start',
  'help.heroTitle': 'Find the hidden word in 6 tries',
  'help.heroText': 'Enter a valid Azerbaijani word, press Enter, and use the colours to move closer to the answer.',
  'help.quickFacts': 'Quick game facts',
  'help.tries': 'tries',
  'help.hiddenWord': 'hidden word',
  'help.fun': 'fun',
  'help.readColours': 'Read the colours',
  'help.correctTitle': 'Right position',
  'help.presentTitle': 'In the word',
  'help.absentTitle': 'Not in the word',
  'help.chooseMode': 'Choose your pace',
  'help.chooseModeDesc': 'Each mode has a different goal.',
  'help.dailyDesc': 'One shared word every day',
  'help.unlimitedDesc': 'Fresh words without limits',
  'help.blitzDesc': 'Race the clock for points',
  'help.hardTitle': 'Hard and Hard+ modes',
  'help.hardDesc': 'Hard mode enforces every revealed clue. Hard+ also prevents eliminated grey letters from being typed again.',
  'help.shortcuts': 'Keyboard shortcuts',
  'help.submit': 'Submit',
  'help.delete': 'Delete',
  'help.newRound': 'New game',
  'help.exampleLabel': 'Example guess',
  'help.exampleGameplay': 'How do the colours guide you?',
  'help.exampleHint': 'Look at the highlighted tile in each row',
  'help.exampleCaption': 'Green S is correct; yellow Ö and Ə are in the word but in different positions.',
  'help.ruleCorrectShort': 'The letter and position are correct.',
  'help.rulePresentShort': 'The letter is present in another position.',
  'help.ruleAbsentShort': 'The letter is not in the word.',
  'help.stepsLabel': 'The three steps',
  'help.stepType': 'Type a word',
  'help.stepCheck': 'Submit it',
  'help.stepLearn': 'Learn from colour',
  'help.hardDescShort': 'Every revealed clue must be reused in later guesses.',

  'lb.title': '🏆 Leaderboard',
  'lb.bestTime': 'Best time',
  'lb.mostWords': 'Most words',
  'lb.bestScore': 'Best score',
  'lb.avgTime': 'Avg time',
  'lb.avgTries': 'Avg tries',
  'lb.avgWords': 'Avg words',
  'lb.loading': 'Loading…',
  'lb.global': '🌍 Global · {n} games · anonymous',
  'lb.local': '📱 This device only · {n} games (connect Supabase for a global board)',

  'cal.title': '📅 Calendar',
  'cal.won': 'Won',
  'cal.lost': 'Lost',
  'cal.notPlayed': 'Not played',
  'cal.streak': '{n}/{total} days',
}

const TABLES: Record<Lang, Dict> = { az, en }

export type TFunc = (key: string, vars?: Record<string, string | number>) => string

function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const table = TABLES[lang] ?? az
  let s = table[key] ?? az[key] ?? key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v))
  }
  return s
}

const LangCtx = createContext<Lang>('az')

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangCtx.Provider value={lang}>{children}</LangCtx.Provider>
}

export function useLang(): Lang {
  return useContext(LangCtx)
}

export function useT(): TFunc {
  const lang = useContext(LangCtx)
  return useMemo(() => (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang])
}

/** Non-hook accessor (for modules outside the React tree). */
export function tFor(lang: Lang): TFunc {
  return (key, vars) => translate(lang, key, vars)
}

export function winHeadlines(lang: Lang): string[] {
  return translate(lang, 'win.headlines').split('|')
}

export function monthNames(lang: Lang): string[] {
  return lang === 'en'
    ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    : ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr']
}

export function weekdayNames(lang: Lang): string[] {
  // Monday-first, matching the calendar grid.
  return lang === 'en'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['B.e', 'Ç.a', 'Ç', 'C.a', 'C', 'Ş', 'B']
}
