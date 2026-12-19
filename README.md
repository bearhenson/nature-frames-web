![Pale Blue logo: a pale blue dot in a band of sunlight](https://raw.githubusercontent.com/bearhenson/pale-blue-web/main/brand/pale-blue-mark.png)

# Pale Blue · Web

*The whole world, slowly.* Pale Blue was called **Nature Frames** until December 2026; the Mac app is [Pale Blue](https://github.com/bearhenson/pale-blue). The logo and how to use it: [BRAND.md](BRAND.md).

**The website version of [Pale Blue](https://github.com/bearhenson/pale-blue).** Anyone with the link gets a full-screen slideshow of inspiring photos from [Unsplash](https://unsplash.com/?utm_source=nature_frames&utm_medium=referral), in the categories they love. Nothing to install, and it works on phones too.

**Open it:** https://bearhenson.github.io/pale-blue-web/

Tick **[Zen mode](#zen-mode)** in Settings for calming photos at a slower pace, with soothing sound.

The Mac app opens on its own when the Mac is idle. This web version is a page you open whenever you want it: on a spare screen, a TV, or a tablet on a stand.

## Features

### The slideshow
- Photos fill the screen with a slow drift and a transition between photos. On a tall screen (a phone or iPad in portrait), wide photos **pan slowly across** instead, so you see the whole scene.
- The first photo appears in about a second, and the next one loads in the background while the current one shows, so each change is instant. Images come in modern formats (AVIF or WebP) at standard sizes for speed.
- **Categories mix**: choose several and they take turns, in a shuffled order.
- Each new photo shows a short credit: the category, the photo's title, "Photo by … on Unsplash" with links, and **where it was taken** with a link to Google Maps (when the photographer gave a location). Then the credit fades and the photo has the screen to itself.
- **Where in the world.** When the photo has a map position (most located photos do), a small **map** with a red pin sits under the place name, with the **local time there**, such as "3:12 PM there · 6 hours ahead". Click the map to open Google Maps. The map is from [OpenStreetMap](https://www.openstreetmap.org/copyright); the time zone comes with the photo list (the builder looks it up once per photo, free, with [Open-Meteo](https://open-meteo.com/)). Neither uses Unsplash requests.
- **Weather in the corner**, if you like (Settings › Weather, off at first): type your town or city and the weather now (such as "☁️ 48°F Drizzle") shows in the bottom-right corner, above the clock (when the screen is upright, the photo's credit sits just above them). Hover to see which place it's for. **Click or tap it to open the full forecast for that place on [AccuWeather](https://www.accuweather.com/)** in a new tab (on a phone, including Android, it opens in the browser), much as the Mac app opens the Weather app. The weather comes from [Open-Meteo](https://open-meteo.com/), free and with no key or account, so it never touches the Unsplash limit; each browser checks it at most every 30 minutes, and not while asleep. Only the place you type is sent, to find it on the map.
- **The date, time and weather can fade away**, if you like (Settings › Screen › Fade the date, time and weather, off at first): tick **Fade away after** and type how many seconds, such as 10. They show with each new photo, and whenever you move the mouse or tap, then fade slowly so the photo fills the screen. Untick it to keep them on.
- **Sleeps overnight**, if you like (Settings › Sleep overnight, off at first): between the times you choose (10:00 PM to 7:00 AM at first), the photo fades to black, the controls, clock and weather go away, and no photos load. In the morning a fresh photo fades in by itself. Move the mouse (or tap) to see when it wakes, with a **Show photos anyway** button; **Space** does the same, until the morning.
- **Full screen** with the ⤢ button or the **F** key. **Esc** leaves full screen.
- Moving the mouse (or tapping) shows the controls and link buttons for a few seconds: **More by** the photographer, **This photo & related images**, and **More … photos** in the same category. Links open in a new tab, so the slideshow keeps playing.
- **Click the photo** to hide the controls straight away: the credit, links and buttons fade a little faster than on their own. A small nudge of the mouse right after doesn't bring them back; a real move or another click does.
- **‹ and ›** sit either side of the Pause button in the middle of the screen, and show with the other controls: previous and next photo. ‹ is dimmed when there's no earlier photo to go back to.
- **Keeps the screen awake** for as long as you choose after your last mouse move or tap (5 minutes to 4 hours, or while the page is open), then lets it sleep as usual. Uses the browser's Screen Wake Lock, where available.

### iPhone, iPad and Mac
- Works in portrait and landscape on iPhone, iPad and Mac. Turning the device adjusts the current photo; text and buttons stay clear of the notch, rounded corners and home bar, and Settings fits small screens.
- **Full screen on iPhone and iPad:** open the site from your Home Screen (Share ⬆︎ → **Add to Home Screen**, then tap the new icon). It fills the whole screen like an app, and every control fades away with the rest of the interface. On iPhone and iPad the ⤢ button explains this. On iPad it also offers Safari's own full screen, but Safari then keeps its own ✕ on screen, which web pages can't hide. Opened from the Home Screen, the ⤢ button isn't shown, since it's already full screen.
- Touch screens get bigger buttons, and a short guide to the gestures on the first visit.

### Touch (iPhone and iPad)
- **Swipe left**: next photo. **Swipe right**: previous photo. The photo follows your finger, and the next or previous one slides in beside it, as in the Photos app. Let go partway to stay on the current photo; a quick flick is enough.
- **Tap**: show or hide the options: a **Pause** button in the middle with ‹ › beside it, the credit and links, Settings, download, ♥ and 👎.
- **Double-tap**: add the photo to **Favorites** (a heart pops where you tapped).
- **Press and hold**: open Settings.

### Keyboard and mouse
- **← and →** (or the **‹ ›** buttons beside Pause): previous and next photo (← goes back through the last 12).
- **Space**: pause or play. **Double-click**: add the photo to Favorites. **L**: add the photo to Favorites, or remove it.
- **F**: full screen. **Esc**: leave full screen, or close Settings.
- **Click the photo**: hide the controls (or show them).

### Zen mode
- **A calmer slideshow, chosen from the research on what soothes people** (Settings › Zen mode, off at first). Tick it and the slideshow switches straight away to:
  - **Calming photos**: calm lakes, misty forests, ocean shores, waterfalls, green meadows and mountain valleys. Scenes with water, greenery and wide views are the ones studies find most restful. Photos that are very dark or a loud red or magenta on average are skipped, using the colour Unsplash already sends. These six take the place of your chosen categories while Zen mode is on, and the credit reads "Zen · Calm lake" and so on.
  - **A slower pace**: each photo stays at least 30 seconds, always with a slow 4-second cross-fade and a gentler drift.
  - **Calming sound**, if you like (Settings › Sound, which can also play outside Zen mode): **Ocean waves** (at first), **Gentle rain**, **Birdsong**, **Soft tones** or **Lo-fi beats**, or **No sound**, with a volume slider. The waves roll in about six times a minute, the pace of slow, calming breathing; the soft tones are a few slow notes over a low drone that swells and fades at that same pace. Birdsong is birds calling every few seconds, near and far (chirps, whistles and trills), over a soft breeze. Lo-fi beats is a slow, lazy beat with warm electric-piano chords, a round bass and a little vinyl crackle. All of them are composed by the page as it plays, the same as the Mac app's. The sound fades in gently and stays quiet while the slideshow sleeps overnight.
- **The sound is made in your browser as it plays**, the same sounds as the Mac app, so there are no recordings or music to license and nothing is downloaded or streamed. Browsers only start sound after a click, tap or key, so when the page opens in Zen mode a note says "click for sound" (or "tap for sound").
- On iPhone and iPad, the ring/silent switch mutes web sound: turn it to ring to hear it.
- **Why these choices?** The research behind each one, in plain language with sources, is in the Mac app's [Zen mode: what the research says calms us](https://github.com/bearhenson/pale-blue/blob/main/docs/zen-mode-research.md).
- Its photos come from six extra searches in the photo list; each builder run refreshes two of them in turn (about two more Unsplash requests every 3 hours).

### Not for me (👎)
- **The 👎 button** (below ♥) is the opposite of ♥. Click or tap it and two choices appear beside it: **Hide this photo**, or **Hide all by** the photographer. Pick one and the slideshow moves straight on to the next photo.
- Hidden photos and photographers never come back: not in any category, not offline, not in Favorites (hiding a favorite also takes it out of Favorites), and not when going back with ←.
- Only the photo's ID or the photographer's username (and a name to show in Settings) is kept, in this browser. It costs no Unsplash requests.
- Changed your mind? Settings › **Hidden with 👎** shows how many photos and photographers are hidden (hover to see the names), with a **Show them again** button.

### Pause and play
- Tap the photo (or press **Space** on a Mac) and choose **Pause** in the middle of the screen. A **❚❚ Paused** badge pops up above the button, and a small **Paused** pill stays in the top-left corner for as long as it's paused, as in the Mac app. The photo stops moving; the options fade away like any other time once you stop moving the mouse or tapping, and the pill shows it's still paused. You can still swipe or use ← → to look around.
- Choose **Play** (the same button): a **▶ Playing** badge shows, the slideshow carries on and everything fades away.
- **While it plays, a thin ring around the Pause button fills up** until the next photo, so it's plain the slideshow is moving on. The ring goes away while paused.

### Favorites (♥)
- **Double-tap** a photo (or **double-click** on a Mac) to add it to your **Favorites**; a heart pops where you tapped.
- The **♥ button** (below the ⤓ download button) adds the photo on screen too; it fills in red. Press it again to remove the photo. On a keyboard, **L** does the same.
- In Settings, **♥ Favorites** is the first category, with the number of photos you've saved. Tick it alone for a **Favorites-only slideshow**, or with other categories to mix your favorites in.
- Each favorite keeps its credit, location and links, and the credit reads "♥ Favorites · Nature" (or whichever category it came from).
- Favorites are saved in this browser (up to 1,000), like your settings, so each device keeps its own list.
- **Move them between devices and the Mac app:** in Settings, **Export ♥ Favorites** downloads *Pale Blue Favorites.json*; **Import ♥ Favorites…** adds the photos from such a file, made by another browser or by the Mac app (Settings › Export ♥ Favorites there). Only photos you don't have yet are added, so importing twice is harmless.

### Download
- The ⤓ button (below the ⚙︎ gear) downloads the full-size photo through **Unsplash's own download link**, which credits the photographer. It also **reports the download to Unsplash** through the search Worker (the photo's `download_location`, as Unsplash's guidelines ask), so it counts for the photographer: one Unsplash request per download.
- It also offers a **credits note** (Markdown): the photo's title, the Unsplash credit, and links to the photo and related images, the photographer, more in the same category, where it was taken, and the Unsplash License.

### Settings (the ⚙︎ gear)
Saved in each visitor's own browser. The first visit opens Settings so you can pick categories.

Settings has five tabs, so each part fits on a small screen: **Photos** (categories, time on each photo, transition, filter), **Zen & Sound**, **Screen** (keep awake, clock, weather, fading them, night mode, sleep overnight), **Favorites** (export and import, hidden with 👎) and **About**: why Pale Blue exists (to stir wonder and awe at our planet, so you fall in love with it and go out and experience it fully), how the name comes from Carl Sagan's "pale blue dot" (Voyager 1's 1990 photo of Earth, a speck in a sunbeam), with his words and links to his Pale Blue Dot passage (The Planetary Society) and Voyager's photo (NASA), then the credits. The heading, tabs and **Done** stay put while a tab scrolls. On phones, a setting's name and its menu share one line, and the rows of buttons (Transition, Filter, Clock, Weather) become one-line menus. Tested first on an iPad mini in landscape and an iPhone mini in portrait.

- **Zen mode**: tick it for calming photos at a slower pace. See [Zen mode](#zen-mode).
- **Sound**: Zen mode's calming sounds (ocean waves, gentle rain, birdsong, soft tones, lo-fi beats, or no sound) and their volume. They play in Zen mode; tick **Play it outside Zen mode too** to hear them with any categories.
- **Time on each photo**: 10, 15 or 20 seconds, then every 30 seconds up to 5 minutes, every minute up to 10, and every 5 minutes up to 30.
- **Keep the screen awake**: as above.
- **Categories**: folded to one line that says what's chosen (such as "♥ Favorites, Nature and 2 more"), so Settings stays short; tap it to open the list (it's open on the first visit, and **Edit list** opens it too). Nature, Travel, Animals, **NASA (NASA sites)** (NASA's own imagery, straight from NASA: see [NASA](#nasa); Edit list can't remove it), **NASA (Unsplash)** (NASA's Unsplash account), Wallpapers, Architecture, Street Photography, People, Film, Textures and more. None checked shows them all.
- **Your own categories**: type any word below the categories, such as *lighthouses* or *foxes*, and press **Add** (or Return). It's ticked straight away and mixes in like any other category, with photos found on Unsplash for those words. The last 8 you added stay in the list (with a 🔍) to tick or untick later, shown with capitals like the other categories (*lighthouses* shows as Lighthouses), however you typed them. Each one's photos are kept in your browser and topped up every 6 hours while it's ticked. If Unsplash is busy when you add a word (its hourly limit), the word stays ticked, a short note says it's still finding photos, and it tries again every 5 minutes; your other categories (or all of them, if none else is ticked) show until then. See [Your own categories](#your-own-categories-the-search-worker) for how the search works.
- **Fewer categories to choose from**: click **Edit list** beside Categories, then the red ⊖ next to any category you never use. It leaves the list (and stops showing, if it was ticked), and stays gone next time. **Bring back … removed** puts the built-in categories back; your own searches can be added again by typing them. ♥ Favorites always stays. Click **Done editing** to tick boxes again.
- **🕰 Right now** (a category): photos that suit the moment: **sunrise** early in the morning (5 to 9), **sunset** in the evening (5 PM to 9 PM), **the night sky** at night, and **the season** the rest of the day (spring blossom, summer, autumn leaves, winter snow; flipped for visitors south of the equator, judged by their time zone). Tick it alone or mix it with others. Its photos come from seven extra searches in the photo list; each builder run refreshes two of them in turn, so it costs only about two more API requests every 3 hours.
- **Transition**: Cross-fade, Fade to Black, Slide, Push or Zoom.
- **Filter**: Original, Ansel Adams, Sepia, Moody, Faded Film or Vintage.
- **Clock**: Off, Time, or Time and date, shown small in the bottom-right corner. It follows the device's 12- or 24-hour setting.
- **Hidden with 👎**: how many photos and photographers you've hidden, with **Show them again**. See [Not for me](#not-for-me-).
- **Weather**: **Off**, **Temperature** (such as "48°F"), or **Temperature and sky** (such as "48°F Drizzle"). Type a town or city (add the state or country after a comma to pick between places with the same name, such as *Portland, Maine*) and press **Show**. Beside it, **°F / °C** picks the unit (at first, whichever your device's region uses).
- **Fade the date, time and weather**: tick **Fade away after** and type the seconds (1 to 600, 10 at first) the clock and weather stay with each new photo before they fade. Typing a number ticks it. Unticked, they stay on.
- **Sleep overnight**: tick **Black screen from** and pick the times (10:00 PM to 7:00 AM at first). It applies right away.
- **Night mode**: Off, from 9 PM to 7 AM, 10 PM to 6 AM, 11 PM to 7 AM, or Always. During those hours the photos **dim** and **darker scenes** are picked (by each photo's main colour), so a phone, iPad or laptop can sit by the bed or in the kitchen as a photo frame. The credit and buttons dim too.

### Offline
- The page keeps the last 100 photos shown on each device. If the connection drops, the slideshow carries on with them.

### Differences from the Mac app
The website has everything the Mac app has, except what a web page can't do or shouldn't do on a public site:
- **No starting on its own** when the computer is idle, no "Play for" hand-over to the screen saver, and no menu-bar button: browsers can't do those. Open the page when you want it.
- **No best-guess locations** for photos without one: on a public site every visitor's click would spend the owner's Anthropic credit.
- **No panorama across several displays**: a web page lives in one window on one screen.
- **No smart drift** toward the photo's subject: the Mac finds it with Apple's Vision on the Mac itself; a browser has no such built-in tool, so the drift goes toward a random point.
- **The map is a street map** (OpenStreetMap) rather than Apple's satellite map, which only Mac apps can use.
- **Download** goes through Unsplash's download link instead of saving to a folder.
- **Favorites and 👎 hidden photos** are kept separately in each browser and in the Mac app. Favorites move between them with Export and Import.
- **Web only:** touch gestures, the Home Screen app, full screen with F, the keep-the-screen-awake timer, and Night mode.

## NASA
The **NASA (NASA sites)** category shows NASA's own pictures, the same three sources as the Mac app: the **Astronomy Picture of the Day** (a random mix from its archive; videos skipped), **the whole Earth today** from the EPIC camera on DSCOVR (shown whole on black, not cropped), and **NASA's image library** (Hubble, Webb, Mars, Saturn, the Sun and more). Each is credited the way NASA asks ("Image: NASA/JPL-Caltech · NASA Image Library", or the named owner of an APOD picture). Under the credit, a sentence or two from NASA's own description says what you're looking at, and the links go to the picture's page at NASA, more from the same NASA source, and **Learn more on Wikipedia** (Wikipedia's search, straight to the article when the name matches one). The download button opens NASA's full-size file, and the credits note says when a picture belongs to someone other than NASA. NASA pictures can be Favorites and move to the Mac app with the rest.

The builder fetches them every 3 hours like the rest: three requests a run, none of them Unsplash's. Only the APOD request uses a key, NASA's free key from [api.nasa.gov](https://api.nasa.gov), stored as the repository secret `NASA_API_KEY` (and locally in `.env`); it never goes into the photo list.

## How it works
Visitors never call the Unsplash API and the access key never reaches a browser.
1. Every 3 hours a GitHub Action ([`.github/workflows/publish.yml`](.github/workflows/publish.yml)) runs [`scripts/build-catalogue.mjs`](scripts/build-catalogue.mjs). It fetches 30 fresh photos per category (one Unsplash request each, about 21 in all; NASA (NASA sites) comes from NASA), plus two of the seven "Right now" searches and two of the six Zen mode searches in turn, and merges them with the list already on the site, keeping up to 120 per category. A push to `main` (a code change, such as a merged pull request) only republishes the list already on the site with the new code, with no API requests, so merging several changes in a row doesn't use up the hour's allowance. It also looks up the time zone of each new photo's map position with Open-Meteo (free, no key, not Unsplash), for the "local time there" line.
2. The Action publishes `site/` plus that list (`data/catalogue.json`) to GitHub Pages.
3. The page reads the list and loads the images straight from Unsplash (hotlinked, as Unsplash asks), which doesn't count against the API limit. So any number of visitors costs no API requests; only a download costs one (see the Worker below).
4. The same list also feeds [Photo Match](https://github.com/bearhenson/photo-match), a memory game whose NASA and Zen games use the NASA and Zen mode photos. It only reads the list and loads the images, so it costs no API requests either.

The access key is stored as the repository secret `UNSPLASH_ACCESS_KEY`, and NASA's key as `NASA_API_KEY`.

## Your own categories: the search Worker
A word someone types in Settings can't wait for the 3-hourly list, so it's searched at that moment by a small [Cloudflare Worker](https://developers.cloudflare.com/workers/) ([`worker/search.js`](worker/search.js)): the page asks it for "lighthouses", and it asks Unsplash (`/photos/random?query=lighthouses`, 30 photos) with the key, which lives only in the Worker's own secrets. Photos come back in the same form as the photo list, with time zones from Open-Meteo, and Unsplash+ photos left out. It's free on Cloudflare's free plan.

The same Worker **reports downloads**: when someone presses ⤓, the page asks it (`/download?id=`) to call the photo's `download_location` on Unsplash, which the guidelines require and which needs the key. That's one Unsplash request per download, at most 3 a minute per visitor.

It guards the shared limit of 50 Unsplash requests an hour:
- **Each word is searched at most once every 6 hours**, however many people ask; the answer is kept in Workers KV.
- **It stops searching while fewer than 30 requests are left** in the hour, so the builder and the Mac app keep theirs. Visitors then see "Still finding photos of …", and the page tries again every 5 minutes.
- **Each visitor can start at most 3 new searches a minute**, and only this website (and `localhost`, for testing) may use it.

**Setting it up (once):**
1. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. In this folder, sign in and make the store for kept searches:
   ```bash
   npx wrangler login
   npx wrangler kv namespace create SEARCHES --config worker/wrangler.toml
   ```
   Paste the `id` it prints into [`worker/wrangler.toml`](worker/wrangler.toml), in place of `PASTE-THE-ID-HERE`.
3. Give the Worker the Unsplash key, then publish it:
   ```bash
   npx wrangler secret put UNSPLASH_ACCESS_KEY --config worker/wrangler.toml
   npx wrangler deploy --config worker/wrangler.toml
   ```
   It prints the Worker's address, such as `https://pale-blue-search.<you>.workers.dev`.
4. Put that address in `SEARCH_URL` near the top of [`site/app.js`](site/app.js). Until then the **Add** box stays hidden.

**It's set up** (December 2026): the Worker (`pale-blue-search`, called `nature-frames-search` until the rename) runs on Scott's Cloudflare account at `https://pale-blue-search.bearhenson.workers.dev/`, and that address is in `SEARCH_URL`. The account's workers.dev subdomain is `bearhenson` (renamed in December 2026). If it is ever renamed again in the Cloudflare dashboard, update `SEARCH_URL` to match.

After a change to `worker/search.js`, run the `deploy` line again. (`npx` fetches Cloudflare's `wrangler` tool when it runs; nothing is added to the site.)

## Run it locally
```bash
cp .env.example .env          # then paste your Unsplash access key into .env
CATEGORIES=nature,nasa node scripts/build-catalogue.mjs   # a small photo list (1 Unsplash request, 3 to NASA)
python3 -m http.server 8417 --directory site
```
Then open http://localhost:8417. Leave out `CATEGORIES` to fetch every category (about 25 requests). For a quick test without using any requests, download the live list instead: `curl -o site/data/catalogue.json https://bearhenson.github.io/pale-blue-web/data/catalogue.json`.

## About the Unsplash limit
The key is a "demo" key: 50 API requests an hour, shared with the Mac app if it uses the same key. Each scheduled refresh uses about 25 (a push uses none), and the builder stops early when fewer than 8 are left, keeping the photos it already has. For a public site Unsplash expects **production access** (free, 5,000 requests an hour): apply from the app's page at [unsplash.com/oauth/applications](https://unsplash.com/oauth/applications).

## Credits
Photos by their photographers on [Unsplash](https://unsplash.com/?utm_source=nature_frames&utm_medium=referral), under the [Unsplash License](https://unsplash.com/license?utm_source=nature_frames&utm_medium=referral). Every photo shows its photographer's name with a link to their profile.

Weather and time zones by [Open-Meteo.com](https://open-meteo.com/); the full forecast link goes to [AccuWeather](https://www.accuweather.com/). Maps © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Zen mode's sounds are generated in the browser, so they use no recordings or music by anyone else.
