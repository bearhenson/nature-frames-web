# Roadmap

## Milestone 1: the website (done)
- [x] Photo list built by a GitHub Action every 3 hours; no key in the browser
- [x] Full-screen slideshow with drift, mixed categories (including NASA)
- [x] Credit with photographer links, location with Google Maps, link buttons
- [x] ← → browsing, swipe on touch screens, F for full screen
- [x] Settings: time on each photo, keep screen awake, categories, transition, filter
- [x] Download through Unsplash's download link, plus a credits note
- [x] Offline: the last 100 photos shown on each device
- [x] Works on phones and tablets
- [x] Pause/play: a Pause button with the options; they stay while paused, and fade when Play is chosen
- [x] Touch gestures: swipe that follows the finger, tap for options, double-tap to favorite, press and hold for Settings, first-visit gesture guide
- [x] Tuned for iPhone, iPad and MacBook Air in portrait and landscape: safe areas, compact layouts, panning wide photos on tall screens, Home Screen full-screen app, faster first photo and background loading of the next

## Milestone 2: going properly public
- [ ] Apply to Unsplash for production access (5,000 requests an hour)
- [ ] A custom domain (optional)
- [ ] Share preview image and text for links (Open Graph)

## Ideas
- [x] A "favorites" list kept in the browser, and a Favorites-only slideshow
- [ ] Clock or date overlay option
- [ ] More categories, or a custom search term

## ↔️ Parity: Mac app and website
The same section is kept in both repos' `ROADMAP.md` (`bearhenson/nature-frames` and `bearhenson/nature-frames-web`). Update both when a gap closes.

**Shared already:** Unsplash categories mixed in a shuffled turn (including NASA), the same transitions, filters and time-on-photo steps, credit with photographer, photo, category and Google Maps links, ← → through the last 12 photos, Space to pause, ♥ Favorites (double-click, ♥ button or L; a Favorites category), download with a Markdown credits note, and an offline fallback of the last 100 photos.

**Different on purpose:**
- Mac only: starts when the Mac is idle, "Play for" hand-over to the screen saver, one photo per display, best-guess locations (they spend the owner's Anthropic credit, so never on the public site).
- Web only: touch gestures, Home Screen app, full screen with F, keep-the-screen-awake timer.
- Favorites are kept per device (the Mac app, and each browser), not synced.

**Gaps to close:**
- [ ] Unsplash production access: both share one demo key (50 requests an hour), and the website's builder spends about 21 of them every 3 hours
- [ ] Clock or date overlay (both)
- [ ] Custom search term as a category (both)
- [ ] Mac: an on-screen Pause / Play button, like the website's (the Mac has Space only)
- [ ] Mac: pan wide photos on portrait displays, like the website
- [ ] Same category list: the Mac reads Unsplash's topics live; the website has a fixed list of 21 in `scripts/build-catalogue.mjs`
