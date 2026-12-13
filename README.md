# Nature Frames · Web

**The website version of [Nature Frames](https://github.com/bearhenson/nature-frames).** Anyone with the link gets a full-screen slideshow of inspiring photos from [Unsplash](https://unsplash.com/?utm_source=nature_frames&utm_medium=referral), in the categories they love. Nothing to install, and it works on phones too.

**Open it:** https://bearhenson.github.io/nature-frames-web/

The Mac app opens on its own when the Mac is idle. This web version is a page you open whenever you want it: on a spare screen, a TV, or a tablet on a stand.

## Features

### The slideshow
- Photos fill the screen with a slow drift and a transition between photos. On a tall screen (a phone or iPad in portrait), wide photos **pan slowly across** instead, so you see the whole scene.
- The first photo appears in about a second, and the next one loads in the background while the current one shows, so each change is instant. Images come in modern formats (AVIF or WebP) at standard sizes for speed.
- **Categories mix**: choose several and they take turns, in a shuffled order.
- Each new photo shows a short credit: the category, the photo's title, "Photo by … on Unsplash" with links, and **where it was taken** with a link to Google Maps (when the photographer gave a location). Then the credit fades and the photo has the screen to itself.
- **Full screen** with the ⤢ button or the **F** key. **Esc** leaves full screen.
- Moving the mouse (or tapping) shows the controls and link buttons for a few seconds: **More by** the photographer, **This photo & related images**, and **More … photos** in the same category. Links open in a new tab, so the slideshow keeps playing.
- **Keeps the screen awake** for as long as you choose after your last mouse move or tap (5 minutes to 4 hours, or while the page is open), then lets it sleep as usual. Uses the browser's Screen Wake Lock, where available.

### iPhone, iPad and Mac
- Works in portrait and landscape on iPhone, iPad and Mac. Turning the device adjusts the current photo; text and buttons stay clear of the notch, rounded corners and home bar, and Settings fits small screens.
- **Full screen on iPhone and iPad:** open the site from your Home Screen (Share ⬆︎ → **Add to Home Screen**, then tap the new icon). It fills the whole screen like an app, and every control fades away with the rest of the interface. On iPhone and iPad the ⤢ button explains this. On iPad it also offers Safari's own full screen, but Safari then keeps its own ✕ on screen, which web pages can't hide. Opened from the Home Screen, the ⤢ button isn't shown, since it's already full screen.
- Touch screens get bigger buttons, and a short guide to the gestures on the first visit.

### Touch (iPhone and iPad)
- **Swipe left**: next photo. **Swipe right**: previous photo. The photo follows your finger, and the next or previous one slides in beside it, as in the Photos app. Let go partway to stay on the current photo; a quick flick is enough.
- **Tap**: show or hide the options: a **Pause** button in the middle, the credit and links, Settings, download and ♥.
- **Double-tap**: add the photo to **Favorites** (a heart pops where you tapped).
- **Press and hold**: open Settings.

### Keyboard and mouse
- **←** and **→**: previous and next photo (← goes back through the last 12).
- **Space**: pause or play. **Double-click**: add the photo to Favorites. **L**: add the photo to Favorites, or remove it.
- **F**: full screen. **Esc**: leave full screen, or close Settings.

### Pause and play
- Tap the photo (or press **Space** on a Mac) and choose **Pause** in the middle of the screen. The photo stops moving, and the options **stay on screen** while paused; you can still swipe or use ← → to look around.
- Choose **Play** (the same button): the slideshow carries on and everything fades away.

### Favorites (♥)
- **Double-tap** a photo (or **double-click** on a Mac) to add it to your **Favorites**; a heart pops where you tapped.
- The **♥ button** (below the ⤓ download button) adds the photo on screen too; it fills in red. Press it again to remove the photo. On a keyboard, **L** does the same.
- In Settings, **♥ Favorites** is the first category, with the number of photos you've saved. Tick it alone for a **Favorites-only slideshow**, or with other categories to mix your favorites in.
- Each favorite keeps its credit, location and links, and the credit reads "♥ Favorites · Nature" (or whichever category it came from).
- Favorites are saved in this browser (up to 1,000), like your settings, so each device keeps its own list.
- **Move them between devices and the Mac app:** in Settings, **Export ♥ Favorites** downloads *Nature Frames Favorites.json*; **Import ♥ Favorites…** adds the photos from such a file, made by another browser or by the Mac app (Settings › Export ♥ Favorites there). Only photos you don't have yet are added, so importing twice is harmless.

### Download
- The ⤓ button (below the ⚙︎ gear) downloads the full-size photo through **Unsplash's own download link**, which credits the photographer.
- It also offers a **credits note** (Markdown): the photo's title, the Unsplash credit, and links to the photo and related images, the photographer, more in the same category, where it was taken, and the Unsplash License.

### Settings (the ⚙︎ gear)
Saved in each visitor's own browser. The first visit opens Settings so you can pick categories.
- **Time on each photo**: 10, 15 or 20 seconds, then every 30 seconds up to 5 minutes, every minute up to 10, and every 5 minutes up to 30.
- **Keep the screen awake**: as above.
- **Categories**: Nature, Travel, Animals, **NASA** (NASA's own Unsplash account), Wallpapers, Architecture, Street Photography, People, Film, Textures and more. None checked shows them all.
- **🕰 Right now** (a category): photos that suit the moment: **sunrise** early in the morning (5 to 9), **sunset** in the evening (5 PM to 9 PM), **the night sky** at night, and **the season** the rest of the day (spring blossom, summer, autumn leaves, winter snow; flipped for visitors south of the equator, judged by their time zone). Tick it alone or mix it with others. Its photos come from seven extra searches in the photo list; each builder run refreshes two of them in turn, so it costs only about two more API requests every 3 hours.
- **Transition**: Cross-fade, Fade to Black, Slide, Push or Zoom.
- **Filter**: Original, Ansel Adams, Sepia, Moody, Faded Film or Vintage.
- **Clock**: Off, Time, or Time and date, shown small in the bottom-right corner (top-left on phones in portrait). It follows the device's 12- or 24-hour setting.
- **Night mode**: Off, from 9 PM to 7 AM, 10 PM to 6 AM, 11 PM to 7 AM, or Always. During those hours the photos **dim** and **darker scenes** are picked (by each photo's main colour), so a phone, iPad or laptop can sit by the bed or in the kitchen as a photo frame. The credit and buttons dim too.

### Offline
- The page keeps the last 100 photos shown on each device. If the connection drops, the slideshow carries on with them.

### Differences from the Mac app
- It doesn't start on its own when the computer is idle; browsers can't do that.
- No best-guess locations for photos without one: on a public site that would spend the owner's Anthropic credit.
- Download goes through Unsplash's download link instead of saving to a folder.
- Favorites are kept separately in each browser and in the Mac app, but move between them with Export and Import.

## How it works
Visitors never call the Unsplash API and the access key never reaches a browser.
1. Every 3 hours a GitHub Action ([`.github/workflows/publish.yml`](.github/workflows/publish.yml)) runs [`scripts/build-catalogue.mjs`](scripts/build-catalogue.mjs). It fetches 30 fresh photos per category (one request each, about 21 in all), plus two of the seven "Right now" searches in turn and merges them with the list already on the site, keeping up to 120 per category.
2. The Action publishes `site/` plus that list (`data/catalogue.json`) to GitHub Pages.
3. The page reads the list and loads the images straight from Unsplash (hotlinked, as Unsplash asks), which doesn't count against the API limit. So any number of visitors costs no API requests.

The access key is stored as the repository secret `UNSPLASH_ACCESS_KEY`.

## Run it locally
```bash
cp .env.example .env          # then paste your Unsplash access key into .env
CATEGORIES=nature,nasa node scripts/build-catalogue.mjs   # a small photo list (3 requests)
python3 -m http.server 8417 --directory site
```
Then open http://localhost:8417. Leave out `CATEGORIES` to fetch every category (about 21 requests).

## About the Unsplash limit
The key is a "demo" key: 50 API requests an hour, shared with the Mac app if it uses the same key. Each refresh uses about 23, and the builder stops early when fewer than 8 are left, keeping the photos it already has. For a public site Unsplash expects **production access** (free, 5,000 requests an hour): apply from the app's page at [unsplash.com/oauth/applications](https://unsplash.com/oauth/applications).

## Credits
Photos by their photographers on [Unsplash](https://unsplash.com/?utm_source=nature_frames&utm_medium=referral), under the [Unsplash License](https://unsplash.com/license?utm_source=nature_frames&utm_medium=referral). Every photo shows its photographer's name with a link to their profile.
