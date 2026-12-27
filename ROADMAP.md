# Sözlə — Project Report & Roadmap

> **Sözlə** is a free daily word-guessing puzzle in Azerbaijani (a Wordle-style
> game). Vite + React 18 + TypeScript SPA, deployed on Vercel with an optional
> Supabase backend. Live at <https://sozle.vercel.app>.
>
> This is a **living document**. Every item has a checkbox — tick it (`[x]`) when
> it ships. Add new ideas under _Backlog_ freely.
>
> _Last updated: 19 July 2026._

---

## Changelog — latest session

- [x] Default first-run experience is now **Light / Limitsiz / 5 hərf**, with a
      one-time settings migration for existing local profiles.
- [x] Matched the supplied Wordle reference with a clean 520ms fold/unfold flip,
      250ms sequential stagger and GPU-only transforms—no depth jump, shine or
      overshoot.
- [x] Reworked the **YOXLA** key as a compact uppercase action without a decorative icon,
      using the calmer gradient and the same visual scale as the letter keys.
- [x] Fixed the İstəklər table header/row grid so **Söz / Cəhd / Əməllər** align
      correctly on desktop and collapse cleanly on phones.
- [x] Reorganized admin analytics into explained content-health, six primary KPI
      and secondary diagnostic groups instead of one undifferentiated metric wall.
- [x] Restored complete offline parity after dictionary splitting: all length
      chunks prefetch after first paint, and a production test passed after the
      server was stopped and the game switched offline from 5 to 12 letters.
- [x] Split the ~105k-word dictionary into 14 independently lazy-loaded chunks;
      the default five-letter game now downloads about 20 kB gzip instead of the
      former ~430 kB all-length payload.
- [x] Lazy-loaded help, statistics, settings, leaderboard, calendar, replay and
      confetti UI so they no longer increase the initial game bundle.
- [x] Fixed semantic keyboard evidence in the light theme; correct, present and
      absent letters now remain visibly green/yellow/grey in every mode.
- [x] Timer now resynchronizes on browser visibility/focus and standard rounds
      automatically end with an answer reveal after one hour.
- [x] Hard and Hard+ are explicitly default-off, including a one-time migration
      for development profiles that inherited enabled toggles.
- [x] Stats length controls are centred in a responsive grid and personal streak/
      games milestones add lightweight engagement goals.
- [x] Admin analytics gained a quick-action command row and complete JSON operations backup.
- [x] Removed vendor/tool attribution from project-facing handoff metadata and moved
      ongoing work to the owner-branded `fuad/sozle-platform-upgrade` branch.
- [x] Rebuilt tile reveals as smooth two-sided 520ms flips with a hidden midpoint
      and classic sequential cadence.
- [x] Improved menu, modal and share-control motion while preserving the global
      reduced-motion accessibility fallback.
- [x] Replaced image/video emoji with centred SVG controls throughout result and
      replay surfaces.
- [x] Optimized result media: adaptive PNG pixel caps plus 540×675, 24fps,
      1.6Mbps replay video with frame throttling and safe recorder cleanup.
- [x] Replaced the native word-length dropdown with a centred glass popover whose
      full button and chevron are clickable.
- [x] Added functional **Dəqiqlik** (3 attempts) and **Marafon** (8 attempts)
      variants with responsive boards, result sharing and analytics labels.
- [x] Unified dark-mode border tokens and removed the hard rectangular edge from
      the Blitz setup surface.
- [x] Expanded admin analytics with six decision metrics, manual refresh and CSV export.
- [x] Phone gameplay now uses a smaller board and a wider 11/11/10 keyboard plus
      dedicated full-width Delete/Submit actions; desktop proportions stay unchanged.
- [x] Restored the clearer **SALAM / QƏLƏM / KİTAB** colour tutorial in a modern,
      scan-friendly card.
- [x] Calendar cells show the full month name above day 20 and day 1.
- [x] Replaced admin navigation emoji with consistent modern line SVG icons.
- [x] **Mobile experience:** rebalanced phone keyboard proportions, expanded the
      usable deck width, improved safe-area spacing and made selector pills fully clickable.
