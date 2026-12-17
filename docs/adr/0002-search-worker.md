# 0002. A Cloudflare Worker answers typed searches

Date: 2026-12-17 · Status: Accepted

## Context
Visitors wanted their own categories, any word, like the Mac app. A typed word can't wait 3 hours for the builder, and the page must not hold the key (0001).

## Decision
A small Cloudflare Worker, `pale-blue-search`, takes `?q=words`, asks Unsplash for 30 photos with the key from its own secrets, and returns them in the photo list's form. It keeps each word 6 hours in KV, stops below 30 requests left in the hour, allows 3 new searches a minute per visitor, and only answers the site and localhost. It runs on Cloudflare's free plan.

## Consequences
- Visitors get any category in seconds without a key reaching the page.
- There's now a deployed service to look after, with its own secret and deploy step (see `docs/RUNBOOK.md`).
- Popular words are cheap (cached); many new words in an hour can still run into the shared limit, so the Worker refuses rather than spend the Mac app's share.
- This is Tier 2 in Scott's hosting strategy.
