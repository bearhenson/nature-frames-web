# Pale Blue · Web: notes for Claude

## What this is
The **website** version of the Pale Blue Mac app (separate repo: `bearhenson/pale-blue`). A static site on GitHub Pages: a full-screen slideshow of Unsplash photos in the categories each visitor chooses. Public: anyone with the URL can use it.

The owner isn't a web developer. So:
- Explain what you changed in plain language, briefly, and say how to try it (see "Run it locally" in the README).
- Prefer small, focused changes.

## The name
Pale Blue · Web was called **Nature Frames · Web** until December 2026 (repo `nature-frames-web`, site `bearhenson.github.io/nature-frames-web/`, now `bearhenson.github.io/pale-blue-web/`). Some identifiers keep the old name on purpose: the `localStorage` keys (`natureframes-web…`, so visitors keep their settings and Favorites), `utm_source=nature_frames`, and the Favorites format `nature-frames-favorites`. Don't rename them. The search Worker was renamed from `nature-frames-search` to `pale-blue-search` in December 2026 (same KV store and secret). Logo files and rules: `BRAND.md` and `brand/`; `site/icon.svg`, `icon-180.png` and `icon-512.png` are the Pale Blue app icon.

## Hard constraints
- **The Unsplash key never goes in the site.** It's only in `.env` (gitignored, local), the repository secret `UNSPLASH_ACCESS_KEY` (used by the Action) and the search Worker's secret of the same name. Never commit or print it. The page must never call `api.unsplash.com`; typed searches go through the Worker.
- **The NASA key (`NASA_API_KEY`) is the same:** only in `.env` and the repository secret, used only by the builder's APOD request, never written into the catalogue. The page never calls NASA's APIs either; it only loads NASA's image files.
- **No build step and no dependencies.** Plain HTML, CSS and JavaScript (ES modules) in `site/`; the builder is plain Node (18+). Don't add npm packages or frameworks without asking.
- **Respect the demo rate limit (50 requests an hour, shared with the Mac app).** Only the builder and the search Worker call the API: the builder one request per category per run, every 3 hours; the Worker one per typed word at most every 6 hours, and none while fewer than 30 are left in the hour, plus one per download (the ⤓ button). Don't add per-photo or per-visitor API calls, or run the full builder locally more than needed (use `CATEGORIES=` for tests).
- **Nothing that spends the owner's money per visitor.** No paid APIs (such as Anthropic) called from the public page. Free, keyless services are fine: Open-Meteo (weather, and time zones in the builder) and OpenStreetMap tiles (the small map, with attribution).
- **Follow the Unsplash API guidelines:** hotlink `urls.raw` images, always show the photographer's name linked to their profile, add `utm_source=nature_frames&utm_medium=referral` to every Unsplash link (`withUTM`), downloads go through `unsplash.com/photos/{id}/download` and are reported to Unsplash's `download_location` through the Worker, skip Unsplash+ (premium) photos.
- **The photo comes first.** Text and controls stay hidden except the brief credit on each new photo, or when the mouse moves.
- **Keep `README.md` current.** Every feature change updates the Features list in the same commit. Tick off `ROADMAP.md` items.

