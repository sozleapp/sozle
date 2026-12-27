# Sözlə — Azərbaycan söz oyunu 🟩

**[▶ Play Sözlə](https://sozle.vercel.app)** · free, no account needed

## The story

Azerbaijani has 32 letters, and software often gets some of them wrong. In Azerbaijani, `i` becomes `İ` and `ı` becomes `I`. JavaScript's default case conversion turns both into `I`, so two different letters become one. In a word game, that breaks the game.

Sözlə is a word game built for Azerbaijani from the start instead of translated into it. It has its own letter handling, an Azerbaijani keyboard that also understands Russian-layout typing, and a dictionary of about 105,000 accepted words. It works offline and installs on a phone.

It is the first of a small collection of Azerbaijani games for the web. The second is [Çayxana Domino](https://github.com/sozleapp/cayxana-domino), a 3D tea house where you play dominoes across the table from Rəşad. More are planned.

## About the game

A polished, fully animated **Wordle-style word game in Azerbaijani**. Guess the
hidden word in six tries; tiles flip to reveal how close each guess is. Play the
daily puzzle, unlimited random rounds, or a configurable Blitz score attack in
**3–12-letter** words by default.

Built with **React + TypeScript + Vite**, pure-CSS animations (no animation
libraries), a curated pool of common answer words, and a comprehensive
**~105,000-word** Azerbaijani dictionary (lengths 2–15) for validating guesses —
split by word length so a player downloads only the active game's small payload.
The first visit opens directly in the light **Limitsiz / 5 hərf** game.

## Xüsusiyyətlər · Features

- 🔤 **Full Azerbaijani alphabet** — all 32 letters (ç, ə, ğ, x, ı, i, ö, ş, ü …)
  with correct dotted/dotless **İ/I** and **i/ı** handling.
- 📏 **Selectable word length** — 3–12 by default; the admin can enable anything from **2 to 15** letters.
- 📅 **Gündəlik (Daily)** — a deterministic puzzle everyone gets the same day,
  with a countdown to the next word and shareable emoji results.
- ♾️ **Limitsiz (Unlimited)** — play endless random rounds; press **R** (or the button) to start the next one instantly.
- ⚡ **Blitz** — a score attack that defaults to 90 seconds, accepts any custom
  duration from 10 seconds to 15 minutes, supports themed word packs, and
  reveals the unfinished word in the final result. The session is armed from
  the setup screen, but the countdown starts only when the first letter is typed.
- 🎯 **Dəqiqlik (Precision)** — a high-pressure random round with only 3 attempts.
- ♾ **Marafon (Marathon)** — a more forgiving random round with 8 attempts.
- ⭐ **Scoring** — points for solving in fewer guesses, faster, and on longer
  words; best score, streaks and a fastest-time record are tracked per length.
- ⏱ **Animated stopwatch** — a live, no-limit timer that starts on your first
  keystroke and freezes on the solve; quicker solves earn a bigger time bonus.
- 🎨 **Modern animated UI** — classic Wordle-style fold/unfold tile reveals with
  smooth GPU transforms and a measured stagger, plus pop, shake, win-bounce,
  confetti, score count-up, spring modals and dark/light themes.
- 🧠 **Çətin rejim (Hard mode)** — revealed hints must be reused.
- 📊 **Per-length statistics** — win %, streaks and a guess-distribution chart,
  saved locally.
- ⌨️ **Physical & on-screen keyboards** — a phone-optimised Azerbaijani deck,
  English-layout positional shortcuts, and phonetic Russian/Cyrillic input
  (`ч`→Ç, `ш`→Ş, `ю`→Ü, `э`→Ə and more). Used letters retain their semantic
  green/yellow/grey evidence in every game mode and both visual themes.
- 💾 **Progress persistence** — an in-progress board survives a refresh.
- ⏳ **Fair one-hour round lifecycle** — elapsed time continues across background
  tabs; unfinished standard rounds reveal the answer and close after 60 minutes.
- 📱 **Responsive PWA** — installable on Android and iPhone, safe-area aware and
  touch-optimised. After the active game paints, every dictionary length is
  prepared in the background so all supported games remain available offline.
- 📐 **Phone-specific play surface** — a smaller centred board leaves room for a
  balanced 11/11/10 keyboard with full-width Delete and Submit controls; desktop
  keeps the standard Azerbaijani layout and larger board.
- ✨ **Custom length menu** — a glass, two-column, fully clickable selector replaces
  the browser-native dropdown on every platform.
- 🧭 **Admin decision dashboard** — grouped primary metrics, clearly labelled
  diagnostic details, games per player, funnel/retention views, metric
  explanations, manual refresh and CSV export.
- 🎬 **Replayable sharing** — copy an emoji result, render a PNG, or generate an
  animated colour-only replay video that never reveals the answer letters. PNG
  dimensions are adaptively capped for long words; video uses a phone-friendly
  540×675, 24 fps and 1.6 Mbps pipeline to reduce memory, battery and file size.

## Başlamaq · Getting started

```bash
npm install
npm run dev      # start the dev server (http://localhost:5173)
```

Build for production (outputs a static site to `dist/`, deployable to any static
host — GitHub Pages, Netlify, etc. — thanks to relative asset paths):

```bash
npm run build
npm run preview  # preview the production build
```

## Necə oynanılır · How to play

1. Choose a **mode** (Gündəlik / Limitsiz / Blitz) and a **word length** at the top.
2. Type a real Azerbaijani word of that length and press **Enter**.
3. Tile colours after each guess:
   - 🟩 **yaşıl** — right letter, right place
   - 🟨 **sarı** — right letter, wrong place
   - ⬛ **boz** — letter not in the word
4. Solve it within six guesses. Duplicate letters are scored exactly like the
   original game.

## Layihənin quruluşu · Project structure

```
src/
├── data/
│   ├── words.ts        # curated common words (BUILD INPUT for the generator)
│   └── dict/           # generated, encoded per-length chunks (2.ts … 15.ts)
├── lib/
│   ├── dictionary.ts   # async loader + getAnswers / isValidWord
│   ├── lengths.ts      # which lengths the picker offers
│   ├── az.ts            # alphabet + İ/I case helpers, key mapping
│   ├── game.ts          # guess evaluation (duplicate-safe) & validation
│   ├── daily.ts         # deterministic daily word + countdown
│   ├── keyboard.ts      # on-screen keyboard layout (all 32 letters)
│   └── storage.ts       # settings, stats & saved-game persistence
├── hooks/useGame.ts     # core game state machine & reveal timing
├── components/          # Board, Tile, Keyboard, Header, modals, Confetti…
├── App.tsx              # wiring: input, toasts, modals, sharing
└── index.css            # theming + every animation
```

### Words

- **The dictionary** (`src/data/dict/`) is generated from four
  Azerbaijani word lists (a dictionary, a corpus, a lemma list, and an extra
  guess-only wordlist), filtered to clean lowercase words (2–15 letters) using
  only the 32-letter alphabet — proper nouns, hyphens, apostrophes and foreign
  letters are dropped. **Answers** must appear in **all three** voting sources (a
  strong consensus), so solutions stay common and well-known — no obscure
  "ragebait" words. Every other word in the union is still an accepted **guess**
  (~105k total). Each length is emitted and imported independently, so normal
  gameplay loads only the selected length while the admin can still load all
  lengths on demand.
- **Curated common words** in `src/data/words.ts` are folded in by the generator
  as guaranteed answer-eligible words, so everyday words always stay in rotation.
  That file is a **build input only** — it is not shipped to the browser.
- The generated payload uses a keyed polyalphabetic substitution, so the word
  list (and with it the answers) isn't readable or Ctrl+F-searchable in the page
  source. (A fully
  client-side game can never make cheating impossible — this keeps it
  non-trivial.)
- **The daily word** is picked deterministically from the built-in pool, keyed
  by the Azerbaijan-time (UTC+4) day — every player gets the same word, and the
  pick can't drift with network timing or admin edits (a rejected word is
  deterministically skipped for everyone alike).
- To regenerate the dictionary (after editing `words.ts` or the sources), run
  `node tools/generate-dictionary.mjs`. The four raw source lists are **not
  included in this repository**, because their origin and licences are still being
  documented. The game builds and runs without them; only regeneration needs them.

The on-screen keyboard follows the standard Azerbaijani QWERTY layout, and
physical keys are mapped by position (`KeyboardEvent.code`), so an English
keyboard's `]`→Ğ, `[`→Ö, `'`→Ə, `;`→I, `,`→Ç, `.`→Ş, `W`→Ü — matching what an
Azerbaijani keyboard would type. When a Russian layout is active, Cyrillic
characters are translated phonetically into Azerbaijani Latin letters before
the physical-position fallback is used.

### Install on a phone and play offline

- **Android / Chrome:** open the ⋮ menu → **Install app** (or **Add to Home
  screen**) → confirm **Install**.
- **iPhone / Safari:** tap **Share** (□↑) → **Add to Home Screen** → **Add**.

Open Sözlə once while online. The active game becomes interactive first, then
all word-length chunks, the app shell and legal assets are cached quietly. The
game can then reload and switch word lengths with no server connection.

## Admin panel — curating the answer pool (`/admin`)

Visit **`/admin`** to review the built-in answer candidates and **approve**,
**reject** or **block** words:

- Click **Bütün lüğəti göstər** to browse the complete guess database for the
  selected length—there is no 500-row cap. Results are paginated 50 at a time.
- Select individual rows or a full page for bulk approve/reject/block/clear,
  sort alphabetically or by status, jump directly to any page, and undo the
  most recent moderation action.

- **approve** — force a word into the solution pool (works on any accepted guess,
  or add a brand-new word, auto-bucketed by length).
- **reject** — remove from the solution pool; the word is still an accepted guess.
- **block** 🚫 — remove from the pool **and** from accepted guesses, so players
  can't even type it in. Use this for slurs/profanity. A **bulk-block** box takes
  a whole pasted list at once, and the filter bar has a dedicated **Bloklu** tab.

The game reads these decisions on load, so curation applies to everyone.

**Offline editing (CSV):** the words tab and the requests tab each have
**⬇ download / ⬆ upload** buttons. Download the full list, edit it in
Excel/Google Sheets (change the `status` column: `pool` · `approved` · `rejected`
· `blocked`, or add rows), and upload — it applies only the rows that changed.

The **İstəklər (Requests)** tab lists words players tried that *aren't* in the
guess list, ranked by attempts — **approve** them into the list or **dismiss**
them (or fill the CSV `əməl` column with `əlavə`/`sil` and upload the batch).

The **Uzunluqlar (Lengths)** tab toggles which word lengths (2–15) players can
play. Lengths 3–12 are on by default; enable 2, 13, 14 or 15 and they appear in
everyone’s length picker (each shows how many answer words it has).

The **Gündəlik plan** tab always previews today plus the next 13 daily words for
the selected length. No manual plan is required: deterministic words are marked
**Avtomatik**. Click **Dəyiş** to override any current or future day, or
**Sıfırla** to restore the automatic choice. Conflicts, duplicates, blocked
words and invalid lengths are detected before saving.

CSV uploads open a preview before applying changes. Duplicate rows, malformed
words and unknown statuses are surfaced with line numbers; imports containing
errors are blocked. The **Analitika** tab includes retention, product funnel,
mode popularity, word difficulty and failed-word dashboards plus an in-product
guide explaining every formula and the decision it supports.
The analytics command centre also provides quick links to pending requests, the
daily schedule and the full dictionary, plus CSV analytics export and a complete
JSON operations backup covering overrides, lengths, schedules and requests.

Decisions are stored in **Supabase** (a free hosted Postgres database). Until
you configure it, `/admin` runs in **local mode** — decisions save to your
browser only — so you can try it immediately.

### One-time Supabase setup

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste and run [`supabase/schema.sql`](supabase/schema.sql).
   Then set your admin password **once** (it's kept in a private table, never in
   this repo or the client bundle):
   ```sql
   insert into public.admin_secret (id, secret) values (1, 'YOUR-STRONG-SECRET')
   on conflict (id) do update set secret = excluded.secret;
   ```
   Use a long, random value. Running the schema also creates the anonymous
   **leaderboard** tables (best/average time, score and attempts per length).
3. In **Project Settings → API**, copy the **Project URL** and the **anon**
   public key.
4. Set two environment variables — locally in a `.env` file (see
   [`.env.example`](.env.example)) and on **Vercel → Project Settings →
   Environment Variables**:

   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
5. Redeploy. `/admin` now asks for the secret and writes shared decisions live.

> Security note: the panel is protected by the DB-checked password you chose.
> It's designed for a trusted curator — good enough for managing a word list. For
> stronger protection you can later add Supabase Auth / tighter RLS.

## Performance and future priorities

### MUST — production health

1. **Add browser regression tests in CI.** Cover Daily persistence, all five modes,
   hard rules, keyboard mappings, sharing fallbacks, admin import and scheduling.
2. **Verify the live Supabase schema and add error monitoring.** Test leaderboard,
   analytics, admin authentication and daily overrides against production data.
3. **Set performance budgets.** Fail CI when initial JS/CSS, dictionary chunks,
   LCP, CLS or interaction latency regress beyond agreed thresholds.
4. **Version service-worker data migrations.** Show a safe update prompt and prevent
   old cached clients from mixing incompatible game or dictionary formats.

### SHOULD — retention and product quality

- Ship a fair hint economy, streak freeze, achievements and an educational
  word definition after each completed round.
- Add Survival and Daily Ladder modes, shareable private challenges and friends rooms.
- Move image/video rendering to `OffscreenCanvas` in a worker where supported;
  retain the current efficient main-thread fallback for Safari.
- Add an accessibility audit for screen readers, focus order, contrast, motion,
  200% zoom and switch-control usage.
- Use real difficulty data to classify word pools and automatically flag unfair words.

### COULD — growth and polish

- Scheduled PWA reminders, weekly recap cards, optional sound design and richer
  localized result cards.
- Server-rendered Open Graph cards, room tournaments and multi-admin audit logs.
- Additional curated packs for cities, sport, professions, colours, music and history.

## Licence

The code is released under the [MIT licence](LICENSE). The licence does **not**
cover the generated word data in `src/data/dict/`, because the origin and
licences of its source lists are still being documented. Please don't reuse that
data on the assumption that it is MIT.

---

Made with 💚 for Azerbaijani word-game lovers.
