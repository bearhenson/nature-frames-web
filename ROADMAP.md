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

**Shared already:** the same 21 categories (Unsplash's featured topics plus a few extras and NASA), mixed in a shuffled turn; the same transitions, filters and time-on-photo steps; credit with photographer, photo, category and Google Maps links; ← → through the last 12 photos; Space or an on-screen button to pause; ♥ Favorites (double-click, ♥ button or L; a Favorites category); download with a Markdown credits note; an optional clock; an offline fallback of the last 100 photos.

**Different on purpose:**
- Mac only: starts when the Mac is idle, "Play for" hand-over to the screen saver, one photo per display, best-guess locations (they spend the owner's Anthropic credit, so never on the public site), and your own search categories (on the website each visitor's searches would need their own Unsplash requests).
- Web only: touch gestures, Home Screen app, full screen with F, keep-the-screen-awake timer.
- Favorites are kept per device (the Mac app, and each browser), not synced.
- The Mac reads Unsplash's featured topics live (refreshed weekly); the website's list is fixed in `scripts/build-catalogue.mjs`. They match today; if Unsplash changes its featured topics, update the website's list to match.

**Gaps to close:**
- [ ] Unsplash production access: both share one demo key (50 requests an hour), and the website's builder spends about 21 of them every 3 hours. Only the owner can apply, on the Unsplash developer dashboard.
- [ ] Clock or date overlay (Mac: nature-frames#6, web: nature-frames-web#3)
- [ ] Mac: an on-screen Pause / Play button, like the website's (nature-frames#4)
- [ ] Mac: pan wide photos on portrait displays, like the website (nature-frames#5)
- [x] Custom search term as a category: Mac (nature-frames#7); not on the website, see above
- [x] Same category list (they match; see above)
