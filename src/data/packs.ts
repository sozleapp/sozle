// -----------------------------------------------------------------------------
// Themed word packs ("Mövzular") for Blitz mode: curated common words by topic.
// Only words that exist in the dictionary are ever used (filtered at pick time
// via isValidWord against the ~100k-word guess pool), so every pack answer is
// guessable. Daily/Unlimited ignore packs — everyone's daily word stays
// identical, and Unlimited draws from the full pool.
// -----------------------------------------------------------------------------

export interface WordPack {
  id: string
  name: string
  emoji: string
  words: string[]
}

export const PACKS: WordPack[] = [
  {
    id: 'heyvanlar',
    name: 'Heyvanlar',
    emoji: '🦊',
    words: [
      'ayı', 'at', 'it', 'qaz', 'şir', 'fil', 'ilan', 'inək', 'keçi', 'quzu',
      'cücə', 'buğa', 'dana', 'balıq', 'pişik', 'toyuq', 'qoyun', 'maral',
      'sərçə', 'köpək', 'qaban', 'siçan', 'ördək', 'tülkü', 'dovşan', 'ceyran',
      'qartal', 'ilbiz', 'qırğı', 'tovuz', 'dəvə', 'canavar', 'kirpi', 'qarışqa',
      'kəpənək', 'arı', 'milçək', 'bayquş', 'qağayı', 'leylək', 'bülbül',
      'hörümçək', 'qurbağa', 'tısbağa', 'balina', 'delfin', 'öküz', 'göyərçin',
      'timsah', 'aslan', 'pələng', 'dələ', 'yarasa', 'əqrəb', 'kəklik', 'şahin',
      'qumru', 'eşşək', 'qatır', 'camış', 'zürafə', 'ilxı', 'sürü', 'quzğun',
    ],
  },
  {
    id: 'yemekler',
    name: 'Yeməklər',
    emoji: '🍲',
    words: [
      'bal', 'duz', 'qoz', 'su', 'çay', 'süd', 'yağ', 'un', 'çörək', 'plov',
      'dolma', 'şorba', 'qatıq', 'ayran', 'pendir', 'meyvə', 'alma', 'armud',
      'üzüm', 'badam', 'heyva', 'əncir', 'gilas', 'yemiş', 'qarpız', 'xiyar',
      'kələm', 'soğan', 'noxud', 'lobya', 'buğda', 'şəkər', 'qəhvə', 'bibər',
      'turşu', 'kabab', 'xörək', 'düyü', 'şaftalı', 'ərik', 'kartof', 'pomidor',
      'göbələk', 'fındıq', 'halva', 'paxlava', 'mürəbbə', 'kompot', 'şərbət',
      'limon', 'nar', 'albalı', 'zoğal', 'tut', 'moruq', 'banan', 'turp',
      'sarımsaq', 'kişmiş', 'xurma', 'zeytun', 'makaron', 'qutab', 'piti',
    ],
  },
  {
    id: 'beden',
    name: 'Bədən',
    emoji: '💪',
    words: [
      'baş', 'göz', 'qol', 'diş', 'saç', 'dil', 'əl', 'ayaq', 'ürək', 'dəri',
      'qulaq', 'burun', 'boyun', 'ciyər', 'beyin', 'sümük', 'çiyin', 'barmaq',
      'dırnaq', 'dodaq', 'qaş', 'alın', 'ağız', 'sinə', 'bel', 'diz', 'topuq',
      'çənə', 'kirpik', 'dirsək', 'yanaq', 'damar', 'əzələ', 'böyrək', 'mədə',
      'boğaz', 'ovuc', 'daban', 'baldır', 'qabırğa', 'onurğa', 'kəllə', 'saqqal',
      'bığ', 'gicgah', 'ağciyər',
    ],
  },
  {
    id: 'tebiet',
    name: 'Təbiət',
    emoji: '🌿',
    words: [
      'dağ', 'çay', 'göl', 'qar', 'daş', 'od', 'buz', 'yer', 'meşə', 'ağac',
      'dəniz', 'külək', 'yağış', 'bulud', 'ulduz', 'günəş', 'torpaq', 'çiçək',
      'yarpaq', 'budaq', 'çəmən', 'səma', 'duman', 'şimşək', 'palıd', 'söyüd',
      'qovaq', 'toxum', 'qabıq', 'otlaq', 'bağça', 'sel', 'şeh', 'dərə', 'təpə',
      'sahil', 'qaya', 'dolu', 'vadi', 'yamac', 'zirvə', 'şəlalə', 'bulaq',
      'okean', 'ada', 'qum', 'mağara', 'səhra', 'çöl', 'kök', 'gövdə', 'şaxta',
      'boran', 'ay', 'axar',
    ],
  },
]

export function getPack(id: string | null): WordPack | null {
  return PACKS.find((p) => p.id === id) ?? null
}