- [x] **Russian/Cyrillic input:** phonetic Cyrillic-to-Azerbaijani mapping layered
      ahead of the existing English-layout physical-key shortcuts.
- [x] Replaced the tall tutorial with a compact example guess, colour legend and
      three-step flow; corrected “Necə oynanılır?” punctuation and UI copy.
- [x] Added visible Android/Chrome and iPhone/Safari installation steps; the PWA
      remains playable offline after the first visit.
- [x] **Daily #8:** launch epoch anchored to 13 July 2026; 19 July is puzzle #8.
- [x] **Blitz timing:** setup arms the round, but the countdown starts only when
      the player types the first letter.
- [x] **Sharing resilience:** native share → clipboard/download fallback; animated
      replay video → result-image fallback when video recording is unavailable.
- [x] **Admin daily calendar:** today + next 13 automatic answers are always visible;
      any day can be overridden or reset without requiring a manual schedule.
- [x] **Explainable analytics:** formula/interpretation guide added; desktop and
      mobile admin alignment received a command-centre polish.
- [x] Legal pages upgraded with Azerbaijani-first ordering, corrected language and
      scan-friendly glass cards.
- [x] **P0:** restored the tile/keyboard colour variables accidentally deleted with
      the paper CSS (board, distribution bars and help tiles are coloured again).
- [x] Removed the paper "Kağız/Gecə" themes; the classic Dark/Light structural
      improvements (stats layout, admin table) were kept.
- [x] **Bilingual AZ/EN** interface (Settings toggle) + bilingual meta/legal for AdSense.
- [x] **ads.txt** now carries the AdSense publisher line; **Monetag** meta removed.
- [x] **Blitz** reworked: plays like the other modes, defaults to **90 seconds**
      (user-selectable from 10–900 seconds), starts explicitly, and ends with a
      polished result dialog that reveals an unfinished word.
- [x] All modes: the timer starts only after the first guess key; a resumed game
      stays **paused** until you type again.
- [x] **Calendar:** last 30 days, full month names, fits with no scrolling.
- [x] **Stats:** added **slowest (max) time**; avg time/tries verified; modal no longer
      jumps when switching length (top-anchored).
- [x] **Admin:** requests tab restyled; whole-database overview on the dashboard;
      reveal-blocked-words toggle; **Enter** submits the block-list input.
- [x] **Admin analytics:** average session now excludes idle gaps >5 min (active time
      only); hardest/easiest words use a difficulty score (client + `analytics_summary`).

---

## 0. How to read this

- `[x]` = done and in production (or on the deploy branch, pending redeploy).
- `[ ]` = planned / idea / not started.
- 🐞 = known bug. ⭐ = high-impact idea. 🔒 = security. ⚡ = performance.

**After any schema change** re-run `supabase/schema.sql` in Supabase, then
redeploy on Vercel. Purely front-end changes only need a redeploy.

---

## 1. What's been built (from the start)

### Core game
- [x] Wordle mechanic in Azerbaijani (full 32-letter alphabet, `ə İ ı ö ü ç ş ğ`).
- [x] Three modes: **Gündəlik** (daily), **Limitsiz** (unlimited), **⚡Blitz**
      (90s default, configurable score attack).
