# 0003. Keep the Nature Frames identifiers after the rename

Date: 2026-12-17 · Status: Accepted

## Context
The site was renamed from Nature Frames · Web to Pale Blue · Web, with a new address. Changing its hidden identifiers would wipe visitors' settings and Favorites, and break Favorites files shared with the Mac app.

## Decision
Only the visible name, address and Worker name change. The `localStorage` keys (`natureframes-web…`), `utm_source=nature_frames` and the Favorites format `nature-frames-favorites` keep the old name on purpose. The search Worker became `pale-blue-search` with the same KV store and secret.

## Consequences
- Visitors keep their settings and Favorites, and Favorites move between the site and the Mac app as before.
- The code mixes old and new names, so CLAUDE.md lists which ones must never be renamed.
