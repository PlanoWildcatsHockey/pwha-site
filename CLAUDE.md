# Plano Wildcats Hockey site: notes for Claude

Eleventy 3 site (fork of Eleventy Excellent), deployed on Cloudflare from `main`
(`wrangler.toml` serves `./dist`). Frontend conventions live in the
`eleventy-excellent-frontend` skill under `.claude/skills/`.

## Roadmap

Design proposal with mockups: https://claude.ai/artifact/Dy8vBnNd8h2d17HShyr4HH

- Round 1 (rosters, player pages, Barlow Condensed): done.
- Round 2 (news card photos, rink band, game-day scoreboard): done.
- **Round 3: on hold at the user's request (2026-09-26). Don't start it until they say so.**

### Round 3 goals

1. **YouTube feed.** A "From the rink" strip on the home page with the latest
   videos, fetched at build time. The channel's public RSS feed returns 404, so
   use the YouTube Data API. Needs: a free API key created in Google Cloud and
   added to the Cloudflare build environment.
2. **Instagram feed.** Latest posts in the same strip, with thumbnails copied
   onto the site (no Meta embeds, tracking scripts or cookie banner). The
   Instagram API only works for Business or Creator accounts, and its token
   expires every 60 days (the daily build can refresh it). Needs: confirmation
   that @PlanoWildcatsHockey is a Business/Creator account, and someone with
   admin access to set up the Meta app and token. A managed feed service such
   as Behold is a lower-setup alternative.
3. **Facebook: probably skip.** Its posts mostly duplicate Instagram, and the
   Page embed is heavy and adds tracking.
4. **Daily scheduled rebuild.** Needed so TSHL reschedules (the Next Games
   cards come from the league iCal feed) and the social feeds stay current.
   Builds are triggered by Cloudflare's Git integration (pushes); no deploy
   hook exists yet (checked 2026-11-27). Needs: a deploy hook created in the
   Worker's Settings, then a scheduled GitHub Action or Cloudflare cron to
   call it.

### Game photo galleries (on hold, discussed 2026-11-27)

The user wants per-game photo galleries (first candidate: the Nov 18 varsity
Highland Park game; photos are in a Google Drive folder the user owns). On
hold until they say to start. Plan we agreed on:

- Build our own small gallery shortcode rather than adopting
  vpratz/eleventy-plugin-gallery (valentinpratz.de, 2025-05-17). That plugin
  makes you list every image by hand, outputs JPEG only, doesn't escape alt
  text (breaks on quotes such as Hudson "No Mercy" Mun), and needs JS.
- One folder per game, e.g. `src/assets/galleries/2026-11-18-highland-park/`,
  rendered with `{% gallery "2026-11-18-highland-park" %}` in the recap.
- Reuse the existing eleventy-img setup (avif/webp/jpeg) for thumbnails.
  Each thumbnail is a plain link to the large image; PhotoSwipe layers a
  lightbox on top as progressive enhancement.
- Credits/captions from an optional data file in the folder, or one shared
  credit per gallery (e.g. "Photos: Jeff Yu").
- Size: `src/assets/images` is already ~290 MB and Cloudflare builds re-process
  every image. Downsize photos to ~2000 px wide before committing. If
  galleries grow across many games, move photos to Cloudflare R2.
- Getting photos: the Drive folder isn't reachable from here; the user can
  attach a zip or connect Google Drive.

## Waiting on the user

- Four draft posts in `src/posts/2026/2026-09-26-*.md` (`draft: true`). Three
  already have cover photos in their front matter.
- Player pronunciations (last column of `sources/players.csv`) and 2026-27
  positions in `sources/roster.csv` (currently `P` for pending).

## Brand colors and the pending logo update

- Club colors are maroon and white, with silver-gray as the accent (not
  gold). The accent token (`Accent` in `src/_data/designTokens/colorsBase.json`)
  is `#c4c4c4`, matched to the school's 2026 logo update (switched from gold
  2026-12-31).