- [x] Selectable word length; admin controls which lengths are enabled.
- [x] Daily puzzle is identical for everyone, resets at **12:00 (noon) Azerbaijan time**.
- [x] Hard mode (revealed hints must be reused) + **Çətin+** (eliminated letters can't be typed).
- [x] Give-up (Təslim ol) reveals the word and records a loss.
- [x] On-screen + physical keyboard; anti-misclick sizing; Enter/Backspace placement.
- [x] English physical-layout shortcuts and Russian/Cyrillic phonetic input mapping.
- [x] Score system (guess speed + time + length bonus), animated count-up.
- [x] Restart with `R` (unlimited); `Space` reserved; auto-stats toggle for back-to-back play.

### Modes & content
- [x] **Blitz**: the **Başla** button arms the round and the first letter starts the
      drift-free deadline timer; tenths in the final 10s; reveals the last word at time-up;
      submits the session to the leaderboard.
- [x] **Themed packs (Mövzu)** — Heyvanlar / Yeməklər / Bədən / Təbiət — **Blitz-only**,
      each ~45–65 curated words, filtered against the guess pool so every answer is valid.
- [x] Dictionary: ~2,350 answer words + ~105k accepted guesses, encoded so the word
      list never appears in page source.

### Retention & social
- [x] Daily streak flame chip in the header (from 2 wins).
- [x] Streak **calendar** (month grid with real dates, won/lost/not-played legend).
- [x] Share result as **text**, a **rendered PNG image**, or an animated replay
      video, with clipboard/download/image fallbacks.
- [x] Anonymous **leaderboard** per (length, mode): best time, best score, avg time, avg tries.

### Internationalisation
- [x] Full **bilingual UI (Azerbaijani + English)** with a Settings toggle; drives `<html lang>`.
- [x] Bilingual meta/OG/JSON-LD, `<noscript>` intro, and Azerbaijani-first
      **Privacy + Terms** pages with direct English navigation.

### Admin panel (`/admin`, password-gated)
- [x] Full word database on demand as a paginated table (not capped at 500),
      with selection, bulk moderation, status/alphabetical sorting and one-step undo.
- [x] Per-status filters (Hamısı / Hovuzda / Əlavə / Rədd / Bloklu) + full-text search.
- [x] Length chips 2–15 with strike-through for disabled lengths.
- [x] Add words, approve/reject, **block** (banned even as a guess — slurs/profanity),
      bulk-block a pasted list.
- [x] **İstəklər** (requests): words players tried that aren't in the dictionary,
      sorted by attempts, most-requested highlighted; approve/dismiss; debounced logging.
- [x] Auto-clean stale low-try requests + manual "clean now".
- [x] CSV export/import for offline editing of both the dictionary and requests.
- [x] **Analitika** dashboard: whole-database overview (pool, added, rejected, blocked,
      active lengths, pending requests) + player activity (plays/day, win rate, distinct
      players, retention, avg session) + funnel, mode popularity, failed words,
      hardest/easiest/most-played words + a metric calculation guide.
- [x] Daily-word operations calendar: 14-day automatic preview, override/reset,
      conflict warnings and database/local fallback.
- [x] Dictionary import preview with duplicate, malformed-word and status validation.
- [x] Accurate word-count stats (verified: block/reject decrement the pool, add increments).

### Platform, SEO, performance
- [x] Instant-paint splash; per-length lazy dictionary chunks; lazy modal surfaces;
      ⚡ throttled stopwatch (~20fps).
- [x] Service worker (cache-first assets, network-first navigations) for instant repeat visits + offline.
- [x] Security headers, `sitemap.xml`, `ads.txt`, Azerbaijani/English **404** page, PWA manifest.
- [x] 🔒 Admin secret kept out of the committed schema and out of localStorage.
- [x] 🔒 Saved answers masked in localStorage; daily answer never stored (recomputed).

### Design
- [x] Classic **Dark** + **Light** themes (high-contrast / colour-blind option).
- [x] ~~Warm Paper & Ink + Gecə (night) paper themes~~ — **removed by request**; the
      structural improvements they introduced (stats layout, admin table) were kept for the
      classic themes.

---

## 2. Known issues / to verify 🐞

- [ ] Supabase can't be exercised in the dev sandbox (proxy blocks `supabase.co`); all
      server features are tested via the localStorage fallback only. **Verify live** after deploy:
  - [ ] Global leaderboard writes/reads (`submit_score` / `leaderboard_stats`).
  - [ ] `log_event` / `analytics_summary` populate the Analitika dashboard globally.
  - [ ] Admin unlock against the `admin_secret` table.
- [ ] 404 page (`NotFound`) is Azerbaijani-only — not yet wired to the i18n toggle.
- [ ] Hint button is a placeholder ("İpucu tezliklə") — no real hint yet.
- [x] Large dictionary payload split by length; the active game loads only its
      selected word-length chunk.
- [ ] **Re-run `supabase/schema.sql`** so the live `analytics_summary` picks up the new
      active-session (5-min idle cap) and difficulty-score hardest/easiest logic.

---

## 3. Planned next (short term)

- [ ] Wire the 404 page + any remaining stray strings to i18n.
- [ ] Real **hint** feature (reveal one letter, gated behind a rewarded ad or a daily limit). ⭐
- [ ] Persist the chosen language to `<html lang>` at first paint (avoid a flash for EN users).
- [x] Admin: **undo last action** for the most recent moderation batch.
- [ ] Admin: bulk-approve all pending requests above N tries.
- [ ] Server-side guess validation option (anti-cheat for the leaderboard).

---

## 4. Feature backlog & ideas

### Gameplay ⭐
- [ ] **Practice by difficulty** — easy/medium/hard word buckets.
- [ ] **Reverse mode** — you're given the word, guess which clues produce it.
- [ ] **Daily challenge ladder** — 3 puzzles of increasing length in a row.
- [ ] **Survival mode** — keep solving until you lose; lives system.
- [ ] More themed packs (Şəhərlər, İdman, Peşələr, Rənglər, Musiqi, Tarix).
- [ ] Custom private puzzles — create a word, share a link with friends.
- [ ] Accent-insensitive "casual" toggle for beginners.

### Retention & engagement ⭐
- [ ] **Streak freeze** / one-day grace so a single miss doesn't reset a long streak.
- [ ] Daily reminder push notification (PWA) at a chosen time.
- [ ] Achievements / badges (first win, 7-day streak, sub-30s solve, all lengths, etc.).
- [ ] Weekly recap card ("You solved 6/7 dailies, best time 0:24") — shareable image.
- [ ] "Word of the day" definition/etymology shown after solving (educational hook).
- [ ] On-boarding: a 3-tile interactive tutorial on first visit.
- [ ] Confetti/haptics polish and a subtle sound toggle.

### Social & growth
- [ ] Friends leaderboard via a shareable room code (no accounts needed).
- [ ] "Challenge a friend" — send today's puzzle with your result hidden.
- [ ] Localized share text per language; deep link back into the exact puzzle.
- [ ] OG image generated per result (dynamic) for richer link previews.

### Admin & content ops
- [ ] Word difficulty auto-tagging from real play stats (feed hardest/easiest back into buckets).
- [x] Scheduled daily-word preview/override (today + next 13 days).
- [ ] Moderation queue with reason codes; audit log of admin actions.
- [ ] Multi-admin roles (viewer vs editor) if the team grows.
- [ ] One-click "promote request → answer pool" with length auto-detected.

### Monetization
- [ ] AdSense placement that respects layout (below the board / between rounds), CLS-safe.
- [ ] Rewarded ad → hint / extra Blitz time.
- [ ] Optional "remove ads" tip jar.

### Platform / performance ⚡
- [x] **MUST:** split the dictionary into per-length chunks and load the active
      length first.
- [ ] Precompute daily answer server-side to guarantee cross-device parity.
- [ ] Move analytics aggregation fully server-side for accuracy at scale.
- [ ] **MUST:** add automated Playwright regression coverage to CI for gameplay,
      modes, persistence, sharing, imports and the daily schedule.
- [ ] **MUST:** add bundle/Core Web Vitals budgets and fail CI on regressions.
- [ ] **MUST:** add production error monitoring and verify every Supabase RPC live.
- [ ] **MUST:** version service-worker caches and implement a safe update/migration prompt.
- [ ] **SHOULD:** move result rendering to OffscreenCanvas/Web Worker when supported.
- [ ] **SHOULD:** complete accessibility QA for screen readers, 200% zoom, keyboard,
      switch control, contrast and reduced motion.

---

## 5. Engagement mechanics — quick wins to try first

1. **Streak freeze** — the single biggest retention lever for daily games.
2. **Achievements** — cheap to build, strong dopamine, great share hooks.
3. **Word-of-the-day meaning** — turns the game educational; parents/teachers share it.
4. **PWA daily reminder** — brings players back without paid acquisition.
5. **Friends room code** — organic viral loop with zero account friction.

---

## 6. Deployment checklist

- [ ] `npm run build` clean.
- [ ] Redeploy on Vercel.
- [ ] If the schema changed: re-run `supabase/schema.sql`, then redeploy.
- [ ] After AdSense fixes: **request a review** in the AdSense dashboard.
- [ ] Smoke test live: daily solve → leaderboard, language toggle, Blitz start button, admin unlock.
