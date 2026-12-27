// -----------------------------------------------------------------------------
// Curated common Azerbaijani words, grouped by letter count.
//
// BUILD INPUT ONLY — this file is read by tools/generate-dictionary.mjs, which
// folds every word here into src/data/dict-data.ts as guaranteed answer-eligible
// (the payload there is encoded, so these words don't appear in page source).
// The app itself does NOT import this file anymore.
//
// After editing, run:  node tools/generate-dictionary.mjs
//
// All lowercase, canonical alphabet; every entry has exactly its bucket's
// letter count.
// -----------------------------------------------------------------------------

export const RAW_WORDS: Record<number, string[]> = {
  4: [
    'alma', 'alov', 'alın', 'altı', 'arıq', 'aşıq', 'açıq', 'ağac', 'ağıl',
    'ağır', 'ağız', 'adam', 'asan', 'atəş', 'atlı', 'azad', 'azar', 'ayaq',
    'ayrı', 'axar', 'alça', 'avar', 'abır', 'adaş', 'aran', 'ahıl', 'açar',
    'arpa', 'ailə', 'arzu', 'baca', 'bala', 'barı', 'bəla', 'bənd', 'bərk',
    'bəzi', 'bəxt', 'biri', 'bina', 'boru', 'boya', 'buğa', 'bura', 'buta',
    'bibi', 'cəza', 'cida', 'cins', 'cücə', 'cəbr', 'cəld', 'çala', 'çalı',
    'çarə', 'çəki', 'çənə', 'çini', 'çirk', 'çuxa', 'daha', 'dana', 'dava',
    'dəli', 'dərd', 'dərə', 'dəri', 'dərs', 'dişi', 'dolu', 'dost', 'duru',
    'dörd', 'dama', 'düyü', 'dinc', 'dayı', 'elçi', 'eyni', 'evli', 'enli',
    'əbəs', 'ədəd', 'əkin', 'ələk', 'əlac', 'əmək', 'əmin', 'ərik', 'əsas',
    'əsər', 'əsir', 'əşya', 'ətək', 'əvəz', 'əyri', 'əzab', 'əzəl', 'əziz',
    'faiz', 'fani', 'fərd', 'fərq', 'feil', 'gecə', 'gəmi', 'gənc', 'güya',
    'gədə', 'geri', 'hara', 'hərə', 'həna', 'hədə', 'hava', 'hiss', 'xala',
    'xana', 'xəta', 'xına', 'xalq', 'ilan', 'ilıq', 'imza', 'inam', 'inci',
    'incə', 'inək', 'isti', 'işıq', 'işçi', 'iynə', 'izah', 'kənd', 'kərə',
    'kişi', 'kimi', 'kilo', 'keçi', 'künc', 'kürə', 'kürü', 'qala', 'qara',
    'qarı', 'qaya', 'qapı', 'qəbz', 'qəza', 'qəlb', 'qənd', 'qərb', 'qəsd',
    'qəsr', 'qoca', 'quru', 'quzu', 'lalə', 'ləng', 'ləpə', 'lülə', 'maya',
    'mama', 'mavi', 'maaş', 'mətn', 'məna', 'mərd', 'mina', 'meşə', 'nənə',
    'nəfs', 'niyə', 'ocaq', 'oğul', 'oğru', 'olan', 'orta', 'oyun', 'oyaq',
    'otaq', 'ovçu', 'öküz', 'ömür', 'ötən', 'özək', 'para', 'peşə', 'pəri',
    'pusu', 'rəis', 'rəqs', 'rəng', 'rəsm', 'saat', 'sadə', 'sahə', 'sarı',
    'səbr', 'səhv', 'səma', 'sərt', 'soba', 'sona', 'sual', 'süni', 'sürü',
    'şair', 'şəfa', 'şkaf', 'şeir', 'tale', 'təpə', 'tərs', 'tərz', 'təzə',
    'tikə', 'tələ', 'toxa', 'turş', 'tunc', 'tava', 'alət', 'udum', 'ucuz',
    'uğur', 'umac', 'usta', 'uzaq', 'uzun', 'uşaq', 'ürək', 'üzüm', 'ümid',
    'üzük', 'vaxt', 'vəfa', 'vida', 'yaxa', 'yara', 'yarı', 'yeni', 'yekə',
    'yəni', 'yuxu', 'yuva', 'ağrı', 'ölçü', 'şərq', 'kino', 'plan', 'zəif',
    'zəng', 'zərb', 'zərf', 'zülm',
  ],
  5: [
    'kitab', 'qələm', 'armud', 'salam', 'dünya', 'zaman', 'insan', 'divar',
    'çörək', 'səhər', 'axşam', 'qonaq', 'bahar', 'payız', 'çiçək', 'dəniz',
    'ulduz', 'bulud', 'külək', 'yağış', 'kölgə', 'otlaq', 'bağça', 'meyvə',
    'soğan', 'xiyar', 'kələm', 'yemiş', 'gilas', 'heyva', 'əncir', 'badam',
    'turşu', 'qəhvə', 'şəkər', 'bibər', 'noxud', 'lobya', 'buğda', 'qatıq',
    'ayran', 'balıq', 'toyuq', 'ördək', 'qoyun', 'pişik', 'köpək', 'tülkü',
    'siçan', 'ilbiz', 'sərçə', 'qırğı', 'tovuz', 'kağız', 'silgi', 'fırça',
    'boyaq', 'şəkil', 'cümlə', 'nöqtə', 'cavab', 'bilik', 'tarix', 'kimya',
    'idman', 'şəhər', 'körpü', 'divan', 'pərdə', 'xalça', 'güzgü', 'qazan',
    'qaşıq', 'bıçaq', 'vedrə', 'sevgi', 'qohum', 'körpə', 'oğlan', 'cavan',
    'həkim', 'xəstə', 'ciyər', 'qulaq', 'burun', 'boyun', 'çiyin', 'beyin',
    'sümük', 'yaşıl', 'fəhlə', 'çoban', 'dərzi', 'tacir', 'pilot', 'əsgər',
    'zabit', 'polis', 'hakim', 'vəkil', 'katib', 'müdir', 'aşpaz', 'xörək',
    'maral', 'qaban', 'həftə', 'bazar', 'şənbə', 'aprel', 'manat', 'qəpik',
    'radio', 'qəzet', 'lampa', 'maşın', 'qatar', 'metro', 'liman', 'çeşmə',
    'budaq', 'toxum', 'qabıq', 'palıd', 'söyüd', 'qovaq', 'səbir', 'şübhə',
    'güman', 'əhval', 'xəyal', 'kədər', 'qorxu', 'duyğu', 'fikir', 'gəlin',
    'başqa', 'bütün', 'gözəl', 'böyük', 'kiçik', 'doğru', 'yalan', 'sonra',
    'sakit', 'canlı', 'qonşu', 'sahib', 'təmiz', 'sərin', 'soyuq', 'aşağı',
    'irəli', 'kənar', 'sahil', 'cənub', 'şimal', 'nağıl', 'roman', 'oxucu',
    'səhnə', 'mahnı', 'tütək', 'kaman', 'təbil', 'gülüş', 'dükan', 'sıfır',
    'yeddi', 'çəkmə', 'əlcək', 'kəmər', 'düymə', 'corab', 'papaq', 'sonuc',
    'qüvvə', 'zəhər', 'nəfəs', 'niyyə',
  ],
  6: [
    'məktəb', 'şagird', 'dəftər', 'çəngəl', 'boşqab', 'stəkan', 'fincan',
    'çaydan', 'meydan', 'mənzil', 'mətbəx', 'yorğan', 'yastıq', 'qardaş',
    'düşmən', 'dərman', 'barmaq', 'kirpik', 'dirsək', 'sürücü', 'əkinçi',
    'qapıçı', 'oyunçu', 'qələbə', 'şahmat', 'piyada', 'futbol', 'kartof',
    'pendir', 'qaymaq', 'qarpız', 'fındıq', 'istiot', 'milçək', 'dovşan',
    'timsah', 'balina', 'delfin', 'qartal', 'bayquş', 'leylək', 'qağayı',
    'bülbül', 'ceyran', 'palçıq', 'torpaq', 'qranit', 'mərmər', 'gündüz',
    'dəqiqə', 'saniyə', 'təqvim', 'mövsüm', 'paltar', 'köynək', 'şalvar',
    'başmaq', 'yaylıq', 'səkkiz', 'doqquz', 'iyirmi', 'altmış', 'yetmiş',
    'səksən', 'doxsan', 'milyon', 'sevinc', 'xatirə', 'nərgiz', 'qiymət',
    'pulsuz', 'bahalı', 'mağaza', 'jurnal', 'enerji', 'turist', 'vağzal',
    'təbiət', 'yarpaq', 'küknar', 'hekayə', 'aktyor', 'yazıçı', 'keçmiş',
    'düzgün', 'məsələ', 'nəticə', 'sonluq', 'tələbə', 'yanvar', 'fevral',
    'noyabr', 'dekabr', 'sağlam', 'yuxarı', 'avqust', 'sağlıq', 'kompas',
    'xəritə', 'qlobus', 'məhsul', 'məktub', 'zəncir', 'qılınc', 'yaddaş',
    'nağara', 'başlıq', 'üzgüçü', 'sərhəd', 'dövlət', 'millət', 'bayraq',
    'meymun', 'qəflət',
  ],
  7: [
    'müəllim', 'komanda', 'stadion', 'pəncərə', 'süpürgə', 'çarpayı',
    'canavar', 'qurbağa', 'kəpənək', 'qarışqa', 'tısbağa', 'pomidor',
    'şaftalı', 'dərslik', 'imtahan', 'paytaxt', 'ucuzluq', 'telefon',
    'məlumat', 'proqram', 'təyyarə', 'avtobus', 'səyahət', 'mənzərə',
    'bənövşə', 'yasəmən', 'uşaqlıq', 'düşüncə', 'gələcək', 'həqiqət',
    'yalançı', 'göbələk', 'birinci', 'oktyabr', 'müəllif', 'hərəkət',
    'düşərgə', 'təhlükə', 'əməkdaş', 'idmançı', 'oyuncaq', 'gülməli',
    'kitabça', 'yağıntı', 'meşəlik', 'çiçəkli', 'dənizçi', 'quruluş',
    'yaraşıq', 'bacarıq', 'ziyarət', 'sənədli',
  ],
  8: [
    'kompüter', 'internet', 'elektrik', 'qızılgül', 'qərənfil', 'çərşənbə',
    'çəyirdək', 'göyərçin', 'hörümçək', 'mühəndis', 'nazirlik', 'bazarlıq',
    'xəstəlik', 'gözəllik', 'qonşuluq', 'sentyabr', 'soyuducu', 'yaradıcı',
    'müstəqil', 'qəhrəman', 'pəhləvan', 'sərnişin', 'vətəndaş', 'əsgərlik',
    'qonaqlıq', 'təşəkkür', 'müxtəlif', 'mükəmməl',
  ],
}
