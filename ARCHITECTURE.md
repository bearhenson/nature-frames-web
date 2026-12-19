# Pale Blue · Web architecture

How the website is put together, as of 18 December 2026. The README describes every feature, and CLAUDE.md's Map says what each file holds; this page is how the parts fit. Big choices and why we made them are in `docs/adr/`. How to deploy, roll back and change keys is in `docs/RUNBOOK.md`, and how it looks and behaves on screen (including small screens) in `DESIGN.md`.

## The big picture

The site is static: plain HTML, CSS and JavaScript in `site/`, with no build step or framework, served by GitHub Pages at https://bearhenson.github.io/pale-blue-web/. The page never holds a key and never calls Unsplash's or NASA's APIs. Two things do that work instead:

1. **The builder** (`scripts/build-catalogue.mjs`), run by a GitHub Action every 3 hours, fetches photos and publishes them as `site/data/catalogue.json` with the site.
2. **The search Worker** (`worker/search.js`, `pale-blue-search` on Cloudflare) answers words visitors type as their own categories, at the moment they type them.

```
Unsplash API ─┐                                ┌─> GitHub Pages: site/ + data/catalogue.json ─> visitor's browser
NASA APIs ────┼─> GitHub Action (every 3 h) ───┘                                                   │
Open-Meteo ───┘   scripts/build-catalogue.mjs                                                      │ typed word
                                                                                                   v
Unsplash API <──── Cloudflare Worker pale-blue-search (KV: SEARCHES, 6 h per word) <───────────────┘
```

## The parts

| Part | Files | What it does |
| --- | --- | --- |
| Page | `site/index.html`, `site/styles.css`, `site/app.js` | The slideshow, credit and map, Settings (five tabs including About, with one-line menus on phones), Favorites, Not for me, weather, Zen mode, sleep, offline fallback |
| Sound | `site/zen-sound.js` | Zen mode's sounds, an AudioWorklet port of the Mac app's `ZenSynth` |
| Offline | `site/sw.js`, `site/manifest.webmanifest` | Keeps the page, the photo list and the last 100 photos; Home Screen app |
| Builder | `scripts/build-catalogue.mjs`, `scripts/unsplash-photo.mjs` | 30 photos per category per run, NASA's three sources, time zones; merges with the live list and keeps 120 per category |
| Publish | `.github/workflows/publish.yml` | Every 3 hours, on push to `main` (reuses the live list, no API requests), or on demand |
| Search Worker | `worker/search.js`, `worker/wrangler.toml` | `GET ?q=words` returns photos in the list's form; caches each word 6 hours in KV, stops below 30 requests left, 3 new searches a minute per visitor |

## What it keeps in the visitor's browser

`localStorage` keys starting `natureframes-web` (the old name, kept on purpose): settings, Favorites, hidden photos, weather, recent photos for offline, and photos for the visitor's own searches.

## Outside services

| Service | Called by | Key | Limits we keep |
| --- | --- | --- | --- |
| Unsplash API | Builder, Worker | `UNSPLASH_ACCESS_KEY` secret (repository and Worker) | 50 requests an hour, shared with the Mac app |
| NASA APIs | Builder | `NASA_API_KEY` secret (APOD only) | 3 requests a run |
| Open-Meteo | Builder (time zones), page (weather) | None | |
| OpenStreetMap tiles | Page (small map) | None | With attribution |
| Unsplash and NASA image files | Page | None | Hotlinked |

## Who else depends on this

**Photo Match** reads the live `data/catalogue.json` for its NASA and Zen games, and keeps a copy of `zen-sound.js`. Renaming its categories (`nasa`, `nasa-unsplash`, `zen-*`) or photo fields breaks Photo Match, so the two change together.

## Hosting

Tier 1 for the photo list (a scheduled GitHub Action) and Tier 2 for typed searches (a Cloudflare Worker), in Scott's hosting strategy.