## Map
- `site/index.html`: the page (credit, controls, Settings panel in five tabs: Photos, Zen & Sound, Screen, Favorites, About (why Pale Blue exists, the name's Pale Blue Dot story, credits); on phones, button bars become one-line menus). How it looks and behaves, including the small-screen design points (iPad mini landscape, iPhone mini portrait), is in `DESIGN.md`
- `site/styles.css`: all styling, including the hidden/shown states (`body.controls`, `body.credit-on`, `body.idle`)
- `site/app.js`: NASA images (`source: "nasa"`) load `raw` as is (fallback on error), show whole on black (`.slide.fit`) when square or portrait, get NASA's credit and links (no UTM: `withUTM` only tags unsplash.com) and a NASA credits note. Everything else: settings (`localStorage` key `natureframes-web`), the mixed feed, the slideshow and transitions (Web Animations), credit and "where in the world" map, download and credits note, wake lock, keyboard/touch, offline fallback (`natureframes-web-recent`), Favorites (`-favorites`), 👎 hidden photos and photographers (`-hidden`), weather (`-weather`), Zen mode, sleep overnight, Edit list (`settings.removed`), your own categories (`settings.searches`, chosen as `search:<words>` like the Mac app; photos kept in `-searches`; `SEARCH_URL` is the Worker's address, empty hides the Add box)
- `site/zen-sound.js`: Zen mode's sound, an AudioWorklet port of the Mac app's `ZenSynth` (ocean, rain, birdsong, soft tones, lo-fi beats). Keep the two in step; Photo Match (`bearhenson/photo-match`) has an unchanged copy as its `zen-sound.js`, so copy it there too
- `site/manifest.webmanifest`, `site/icon-180.png`, `site/icon-512.png`: Home Screen app (full screen on iPhone and iPad)
- `site/sw.js`: service worker: keeps the page, the photo list and the last 100 photos for offline use
- `site/data/catalogue.json`: generated by the builder, not in git
- `scripts/build-catalogue.mjs`: fetches 30 photos per category (`/photos/random?query=`); "NASA (Unsplash)" (`nasa-unsplash`, `user: "nasa"`) is NASA's Unsplash account (`username=`); "NASA (NASA sites)" (`nasa: true`, can't be removed: `PERMANENT` in `app.js`) comes from NASA instead (`fetchNASA`: APOD `count=20` with `NASA_API_KEY` or `DEMO_KEY`, one images-api.nasa.gov search, the latest EPIC day; items marked `source: "nasa"` with `via`, `kind`, `fit`, `full`, `fallback`, the same compact form as the Mac app's Favorites file), merges with the live list (`PREVIOUS_URL`), keeps 120 per category, stops when few requests remain. The category list lives here. `MOMENTS` are hidden categories for "Right now" (time of day and season, chosen in `momentSlug()` in `app.js`) and `ZEN` are hidden categories for Zen mode (the Mac app's six calming searches); two of each are refreshed per run, empty ones first. It also adds `location.tz` (time zone) to located photos via Open-Meteo, at most 500 a run
- **Also read by Photo Match** (separate repo: `bearhenson/photo-match`): its NASA and Zen games load the live `data/catalogue.json`, using the `nasa`, `nasa-unsplash` and `zen-*` categories (with each category's `title`, `query` and `user`) and the photo fields `id`, `title`, `color`, `raw`, `fallback`, `kind`, `source`, `page`, `name`, `profile`, `via`, `about`, `wiki` and `location`. Its credits cards follow this site's credit (kicker, title, byline, about, place, pill links). Renaming those categories or fields breaks it: update photo-match's `app.js` in step
- `worker/search.js`, `worker/wrangler.toml`: the search Worker (`pale-blue-search` on Cloudflare) for your own categories: `GET ?q=words` -> `{ query, photos }`, and `GET /download?id=` -> calls the photo's `download_location` for the ⤓ button. Keeps each word 6 hours in KV (`SEARCHES`), stops below 30 requests left, 3 new searches a minute per visitor (`PER_VISITOR`), only answers the site and localhost. Deploy with `npx wrangler deploy --config worker/wrangler.toml` (setup in the README)
- `scripts/unsplash-photo.mjs`: `slim` (an Unsplash photo in the list's compact form) and `lookUpTimeZones`, shared by the builder and the Worker
- `.github/workflows/publish.yml`: every 3 hours, on push to `main`, or on demand: build the list, publish `site/` to Pages

## Workflow
1. Create a branch for the change.
2. Build a small list (`CATEGORIES=nature,nasa node scripts/build-catalogue.mjs`) and serve `site/` locally to try it.
3. Update `README.md`, commit, open a pull request. Merging to `main` publishes the site.

## Docs live in Notion
Notion is the master copy of every Markdown file in this project: README, CLAUDE.md, ROADMAP, `docs/` and any other `.md` file. Scott reads and edits them in his **Claude Projects › Project Docs** database in Notion (data source `collection://438f3e50-5ea3-81b5-bf59-000bbbfe8aa9`): one page per file, with **Project** set to **Pale Blue Web** and **Path** set to the file's path in this repo.
- **Start of a session that changes this project:** bring in Scott's Notion edits first. Query Project Docs for this project and update any file whose page changed since the file's last commit.
- **New Markdown file** (a ROADMAP, a plan, notes, anything `.md`): create its Project Docs page first, then write the file to match it. A new `.md` file isn't done until its page exists, and it's never committed without one.
- **Changed Markdown file:** update its Notion page before you commit, then commit the file with the work. Never commit a doc change that isn't in Notion.
- If Notion can't be reached, tell Scott and leave the doc uncommitted until it's in Notion.
- **Keep `CHANGELOG.md` and the decision records in `docs/adr/` current.** In the same commit as the work, add a line to the CHANGELOG (under today's date, or the next version) for every change people will notice, and add a decision record, listed in `docs/adr/README.md`, for every big choice, such as a new host, dependency, data source or rule. Both go to Notion first, like every other doc. The **Changelog** check fails a pull request that changes code without touching `CHANGELOG.md`; for a change nobody will notice (a refactor, a test), add the `no changelog` label instead.
- On Scott's Mac, `~/Projects/.notion-sync/SYNC.md` has the steps and a helper that does them. In a cloud session, use the Notion connector.

## Hosting
**This project:** Tier 2: GitHub Pages, with a GitHub Action that rebuilds the photo list every 3 hours using the repository secrets, plus a Cloudflare Worker (`worker/`) for typed searches.

Scott's hosting strategy applies (Notion: Project Docs › Notion Claude Projects › `docs/HOSTING.md`). When this project needs something its host can't do, pick the lowest tier that works:
1. Everything happens in the browser: GitHub Pages (Tier 0).
2. API data that needs a key: fetch it ahead of time with a scheduled GitHub Action (Tier 1).
3. A key, shared data or live play at the moment someone uses it: add a Cloudflare Worker (Tier 2).
4. Accounts, payments or a business: plan it with Scott first (Tier 3).
5. A desktop app: an installable web app first; otherwise Swift (Mac) or Tauri (Mac and Windows), shipped on GitHub Releases and signed before it goes beyond Scott.

Keep the "This project" line current when the host changes.