- Dark mode uses the silver accent as `--color-primary` (headings, links,
  nav bars), not a light maroon, which turned pink (user decision
  2027-01-01). Maroon surfaces (page headers, buttons) stay maroon.
- **Keep the current maroon for now** (`#641529`, from the current hockey
  logo; user decision 2026-12-31). The school's new logo uses a warmer,
  browner maroon. Switch only when the hockey wildcat is redrawn to match.
- School logo update palette (from `logos/drafts/2026-03-25-plano-senior-logo-update-draft.pdf`,
  football's draft): maroon `#5d3837`, dark maroon `#3f171f` (outlines),
  silver `#c4c4c4`, white.

When the new hockey logo arrives:

1. `colorsBase.json`: set `Maroon` to `#5d3837` (and update its description),
   then `npm run colors`. Check the generated steps: `maroon-800` drives
   `--color-primary` and `--color-primary-surface`, `maroon-300` is dark-mode
   primary, `maroon-900` is the darkest. Consider `#3f171f` for the darkest
   step or hard shadows.
2. `src/_data/meta.js` `themeColor` (`#641529`): browser bar and web manifest.
3. Replace `logos/planohockeylogo.svg` (header and Next Game cards; served
   untouched, not through SVGO) and `logos/original4logo.svg` (footer crest),
   both passed through in `eleventy.config.js`.
4. Favicons: new `src/assets/images/favicon/favicon.svg`, then
   `npm run favicons` (regenerates .ico, apple-touch, 192/512, maskable).
5. Default post images `src/assets/images/default-logo-on-maroon.jpg` and
   `default-logo-on-white.jpg` (`src/posts/posts.11tydata.js`), and the OG
   image `src/assets/images/template/opengraph-default.jpg`.
6. Re-check contrast: white and silver text on the new maroon (silver on
   `#641529` is 6.6:1), and maroon text on light backgrounds in both themes.
7. Update the player page mockup (claude.ai/artifact/VnaPiRnm92LQycmgzEeCa1)
   and anything else with maroon hard-coded (`grep -ri 641529`).

## League archive (ATT MHSHL history)

- `sources/archive/att-mhshl-plano-senior.txt` is a dump of every Plano
  Senior team in the ATT MHSHL archive (starcenter.hockeyshift.com/stats#/31,
  league 31), 2014-15 through Summer 2026, pulled 2026-12-31. Format is
  described at the top of `scripts/import-archive.py`.
- `sources/archive/tshl-plano-senior.txt` is the same dump for TSHL (league
  3964, texasscholastichockeyleague.com): the 2026 TSHL Leveling event and the
  2026-27 regular season (played and upcoming games), pulled 2026-12-31. Its
  first line `L|TSHL|3964` tells the importer which league it is. To refresh
  mid-season, re-pull it the same way (team `scores/table` for played games,
  `schedule/table` for upcoming) and re-run the importer.
- School years run summer to spring: a `*-summer` or leveling season
  starts the next school year (graduates can't play it), and spring City
  Championships / Texas Cup close the current one. Years played
  (`yearSpan` in `players.js`) and grad-year guesses follow that.
- Both leagues' season stats credit every dressed goalie with a game played.
  The dumps also carry each game's goalie lines (`Z` for TSHL, compacted `Y`
  for ATT, from the game page's Team Stats tab, `partials/stats/game/team-stats`),
  and the importer sets goalie GP to the games where that goalie logged
  minutes. W/L, shots and saves stay as the league reports them.
- `python3 scripts/import-archive.py [--apply]` merges them into seasons,
  players, roster, stats, coaches and coaching-staff CSVs and writes
  `sources/games.csv` and `sources/standings.csv`. It never overwrites values
  already filled in (grad years, schools, captains, photos).
- The stats site needs the page's own `website_api_ticket` (localStorage) as
  `authorization: ticket="..."`, so pulls run in a browser on that site, not
  from the shell (the host isn't on the network allowlist either).
- HockeyShift gives players a new person id most seasons; all of them are in
  `players.csv` `league_player_ids`. Name variants are merged via
  `PLAYER_ALIASES` in the script.
- The 2006-2007 and 2010-2011 seasons come from Elite Prospects
  (eliteprospects.com/team/22724/plano-senior-high), roster only: number,
  position, shoots, EP link, no stats or grad years (so those players are
  Former). EP has no other pre-2014 seasons. `players.csv` `eliteprospects`
  links were matched to EP's rosters 2027-01-01; EP's 2022-23 "Aidan
  Cancelmi" (#3, D) was left out as a likely bad entry for Anthony (#3).
- Unplayed games are "Not Started" in `games.csv`; `seasons.js` shows them as
  Upcoming or, once the date has passed, Not played.
- Records on the site come from the league's standings (`standings.csv`);
  forfeits in `games.csv` keep their status but no W/L, because the score
  doesn't say who was awarded the game.
- Every listed player gets a page. Status (`players.js`): `current` (on
  the active roster), `alumni` (grad year passed) or `former`
  (everyone else: left the team, no grad year on file, or passed away
  before graduating; user, 2027-01-01). Everyone who passed away is in the
  Alumni page's In Memoriam section, whatever their status. Former players
  use `players/former-profile.njk` (`formerPlayers.js`) and aren't on the
  Alumni list; the Player Database tags them Former.

## Player and season pages

- Player pages (`partials/player-page.njk`, shared by `player-profile.njk`
  and `alumni-profile.njk` via `isAlumni`) and season pages
  (`history/season-profile.njk` + `partials/season-team.njk`) follow the
  mockups on the design canvas (claude.ai/artifact/VnaPiRnm92LQycmgzEeCa1).
  Blocks: `page-hero`, `stat-panel`, `stats-table`, `section-head`,
  `side-card`, `story-card`, `season-history`.
- Player season history groups by league; tournament rows hide behind a
  CSS-only "Show tournaments" checkbox (`:has()`). Goalie-first players
  (more goalie than skater appearances) get goalie tables and an SV% panel.
- Player page photos: a portrait (plain photo, fixed 2:3, cropped to fill
  and aimed by `players.csv` `photo_focus`, e.g. `50% 20%`). Without one the
  page shows the player card whole, since cropping a card cuts its name and
  logo. A background photo fills the maroon band under an 80% wash, aimed
  by `hero_focus` (no credit line; the user decided against it). Where the
  files live is under "Image folders". Specs: portrait at least
  1000 x 1500; background landscape, at least 2400 px wide, player in the
  right half (the name sits on the left). Mockups: the "Player photo hero"
  section of the design canvas.
- Memorial helmet stickers: `src/assets/images/players/stickers/<slug>.jpg`
  (found by name) shows tilted in the memorial banner with "The Wildcats
  wear this helmet sticker in <first>'s memory", plus `players.csv`
  `sticker_credit` (linked when the name is a player). First one: Carter
  Heise's HEISE 66, made by William Wallace (user, 2027-01-01), cleaned
  from a scan with the drawing untouched.
- `players.csv` `bio` shows an About card; socials (instagram, twitter,
  facebook, linkedin, youtube, website) show only when `show_socials` is TRUE.
- More profile columns in `players.csv` (added 2027-01-01): `interests`
  and `honors` (lists separated by semicolons; "Off the ice" tags and an
  Honors card in the aside), `plano_means` (pull-quote under the career
  panel, "means"/"meant" by status) and `memories` (Favorite memories,
  alumni and former players only, never current players; user decision).
  Each shows only when filled in. Keep answers on one line; the CSV parser
  drops double quote marks inside values.
- "Off the ice" pages (2027-01-01): `/players/off-the-ice/` lists every
  interest (`players/off-the-ice.njk`), and each interest two or more
  players share gets `/players/off-the-ice/<slug>/` (`players/interest.njk`,
  paginated over `src/_data/interests.js`). Player page tags link there
  only once shared (`interestTags` in `players.js`); single-player tags stay
  plain. Grouping, the two-player threshold and the spelling alias list
  (Drama/Theater -> Theatre) are in `src/_config/utils/interests.js`; add
  aliases there as form submissions bring new spellings. Blocks:
  `interest-card`, `alum-card` for the player cards.
- Profile update form: every player page links to
  `/players/<slug>/update/` (`players/update-form.njk`, paginated over
  `players`), prefilled with what's on the page (grad year, position,
  shoots, school, pronunciation, the profile fields, socials incl. Facebook,
  YouTube and a personal website, Elite Prospects and GRAET), sent by Web3Forms to the
  president like the other forms, thanks page `/players/update/thanks/`.
  Socials are prefilled only when `show_socials` is on. Photo uploads need
  Web3Forms Pro ($149/yr); for now (user, 2027-01-01) the form and thanks
  page ask for photos by email. To add uploads later: `enctype=
  "multipart/form-data"`, an `attachment` file input per photo, 5 MB each.
  Extra fields suggested but deferred (user: "not now"): hockey hero or
  favorite NHL team, pre-game ritual or walk-up song, years in the
  program, plans after graduation.
- Stories = our posts + `sources/season-links.csv` (outside links: video,
  articles; columns `date,season,team,kind,title,source,url,players,game_id`,
  players as slugs separated by spaces). A post counts for a season when
  front matter has `season: <id>` (string or list), otherwise when it's
  dated from the season's first game to a week after its last; for a player
  when front matter lists them in `players:` or the post links
  `/players/<slug>/`. `season` is also a global data file
  (`src/_data/season.js`), so the filter ignores non-string values.
- List pages use the same look: the Player Database (`players/index.njk`,
  sortable-table.js; a cell's `data-sort` overrides its text for sorting)
  and Alumni (`history/alumni.njk`, `alum-card` block, grouped by class).
  Both go by `players.js` status, never a hard-coded year.
- The importer marks a player G only when goalie appearances outnumber
  skater appearances (skaters who filled in once or twice stay F/D/P).

- Captains (`roster.csv` `captain`, C or A) are named after summer and
  hold through that school year's leveling event, regular season and
  post-season (City Championships / Texas Cup), never the summer season
  (user, 2027-01-01). Mark all three rows for that team.

## Coaches, officers and cross-links (2027-01-01)

- `/coaches/` (`coaches/index.njk`): this season's staff as cards by team
  (`partials/coach-card.njk`, `alum-card` block), then tables, not cards,
  for history (user: cards made the page too long): "Staff by season" (one
  row per school year, `staffBySeason` filter in `filters/staff.js`; league
  season staff, else that year's events) and a sortable "Every coach" table. Each coach has
  `/coaches/<slug>/` (`coaches/coach-profile.njk`): page-hero, "Behind the
  bench" stat panel (record as head coach, seasons, games, win %, titles),
  titles, coaching history with each team's record (tournament rows behind
  the same checkbox as player pages). Records come from `games.csv` and
  count every game with a result, tournaments included; titles from
  seasons.csv `finish` / `jv_finish`. Photos: `src/assets/images/coaches/
  <slug>.jpg` (found by name, like player portraits).
- `/about/officers/` (`about/officers.njk`): this year's board as cards with
  role emails, then past boards as one grid, a row per year and a column
  per role (`officers.pastGrid`). No separate officer pages. Wide tables
  keep their first column in view on phones (`data-sticky-first` on
  `.stats-table`).
- Cross-links: the same first and last name in players.csv, coaches.csv and
  officers.csv is the same person (`src/_config/utils/people.js`). Player
  and coach pages get an "Around the club" side card
  (`partials/also-at-plano.njk`) linking each other and listing board roles;
  player heroes get a "Plano coach" pill, coach heroes "Played for Plano";
  officer cards link to the coach (or player) page. Spell names the same in
  every file. Season pages and team pages link staff names to coach pages.

## Championships and all-time leaders

- `/history/championships/` (`history/championships.njk`): title banners
  from seasons.csv `finish` / `jv_finish` containing "Champ", plus a table
  of first-place league finishes (standings rank 1, leveling events left
  out). To add a title, fill in that season's finish column. The City
  Championships are the ATT MHSHL season's playoffs, so a City title goes
  on the `*-city-championships` season only, never on the regular season
  too (user, 2027-01-01).
- `/history/leaders/` (`history/leaders.njk`): top 10 boards for career
  stats (every game on record) and single seasons (league seasons only).
  SV% needs 20 career games or 8 in a season. No GAA: period lengths
  vary. Ties share a place; a tie that would push a list past 12 folds
  into one "N players tied" row.
- `/history/leaders/by-class/` (`history/class-leaders.njk`, `class-roll`
  block): top career scorer per graduating class (plus the next two),
  newest class first. Only players with a grad year count.
- Filters: `championships`, `careerLeaders`, `seasonLeaders`, `classLeaders` in
  `src/_config/filters/records.js`. Blocks: `banner`, `leader-card`.

## Site header, footer and homepage hero

- Header "A" from the design canvas ("Site navigation" section): the crest
  alone (no wordmark; its alt text names the link), then Eleventy
  Excellent's main nav. Don't replace that nav with a custom one; its
  scripts (`nav-drawer.js`, `nav-sub.js`) handle the phone drawer,
  dropdown buttons and Escape. Links live in `navigation.js` `top`: News,
  Schedule, Teams/History/About dropdowns (`submenu`), Search
  (`variant: 'icon'`) and Join (`variant: 'button'`). `meta.js`
  `subMenu: true`. The drawer takes over below `viewports.navigation`
  (900 px). Without JavaScript only the plain links show; the footer
  carries every page.
- Footer: dark maroon with the silver stripe on top, crest and club line,
  sitemap columns from `navigation.js` `footer`, social icons and the
  theme switch. It's dark in both themes.
- Homepage hero: "Thirty Years. One Original." and the h1 stay; the lead is
  "We are Plano Wildcats Hockey." The button says "Support the Club" and
  goes to /support/. Background photos are every image in
  `src/assets/images/home-hero/` (read by `src/_data/homeHero.js`, in
  file-name order, centered): one per visit, the next on each reload (kept
  in localStorage). Without JavaScript the first file shows. Downsize new
  photos to about 2000-2600 px wide before adding them.

## Image folders (reorganized 2027-01-01)

`src/assets/images/`:

- `players/cards/`, `players/portraits/`, `players/backgrounds/`: named
  `<player-slug>-<season>.jpg` (e.g. `kai-hu-2026-27.jpg`) or just
  `<player-slug>.jpg`. Found automatically by name
  (`src/_config/utils/photos.js`); the newest season wins, older ones stay
  on file. Rosters and lists use the card, else the portrait. The
  `players.csv` headshot/portrait/hero_photo columns are blank now and only
  override (a bare file name in that folder, or a path from
  `src/assets/images/`).
- `teams/<season id>/`: `hero.jpg` (season page header), `varsity.jpg`,
  `jv.jpg` (or `scholastic.jpg`). Found automatically; seasons.csv photo
  columns only override.
- `stories/<year>/`: news covers and in-post photos, named by post date.
  Posts reference them as `/assets/images/stories/2026/<file>`.
- `home-hero/` (homepage rotation), `template/` (default post images, OG
  default), `affiliations/` (league logos), `opponents/`, `favicon/`.
- Sizes: cards 900 px wide, portraits 1200, backgrounds and team photos
  2400, story photos up to 2000. Shrink before adding; the folder went from
  290 MB to 39 MB.
- Share images (og:image): each news post's cover photo cropped to
  1200 x 630 by the `ogImage` shortcode at build time (cached in .cache
  like other photos). Posts whose cover is the default team logo, and every
  other page, use `template/opengraph-default.jpg` (crest, club name and
  "Thirty years. One Original." over a washed game photo). The starter's
  yellow SVG cards are gone.

## Gotchas

- `sources/*.csv` are CRLF + latin1. Edit bytes carefully and keep column
  counts equal.
- Player nicknames live in the `nickname` column of `sources/players.csv`
  ("Fearless Fowler", "No-Mercy Mun", "CT25", "Willie"). They show as a
  tilted silver tag under the name on player pages. Use them now and then
  in recaps, not every time.
- Game recaps need `recap: true` in their front matter. Posts without an
  `image` get a default logo from `src/posts/posts.11tydata.js`: maroon
  (`default-logo-on-maroon.jpg`) for recaps, white for everything else.
- A post's URL comes from its title. When retitling a published post, add
  the old title to `oldTitles: [...]` in its front matter so the old URLs
  redirect (handled in `src/posts/posts.11tydata.js`).
- `_redirects` (from `src/common/_redirects.njk`): keep exact-path redirects
  before the `/blog/*` wildcard. Cloudflare counts every rule after the first
  wildcard as dynamic (max 100), and a deploy fails once that's exceeded.
- Recap style: vary how the team is named (Plano, Plano Senior, the Wildcats,
  the scholastic team) and vary loss headlines; avoid "X falls to Y" every time.
  News cards already show a Varsity/Scholastic tag, so headlines don't need
  the team name; use "Plano Scholastic" only occasionally.
- Goalies on TSHL score sheets aren't named; go by jersey number. Varsity:
  #1 Raudeen Roodgarmi, #35 Andrew Drake. Scholastic: #88 Ayden Shobe,
  #18 Isaac Bywater.
- `noindex: true` in a page's front matter keeps it out of site search
  (base.njk drops `data-pagefind-body`, so Pagefind skips the page) and adds
  `noindex` robots meta. Set on the player update forms and every form
  thanks page. `data-pagefind-ignore` alone still indexes the page title.
- Build memory: the production build peaks around 2.3 GB of heap (2027-01-01,
  ~230 players x profile + update form, 38 coach pages), over Node's
  default ~2 GB on Cloudflare's build machine, which failed every deploy
  with "JavaScript heap out of memory". `build:11ty` sets
  `NODE_OPTIONS=--max-old-space-size=4096` (Workers Builds have 8 GB). Local
  machines with more RAM get a bigger default heap, so a local build can
  pass while Cloudflare's fails: test with `NODE_OPTIONS=--max-old-space-size=2048`
  to see the gap, and check the Cloudflare build log when deploys fail.
- eleventy-fetch returns a Buffer on cache hits; wrap it with `String()`.
- The `image`/`imageKeys` shortcode writes resized images to `.cache/@11ty/img/`
  and copies the ones each build uses into `dist/assets/images/` after the
  build. Cloudflare's build cache keeps `.cache` between builds, so unchanged
  photos aren't re-encoded (cold build ~7 min, warm ~10 s). If images look
  stale, clear the build cache in Cloudflare or delete `.cache` locally.
- Async shortcodes (`imageKeys`) need `asyncEach`. An `{% include %}` of an
  async partial placed directly inside `{% if %}` renders empty, so put the
  `if` inside the partial.
- New or changed `_data` files need a dev-server restart.
- Cloudflare builds run in UTC, so `new Date()` there flips to the new year
  at 6 p.m. Central on Dec. 31. Local builds here run in Central time; test
  date logic with `TZ=UTC npm run build`. Alumni status comes from
  `players.js` (current roster wins over grad year), not from `alumni.js`.
- Page-hero titles size themselves to fit: the `heroFit` filter measures
  the longest word (Inter Black Italic cap widths, plus the jersey number)
  into `--fit-em` on `.page-hero__heading`, and the CSS picks
  min(step-6, column width / that). Long names shrink on phones instead of
  breaking mid-word. Set `style="--fit-em: {{ title | heroFit }}"` on any
  new page-hero heading. Checked at 320-390 px with the real fonts.
- `stats-table.css` loads before the global `table.css`, which styles
  `th[scope=row]` and `td:last-child` at equal specificity, so those two
  are restated in `stats-table.css`. Watch for this when adding overrides.
