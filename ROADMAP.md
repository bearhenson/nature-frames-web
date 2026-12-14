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

## Milestone 2: parity with the Mac app (done, December 2026)
Everything the Mac app does that makes sense on a web page. See "Parity" below for what stays different and why.
- [x] Clock in the corner (Time, or Time and date)
- [x] Night mode (web only): dimmer, darker photos at night
- [x] "Right now": photos for the time of day and the season
- [x] Export and import Favorites, to move them to and from the Mac app
- [x] Zen mode: calming photos (six searches), a slower pace with a 4-second cross-fade and gentler drift, and calming sound made in the browser (ocean waves, gentle rain, soft tones) with a volume slider
- [x] Weather in the corner from Open-Meteo (free, no key), with °F / °C in Settings or by clicking the temperature
- [x] Sleep overnight: a black screen and no photos loaded between chosen times; Space or "Show photos anyway" until the morning
- [x] Not for me (👎): hide a photo or a photographer for good, with "Show them again" in Settings
- [x] Edit list: take unused categories off the list, and bring them back
- [x] Click the photo to fade the controls away (a small mouse nudge right after doesn't bring them back)
- [x] ‹ and › buttons at the screen edges
- [x] Where in the world: a small map (OpenStreetMap) and the local time there (time zones looked up by the builder)

## Milestone 3: going properly public
- [ ] Apply to Unsplash for production access (5,000 requests an hour)
- [ ] A custom domain (optional)
- [ ] Share preview image and text for links (Open Graph)

## Ideas
- [x] A "favorites" list kept in the browser, and a Favorites-only slideshow
- [x] Clock or date overlay option
- [ ] More categories, or a custom search term

## 🌍 Feature ideas: what people love about photos, screen savers and our planet
The same list is kept in both repos' `ROADMAP.md`. Ranked roughly by how much joy each adds for the effort. **Both**, **Mac** or **Web** says where it fits. Every idea keeps to the house rules: no per-photo or per-visitor Unsplash requests (the demo key allows 50 an hour, shared by both apps) and no paid APIs called from the public site.

**Wonder: learning about the place**
- [x] **"Where in the world" card** (Both; Mac: nature-frames#9; Web: a street map and the local time there): a small map pin or globe showing where the photo was taken, with the country and the local time there. Uses the location Unsplash already sends; no extra requests.
- [ ] **A sentence about the place** (Both): a short note from Wikipedia about the national park, mountain or city in the photo, on request. Wikipedia's API is free and needs no key.
- [ ] **Your travels this week** (Both): a gentle tally kept on the device ("this week you visited 23 countries and 4 oceans") with a map of the places seen. Nothing leaves the device.

**Calm: the screen-saver feeling**
- [x] **Nature sounds** (Both): done as Zen mode's sound (ocean waves, gentle rain, soft tones), generated as it plays rather than recorded loops. Forest birds and wind are still ideas.
- [ ] **Time of day and seasons** (Both; Web done: nature-frames-web#5; Mac to do): sunrise photos in the morning, starry skies and the Moon at night, autumn leaves in October and snow in December. Built from search words the apps already use, so no extra requests.
- [ ] **Night mode** (Both; Web done: nature-frames-web#4; Mac has "Sleep overnight" instead, to do): after a chosen hour, dim the photos and pick darker scenes, for a bedside photo frame or an iPad on the kitchen counter.
- [ ] **Smart drift** (Mac; in progress: nature-frames#8): drift and zoom toward the subject (the bird, the peak) using Apple's on-device Vision, instead of a random point.

**Beauty: better ways to see the photos**
- [ ] **Colour moods** (Both): pick a mood such as "blues and greens" or "golden hour", using the colour Unsplash sends with each photo, from photos already fetched.
- [ ] **Unsplash collections as categories** (Both): curated sets such as "Earth from above" or "National parks". One request per 30 photos, like the categories today.
- [ ] **One panorama across every display** (Mac; in progress: nature-frames#10): a wide photo spread across two or three screens side by side.
- [ ] **Photographer spotlight** (Both): now and then, a run of photos from one photographer, with a short "about the photographer" credit, to honour the people behind the photos.

**Sharing and keeping**
- [x] **Favorites between the Mac and the web** (Both; nature-frames#11 and nature-frames-web#6): export your Favorites as a file or a link, and import them on the other version. No account needed.
- [ ] **Photo of the day as the desktop wallpaper** (Mac), and as a share card (Web).
- [ ] **Describe the photo** (Both): read Unsplash's own short description of the photo aloud with VoiceOver, and show it on request, for accessibility.

**Our planet**
- [ ] **Earth today** (Both): NASA's daily full-disc photo of Earth from space (the EPIC camera) as a category. NASA's API is free; the website's builder would fetch it once a day.
- [ ] **Protect what you see** (Both): an optional link under a national park or reserve photo to the group that looks after it. No tracking and no ads.

## ↔️ Parity: Mac app and website
The same section is kept in both repos' `ROADMAP.md` (`bearhenson/nature-frames` and `bearhenson/nature-frames-web`). Update both when a gap closes.

**Shared already:** the same 21 categories (Unsplash's featured topics plus a few extras and NASA), mixed in a shuffled turn; the same transitions, filters and time-on-photo steps; credit with photographer, photo, category and Google Maps links; where in the world (a small map and the local time there); ← → and ‹ › through the last 12 photos; Space or an on-screen button to pause; click the photo to fade the controls; ♥ Favorites (double-click, ♥ button or L; a Favorites category) with Export and Import between them; 👎 Not for me (hide a photo or a photographer) with Show them again; Edit list to take categories off; Zen mode (the same six calming searches, 30-second minimum, 4-second cross-fade, and the same generated ocean, rain and soft-tone sounds); weather from Open-Meteo with °F / °C by clicking; sleep overnight; a clock; download with a Markdown credits note; an offline fallback of the last 100 photos.

**Different on purpose:**
- Mac only, because a web page can't: starts when the Mac is idle, "Play for" hand-over to the screen saver, the menu-bar button, one photo per display or one panorama across them, and smart drift toward the subject (Apple's Vision on the Mac). The Mac's map is Apple's satellite map; the web's is OpenStreetMap.
- Mac only, because of cost on a public site: best-guess locations (they spend the owner's Anthropic credit) and your own search categories (each visitor's searches would need their own Unsplash requests).
- Web only: touch gestures, Home Screen app, full screen with F, keep-the-screen-awake timer, Night mode, and "Right now" (time of day and season).
- Favorites and hidden photos are kept per device (the Mac app, and each browser), not synced; Favorites move with Export and Import.
- The Mac reads Unsplash's featured topics live (refreshed weekly); the website's list is fixed in `scripts/build-catalogue.mjs`. They match today; if Unsplash changes its featured topics, update the website's list to match.

**Gaps to close:**
- [ ] Unsplash production access: both share one demo key (50 requests an hour), and the website's builder spends about 25 of them every 3 hours. Only the owner can apply, on the Unsplash developer dashboard.
- [x] Clock or date overlay (Mac: nature-frames#6, web: nature-frames-web#3)
- [x] Web: Zen mode, weather, sleep overnight, 👎 Not for me, Edit list, click to fade, ‹ › buttons, where in the world (December 2026)
- [ ] Mac: Night mode and "Right now" (time of day and season), like the website
- [x] Mac: an on-screen Pause / Play button, like the website's (nature-frames#4)
- [x] Mac: pan wide photos on portrait displays, like the website (nature-frames#5)
- [x] Custom search term as a category: Mac (nature-frames#7); not on the website, see above
- [x] Same category list (they match; see above)
