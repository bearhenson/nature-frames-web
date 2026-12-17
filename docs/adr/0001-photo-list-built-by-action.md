# 0001. A scheduled GitHub Action builds the photo list

Date: 2026-12-13 · Status: Accepted

## Context
The site is public and static. Calling Unsplash from the page would put the access key in public code, and every visitor would spend the 50-requests-an-hour limit shared with the Mac app.

## Decision
A GitHub Action runs `scripts/build-catalogue.mjs` every 3 hours: one Unsplash request per category (30 photos), NASA's three sources, and time zones from Open-Meteo. It merges with the live list, keeps 120 per category, and publishes it with the site as `data/catalogue.json`. The key lives only in repository secrets. A push to `main` republishes the live list without fetching.

## Consequences
- No key in the page and a fixed cost per run (about 25 requests), however many people visit.
- Photos are up to 3 hours old, and the set is limited to the categories the builder knows.
- Photo Match can read the same list for free, which also makes the list's shape something both projects depend on.
- This is Tier 1 in Scott's hosting strategy.
