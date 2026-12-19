// Pale Blue · Web: a full-screen slideshow of Unsplash photos in the
// categories the visitor chooses. The photo list (data/catalogue.json) is
// built every few hours by a GitHub Action; this page never calls the
// Unsplash API and holds no key. Images are hotlinked from Unsplash.
// The visitor's own categories (typed words) are searched by a small
// Cloudflare Worker (worker/search.js), which holds the key instead.

const UTM = "utm_source=nature_frames&utm_medium=referral";
const STORE = "natureframes-web";
const CREDIT_SECONDS = 8;     // how long the credit stays on each new photo
const CONTROLS_SECONDS = matchMedia("(hover: none)").matches ? 5 : 3.5; // after the mouse stops, or a tap
const HISTORY = 12;           // photos ← can go back through
const OFFLINE_KEEP = 100;     // recently shown photos remembered for offline
const FAVORITES_KEEP = 1000;  // favorites kept in this browser
// Your own categories: the search Worker's address ("" hides the Add box),
// how many words stay in the list (as in the Mac app), and how often each
// word's photos are refreshed and how many are kept.
const SEARCH_URL = "https://pale-blue-search.bearhenson.workers.dev/";
const SEARCHES_KEPT = 8;
const SEARCH_REFRESH_HOURS = 6;
const SEARCH_PHOTOS_KEEP = 90;
const SEARCH_RETRY_MINUTES = 5; // while a ticked word is still waiting for photos

// --- Settings (saved in this browser) --------------------------------------

const STEPS = [10, 15, 20, ...range(30, 300, 30), ...range(360, 600, 60), ...range(900, 1800, 300)];
function range(from, to, by) { const r = []; for (let v = from; v <= to; v += by) r.push(v); return r; }

const AWAKE = [
  [5, "5 minutes"], [10, "10 minutes"], [15, "15 minutes"], [20, "20 minutes"], [30, "30 minutes"],
  [45, "45 minutes"], [60, "1 hour"], [120, "2 hours"], [240, "4 hours"], [0, "While this page is open"],
];
const TRANSITIONS = [["crossFade", "Cross-fade"], ["fadeToBlack", "Fade to Black"], ["slide", "Slide"], ["push", "Push"], ["zoom", "Zoom"]];
const FILTERS = {
  original: ["Original", "none"],
  anselAdams: ["Ansel Adams", "grayscale(1) contrast(1.35) brightness(1.04)"],
  sepia: ["Sepia", "sepia(0.85) contrast(1.05)"],
  moody: ["Moody", "contrast(1.18) saturate(0.72) brightness(0.86)"],
  fadedFilm: ["Faded Film", "contrast(0.86) saturate(0.7) brightness(1.07) sepia(0.15)"],
  vintage: ["Vintage", "sepia(0.42) saturate(1.2) contrast(1.08) hue-rotate(-8deg)"],
};

const defaults = {
  seconds: 15, awakeMinutes: 10, topics: ["nature"], transition: "crossFade", filter: "original", clock: "off", night: "off",
  zen: false, zenSound: "ocean", zenVolume: 0.5, soundAlways: false, // soundAlways: the sound plays outside Zen mode too
  weather: "off", weatherPlace: null, fahrenheit: null,
  cornerFade: false, cornerSeconds: 10, // fade the clock and weather this many seconds after each new photo
  sleep: false, sleepFrom: "22:00", sleepTo: "07:00",
  removed: [],
  searches: [], // your own categories, most recent first ("lighthouses")
};
const firstVisit = !localStorage.getItem(STORE);
const settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || "{}") };
// NASA's own pictures always stay on the list (Edit list can't remove them).
const PERMANENT = ["favorites", "nasa"];
settings.removed = (settings.removed || []).filter((s) => !PERMANENT.includes(s));
function saveSettings() { localStorage.setItem(STORE, JSON.stringify(settings)); }

function durationTitle(s) {
  if (s < 60) return `${s} seconds`;
  const m = Math.floor(s / 60);
  if (s % 60 === 0) return m === 1 ? "1 minute" : `${m} minutes`;
  return `${m}½ minutes`;
}
function nearestStep(s) {
  let best = 0;
  STEPS.forEach((v, i) => { if (Math.abs(v - s) < Math.abs(STEPS[best] - s)) best = i; });
  return best;
}

// --- Photo list -------------------------------------------------------------

let catalogue = { categories: [], photos: {} };
let offline = false;

async function loadCatalogue() {
  try {
    const r = await fetch("data/catalogue.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    catalogue = await r.json();
  } catch {
    // Offline (or the list is missing): replay photos shown before on this device.
    const recent = JSON.parse(localStorage.getItem(STORE + "-recent") || "[]");
    offline = true;
    catalogue = { categories: [{ slug: "recent", title: "Seen recently" }], photos: { recent } };
  }
}

// --- Favorites (♥), kept in this browser ----------------------------------
// Each favorite keeps the photo's details, so the Favorites slideshow works
// whatever the current photo list holds. "from" is the photo's own category.

const FAVORITES = STORE + "-favorites";
let favorites = [];
try { favorites = JSON.parse(localStorage.getItem(FAVORITES) || "[]"); } catch { favorites = []; }
function saveFavorites() {
  try { localStorage.setItem(FAVORITES, JSON.stringify(favorites.slice(0, FAVORITES_KEEP))); } catch { /* storage full */ }
}
function isFavorite(photo) { return favorites.some((p) => p.id === photo.id); }
// The category a photo really belongs to (a favorite remembers its own).
function homeSlug(photo, slug) { return slug === "favorites" ? photo.from : slug; }

// Favorites shows as the first category in Settings.
function addFavoritesCategory() {
  catalogue.categories = [{ slug: "favorites", title: "Favorites" }, ...catalogue.categories.filter((c) => c.slug !== "favorites")];
  catalogue.photos.favorites = favorites;
}

// --- Your own categories (Settings › Add) ----------------------------------
// Any words, such as "lighthouses", searched on Unsplash like the other
// categories (through the search Worker) and chosen as "search:<words>".
// The last 8 stay in the list with a 🔍, as in the Mac app. Each word's
// photos are kept in this browser and refreshed every 6 hours while chosen.

const SEARCH_PREFIX = "search:";
const SEARCH_STORE = STORE + "-searches";
let searchPhotos = {};
try { searchPhotos = JSON.parse(localStorage.getItem(SEARCH_STORE) || "{}"); } catch { searchPhotos = {}; }
function saveSearchPhotos() {
  for (const w of Object.keys(searchPhotos)) if (!settings.searches.includes(w)) delete searchPhotos[w];
  try { localStorage.setItem(SEARCH_STORE, JSON.stringify(searchPhotos)); } catch { /* storage full */ }
}
const searchSlug = (words) => SEARCH_PREFIX + words;
const searchWords = (slug) => (slug?.startsWith(SEARCH_PREFIX) ? slug.slice(SEARCH_PREFIX.length) : null);
/** "misty forests" -> "Misty Forests"; saved and searched in lowercase. */
function titleCase(words) { return words.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "); }
/** What was typed, as it's saved: lowercase, single spaces, 40 letters at most. */
function cleanWords(text) { return text.toLowerCase().split(/\s+/).filter(Boolean).join(" ").slice(0, 40).trim(); }

/** The searches as categories, just after ♥ Favorites. */
function addSearchCategories() {
  const others = catalogue.categories.filter((c) => !c.search);
  const searches = settings.searches.map((w) => ({ slug: searchSlug(w), title: titleCase(w), query: w, search: true }));
  const at = others[0]?.slug === "favorites" ? 1 : 0;
  catalogue.categories = [...others.slice(0, at), ...searches, ...others.slice(at)];
  for (const k of Object.keys(catalogue.photos)) if (k.startsWith(SEARCH_PREFIX)) delete catalogue.photos[k];
  for (const w of settings.searches) catalogue.photos[searchSlug(w)] = searchPhotos[w]?.photos ?? [];
}

/** Fetches fresh photos for the words, merged with those kept (newest first).
 *  Returns "ok", "none" (nothing found), "busy" or "failed". */
async function fetchSearch(words) {
  if (!SEARCH_URL) return "failed";
  try {
    const r = await fetch(`${SEARCH_URL}?${new URLSearchParams({ q: words })}`);
    if (r.status === 429) return "busy";
    if (!r.ok) return "failed";
    const fresh = (await r.json()).photos ?? [];
    const seen = new Set(fresh.map((p) => p.id));
    const old = searchPhotos[words]?.photos ?? [];
    const photos = [...fresh, ...old.filter((p) => !seen.has(p.id))].slice(0, SEARCH_PHOTOS_KEEP);
    // "none": Unsplash has nothing for these words; don't ask again for 6 hours.
    searchPhotos[words] = { at: Date.now(), photos, ...(!photos.length && { none: true }) };
    saveSearchPhotos();
    catalogue.photos[searchSlug(words)] = searchPhotos[words].photos;
    delete feed.decks[searchSlug(words)]; // deal the new photos
    return searchPhotos[words].photos.length ? "ok" : "none";
  } catch {
    return "failed";
  }
}

/** Ticked words still waiting for photos: Unsplash was busy (its hourly
 *  allowance used up) or the connection dropped when they were added. */
function waitingSearches() {
  return settings.searches.filter((w) => settings.topics.includes(searchSlug(w))
    && !searchPhotos[w]?.photos?.length && !searchPhotos[w]?.none);
}

/** Chosen searches with no photos yet, or none for 6 hours: fetch them.
 *  Words still waiting are tried again every 5 minutes. */
let searchRetry = null;
async function refreshSearches() {
  clearTimeout(searchRetry);
  if (!SEARCH_URL || offline) return;
  for (const w of settings.searches) {
    if (!settings.topics.includes(searchSlug(w))) continue;
    const kept = searchPhotos[w];
    const fresh = Date.now() - (kept?.at ?? 0) < SEARCH_REFRESH_HOURS * 3600e3;
    if (fresh && (kept.photos?.length || kept.none)) continue;
    const had = !!catalogue.photos[searchSlug(w)]?.length;
    const result = await fetchSearch(w);
    if (result === "ok" && !had) { topicsChanged(); if ($("search-note").textContent.includes(titleCase(w))) $("search-note").textContent = ""; }
  }
  if (waitingSearches().length) searchRetry = setTimeout(refreshSearches, SEARCH_RETRY_MINUTES * 60e3);
}

/** Says on screen which ticked words are still waiting, so the photos from
 *  other categories in the meantime don't look like a mistake. */
function sayWaiting() {
  const waiting = waitingSearches();
  if (!waiting.length || settings.zen || sleeping) return;
  const names = waiting.map((w) => `“${escapeHTML(titleCase(w))}”`).join(" and ");
  note(`Still finding photos of ${names}: Unsplash is busy, so it tries again every few minutes. Other photos until then.`, 8);
}

/** Adds the typed words as a category, ticked, and shows photos for it as
 *  soon as they arrive. The last 8 searches stay in the list. */
async function addSearch(text) {
  const words = cleanWords(text);
  if (!words) return;
  settings.searches = [words, ...settings.searches.filter((w) => w !== words)].slice(0, SEARCHES_KEPT);
  const slug = searchSlug(words);
  // A search dropped from the list is no longer chosen either.
  settings.topics = [...settings.topics.filter((s) => s !== slug && (!searchWords(s) || settings.searches.includes(searchWords(s)))), slug];
  saveSettings();
  saveSearchPhotos();
  addSearchCategories();
  buildTopics();
  topicsChanged();
  const name = `“${titleCase(words)}”`;
  if (catalogue.photos[slug].length && Date.now() - (searchPhotos[words]?.at ?? 0) < SEARCH_REFRESH_HOURS * 3600e3) return;
  $("search-note").textContent = `Finding photos of ${name}…`;
  const result = await fetchSearch(words);
  $("search-note").textContent = {
    ok: "",
    none: `Unsplash has no photos for ${name}. Try other words.`,
    busy: `Unsplash is busy right now (its hourly limit), so photos of ${name} will come in a few minutes. It keeps trying; other photos show until then.`,
    failed: `Couldn't search for ${name} just now. It keeps trying every few minutes.`,
  }[result];
  if (result === "ok") topicsChanged();
  else if (waitingSearches().length) { clearTimeout(searchRetry); searchRetry = setTimeout(refreshSearches, SEARCH_RETRY_MINUTES * 60e3); }
}

function toggleFavorite() {
  if (!current) return;
  const { photo, slug } = current;
  if (isFavorite(photo)) {
    favorites = favorites.filter((p) => p.id !== photo.id);
    note("Removed from Favorites");
  } else {
    const { slug: _recentSlug, from: _from, ...details } = photo;
    const from = slug === "favorites" ? photo.from : slug === "recent" ? photo.slug : slug;
    favorites = [{ ...details, from }, ...favorites];
    note(`Added to Favorites · ${favorites.length} ${favorites.length === 1 ? "photo" : "photos"}`);
  }
  saveFavorites();
  catalogue.photos.favorites = favorites;
  delete feed.decks.favorites; // deal the new list next time
  updateHeart();
  updateFavoritesLabel();
}

// --- Moving Favorites between the website and the Mac app -------------------
// Both read and write the same file ("Pale Blue Favorites.json"): the
// photos' details as kept here, plus the category each came from. Importing
// adds only the photos not already in Favorites.

const FAVORITES_FORMAT = "nature-frames-favorites";

function exportFavorites() {
  if (!favorites.length) return favNote("No Favorites to export yet.");
  const file = {
    format: FAVORITES_FORMAT, version: 1, app: "Pale Blue Web", exported: new Date().toISOString(),
    favorites: favorites.map(({ from, ...p }) => ({ ...p, category: from ?? null })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "Pale Blue Favorites.json" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  favNote(`Exported ${favorites.length} ${favorites.length === 1 ? "photo" : "photos"}. Import the file in the Mac app's Settings.`);
}

async function importFavorites(file) {
  let list;
  try {
    const data = JSON.parse(await file.text());
    if (data?.format !== FAVORITES_FORMAT || !Array.isArray(data.favorites)) throw new Error();
    list = data.favorites;
  } catch {
    return favNote("That isn't a Pale Blue Favorites file.");
  }
  const str = (v) => (typeof v === "string" ? v : null);
  const have = new Set(favorites.map((p) => p.id));
  const added = [];
  for (const p of list) {
    const raw = str(p?.raw), page = str(p?.page), profile = str(p?.profile), id = str(p?.id);
    if (p?.source === "nasa") {
      // NASA's own images: only NASA's servers.
      const ok = [raw, page, profile].every(isNASALink) && id?.startsWith("nasa-") && !have.has(id);
      if (!ok) continue;
      added.push({
        id, title: str(p.title) || "Untitled", color: "#000", w: Number(p.w) || 3, h: Number(p.h) || 2, raw,
        ...(isNASALink(str(p.full)) && { full: p.full }), ...(isNASALink(str(p.fallback)) && { fallback: p.fallback }),
        page, name: str(p.name) || "NASA", username: str(p.username) || "nasa", profile, location: null,
        source: "nasa", kind: str(p.kind) || undefined, via: str(p.via) || "NASA", ...(p.fit === true && { fit: true }),
        ...(str(p.about) && { about: p.about.slice(0, 400) }), ...(str(p.wiki) && { wiki: p.wiki.slice(0, 100) }),
        from: str(p.category) || undefined,
      });
      have.add(id);
      continue;
    }
    // Only Unsplash photos, linking to Unsplash.
    if (!id || have.has(id) || !raw?.startsWith("https://images.unsplash.com/")
        || !page?.startsWith("https://unsplash.com/") || !profile?.startsWith("https://unsplash.com/")) continue;
    const loc = p.location && str(p.location.name)
      ? { name: p.location.name, ...(typeof p.location.lat === "number" && typeof p.location.lng === "number" && { lat: p.location.lat, lng: p.location.lng }),
          ...(str(p.location.tz) && { tz: p.location.tz }) }
      : null;
    added.push({
      id, title: str(p.title) || "Untitled", color: str(p.color) || "#222",
      w: Number(p.w) || 3, h: Number(p.h) || 2, raw, page,
      name: str(p.name) || "Unknown", username: str(p.username) || "", profile, location: loc,
      from: str(p.category) || undefined,
    });
    have.add(id);
  }
  if (!added.length) return favNote("Nothing new: those are already in Favorites.");
  favorites = [...favorites, ...added].slice(0, FAVORITES_KEEP);
  saveFavorites();
  catalogue.photos.favorites = favorites;
  delete feed.decks.favorites;
  updateHeart();
  updateFavoritesLabel();
  favNote(`Added ${added.length} ${added.length === 1 ? "photo" : "photos"} to Favorites.`);
}

function favNote(text) { $("fav-note").textContent = text; }

function updateHeart() {
  const on = !!current && isFavorite(current.photo);
  const b = $("favorite");
  b.setAttribute("aria-pressed", on);
  b.title = on ? "Remove from Favorites (L)" : "Add to Favorites (L)";
  b.setAttribute("aria-label", on ? "Remove from Favorites" : "Add to Favorites");
}

function rememberRecent(photo, slug) {
  if (offline) return;
  const key = STORE + "-recent";
  const list = JSON.parse(localStorage.getItem(key) || "[]").filter((p) => p.id !== photo.id);
  list.unshift({ ...photo, slug });
  try { localStorage.setItem(key, JSON.stringify(list.slice(0, OFFLINE_KEEP))); } catch { /* storage full */ }
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Categories take turns in a shuffled order, so a mix of categories mixes;
// each category deals its photos from its own shuffled deck.
const feed = {
  turn: [], decks: {}, recentIds: [],
  activeSlugs() {
    const available = catalogue.categories.map((c) => c.slug).filter((s) => catalogue.photos[s]?.length);
    // "Right now" stands for the moment that fits the time and season.
    const now = momentSlug();
    // Zen mode: its calming categories in place of the chosen ones.
    if (settings.zen) {
      const zen = available.filter((s) => s.startsWith("zen-"));
      if (zen.length) return zen;
      if (available.includes("nature")) return ["nature"];
    }
    const removed = settings.removed || [];
    const chosen = [...new Set(settings.topics.filter((s) => !removed.includes(s)).map((s) => (s === "now" ? now : s)))]
      .filter((s) => s && available.includes(s));
    // None chosen shows every listed category (Favorites only when picked).
    if (chosen.length) return chosen;
    const all = available.filter((s) => s !== "favorites" && !isHidden(s) && !removed.includes(s));
    return all.length ? all : available;
  },
  reset() { this.turn = []; this.decks = {}; },
  next() {
    const slugs = this.activeSlugs();
    if (!slugs.length) return null;
    for (let tries = 0; tries < 80; tries++) {
      if (!this.turn.length) this.turn = shuffle([...slugs]);
      const slug = this.turn.pop();
      if (!this.decks[slug]?.length) this.decks[slug] = shuffle([...catalogue.photos[slug]]);
      const photo = this.decks[slug].pop();
      if (!photo) continue;
      // Hidden with 👎: never again.
      if (isUnwanted(photo)) continue;
      // The same photo can sit in two categories; don't repeat it soon.
      if (this.recentIds.includes(photo.id) && tries < 30) continue;
      // Night mode: pass over bright photos (by Unsplash's main colour).
      if (nightNow() && brightness(photo.color) > 0.45 && tries < 25) continue;
      // Zen mode: pass over very dark or loud red and magenta photos.
      if (settings.zen && !zenSuits(photo.color) && tries < 25) continue;
      this.recentIds = [photo.id, ...this.recentIds].slice(0, 30);
      return { photo, slug };
    }
    return null;
  },
};

// Standard widths Unsplash usually has ready, so photos arrive quickly. The
// first photo uses a smaller one so the slideshow starts fast.
const WIDTHS = [1080, 1600, 2000, 2400, 3000];
function imageURL(p, quick = false) {
  if (p.source === "nasa") return p.raw; // NASA's servers don't resize
  const fill = Math.max(innerWidth, innerHeight * (p.w / p.h)) * Math.min(devicePixelRatio || 1, 2);
  const w = quick ? Math.min(1600, WIDTHS.find((s) => s >= fill) ?? 1600) : WIDTHS.find((s) => s >= fill) ?? 3000;
  // auto=format sends AVIF or WebP to browsers that take them: much smaller.
  return `${p.raw}${p.raw.includes("?") ? "&" : "?"}w=${w}&q=75&auto=format&fit=max`;
}
/** Unsplash links get the referral tags; others (NASA's) are left as they are. */
function withUTM(url) {
  if (!/^https:\/\/([a-z0-9-]+\.)*unsplash\.com\//.test(url)) return url;
  return url + (url.includes("?") ? "&" : "?") + UTM;
}
function isNASALink(s) {
  try { const u = new URL(s); return u.protocol === "https:" && /(^|\.)nasa\.gov$/.test(u.hostname); } catch { return false; }
}
const NASA_MORE = "https://images.nasa.gov/";
/** Wikipedia's search: straight to the article when the name matches one. */
function wikipediaURL(term) { return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(term)}`; }
function categoryTitle(slug) { return catalogue.categories.find((c) => c.slug === slug)?.title; }
function isHidden(slug) { return !!catalogue.categories.find((c) => c.slug === slug)?.hidden; }
/** Where a category's "More … photos" link goes on Unsplash. */
function categoryURL(cat) {
  if (cat.nasa) return NASA_MORE;
  if (cat.user) return `https://unsplash.com/@${cat.user}`;
  if (cat.query) return `https://unsplash.com/s/photos/${encodeURIComponent(cat.query.split(/\s+/).join("-"))}`;
  return `https://unsplash.com/t/${cat.slug}`;
}

// --- Right now: the time of day and the season -----------------------------
// Sunrise early in the morning, sunset in the evening, the night sky at
// night, and the season the rest of the day (flipped south of the equator).
const SOUTH = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Noumea|Efate)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas|Bahia|Recife|Fortaleza|Belem|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Lubumbashi|Blantyre|Antananarivo)|^Indian\/(Mauritius|Reunion)/;
function season(at = new Date()) {
  const south = SOUTH.test(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  const names = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
  const m = (at.getMonth() + (south ? 6 : 0)) % 12;
  return names[m];
}
function momentSlug(at = new Date()) {
  const h = at.getHours();
  const has = (s) => catalogue.photos[s]?.length;
  const time = h >= 21 || h < 5 ? "moment-night" : h < 9 ? "moment-sunrise" : h >= 17 ? "moment-sunset" : null;
  const seasonal = `moment-${season(at)}`;
  return [time, seasonal].find((s) => s && has(s)) ?? null;
}

// --- Slideshow --------------------------------------------------------------

const $ = (id) => document.getElementById(id);
const stage = $("stage");
let current = null;        // { photo, slug, el }
let history = [];          // photos shown, newest last
let forward = [];          // photos stepped back over, for →
let timer = null, creditTimer = null, busy = false;

async function preload(item, quick = false) {
  const img = new Image();
  img.alt = item.photo.title;
  img.decoding = "async";
  // Going back or forward reuses the exact image already downloaded.
  img.src = item.src || imageURL(item.photo, quick);
  try {
    await img.decode();
  } catch (e) {
    // NASA: the smaller copy when the main one isn't there.
    if (item.src || !item.photo.fallback) throw e;
    img.src = item.photo.fallback;
    await img.decode();
  }
  // Some NASA library images are too small to fill a screen: skipped.
  if (item.photo.source === "nasa" && Math.max(img.naturalWidth, img.naturalHeight) < 1000) throw new Error("too small");
  return img;
}

// The next photo loads in the background while this one shows, so the
// change is instant.
let upcoming = null; // { item, img: Promise<Image|null> }
function prepareNext() {
  if (upcoming || forward.length || sleeping) return;
  const item = feed.next();
  if (!item) { upcoming = null; return; }
  const u = { item, img: preload(item).catch(() => null), loaded: null };
  u.img.then((img) => { u.loaded = img; });
  upcoming = u;
}

// While a finger drags the photo, the next (or previous) one peeks in from
// the side, as in the Photos app.
let peek = null; // { el, dir }
function showPeek(dir, dx) {
  if (!peek || peek.dir !== dir) {
    clearPeek();
    let img = null, photo = null, src = null;
    if (dir > 0) {
      if (forward.length) ({ photo, src } = forward[forward.length - 1]);
      else if (upcoming?.loaded) { img = upcoming.loaded.cloneNode(); photo = upcoming.item.photo; }
    } else if (history.length) {
      ({ photo, src } = history[history.length - 1]);
    }
    if (!photo) return;
    if (!img) { img = new Image(); img.src = src || imageURL(photo); }
    const el = document.createElement("div");
    el.className = "slide";
    el.style.background = photo.color;
    el.appendChild(img);
    stage.appendChild(el);
    peek = { el, dir };
  }
  peek.el.style.transform = `translateX(${peek.dir * innerWidth + dx}px)`;
}
function clearPeek(animateBack = false) {
  if (!peek) return;
  const { el, dir } = peek;
  peek = null;
  if (animateBack) {
    el.animate([{ transform: el.style.transform }, { transform: `translateX(${dir * innerWidth}px)` }],
      { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }).finished.then(() => el.remove());
  } else {
    el.remove();
  }
}

async function show(item, { backward = false, ready = null, quick = false, swipe = null } = {}) {
  busy = true;
  let img = ready;
  for (let tries = 0; !img; tries++) {
    try { img = await preload(item, quick && tries === 0); break; }
    catch {
      // Couldn't load (offline, or removed from Unsplash): try another.
      if (tries > 12 || backward) { busy = false; status("Can't load photos right now. Check the connection; it'll keep trying."); schedule(30); return; }
      item = feed.next();
      if (!item) { busy = false; return; }
    }
  }
  status(null);
  const el = document.createElement("div");
  el.className = "slide";
  el.style.background = item.photo.color;
  // NASA's whole-Earth squares (and other square or portrait images) show
  // whole, on black, rather than cropped to fill the screen.
  if (item.photo.source === "nasa" && (item.photo.fit || img.naturalWidth / img.naturalHeight < 1.25)) el.classList.add("fit");
  el.appendChild(img);
  stage.appendChild(el);
  if (swipe?.cover) swipe.cover.remove();
  drift(img, item.photo);
  if (paused) img.getAnimations().forEach((a) => a.pause());
  const old = current?.el;
  await transition(old, el, backward, swipe);
  if (old) old.remove();
  if (current && !backward) history = [...history, { photo: current.photo, slug: current.slug, src: current.src }].slice(-HISTORY);
  current = { ...item, el, src: img.src };
  rememberRecent(item.photo, item.slug);
  updateEdges();
  renderCredit();
  flashCredit();
  flashCorner();
  busy = false;
  schedule();
  prepareNext();
}

// A slow zoom toward a random point, lasting the photo's whole turn. When a
// wide photo fills a tall screen (a phone or iPad in portrait), most of it
// is cropped, so it pans slowly across instead, showing the whole scene.
function drift(img, photo) {
  img.getAnimations().forEach((a) => a.cancel());
  img.style.objectPosition = "";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const duration = (photoSeconds() + 4) * 1000;
  const zen = settings.zen; // a gentler drift in Zen mode
  const overflow = (photo.w / photo.h) / (innerWidth / innerHeight);
  if (overflow > 1.25) {
    const [from, to] = Math.random() < 0.5 ? ["0%", "100%"] : ["100%", "0%"];
    img.animate([{ objectPosition: `${from} 50%`, transform: "scale(1.02)" },
                 { objectPosition: `${to} 50%`, transform: zen ? "scale(1.04)" : "scale(1.06)" }],
      { duration, easing: "ease-in-out", fill: "forwards" });
    return;
  }
  img.style.transformOrigin = `${20 + Math.random() * 60}% ${20 + Math.random() * 60}%`;
  img.animate([{ transform: "scale(1)" }, { transform: zen ? "scale(1.06)" : "scale(1.12)" }],
    { duration, easing: "linear", fill: "forwards" });
}

// Turning a phone or iPad: restart the movement to suit the new shape.
let resizeTimer = null;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const img = current?.el.querySelector("img");
    if (img) drift(img, current.photo);
  }, 300);
});

function transition(from, to, backward, swipe = null) {
  const dir = backward ? -1 : 1;
  const opts = (ms) => ({ duration: ms, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "both" });
  if (!from) return to.animate([{ opacity: 0 }, { opacity: 1 }], opts(1200)).finished;
  if (swipe) {
    // A swipe: carry on from where the finger left the photo, like turning a page.
    const w = innerWidth, x = swipe.offset;
    const ms = Math.max(260, Math.min(520, (w - Math.abs(x)) / Math.max(swipe.speed, 1.2)));
    const ease = { duration: ms, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "both" };
    from.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${-dir * w}px)` }], ease);
    return to.animate([{ transform: `translateX(${dir * w + x}px)` }, { transform: "none" }], ease).finished;
  }
  // Zen mode: always a slow 4-second cross-fade.
  if (settings.zen) return to.animate([{ opacity: 0 }, { opacity: 1 }], opts(4000)).finished;
  switch (settings.transition) {
    case "fadeToBlack":
      to.style.opacity = 0;
      return from.animate([{ opacity: 1 }, { opacity: 0 }], opts(900)).finished
        .then(() => to.animate([{ opacity: 0 }, { opacity: 1 }], opts(900)).finished)
        .then(() => { to.style.opacity = ""; });
    case "slide":
      return to.animate([{ transform: `translateX(${100 * dir}%)` }, { transform: "none" }], opts(1100)).finished;
    case "push":
      from.animate([{ transform: "none" }, { transform: `translateX(${-100 * dir}%)` }], opts(1100));
      return to.animate([{ transform: `translateX(${100 * dir}%)` }, { transform: "none" }], opts(1100)).finished;
    case "zoom":
      from.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.18)" }], opts(1400));
      return to.animate([{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, transform: "scale(1)" }], opts(1400)).finished;
    default: // crossFade
      return to.animate([{ opacity: 0 }, { opacity: 1 }], opts(1600)).finished;
  }
}

// Seconds on each photo: in Zen mode, never less than 30.
function photoSeconds() { return settings.zen ? Math.max(30, settings.seconds) : settings.seconds; }
function schedule(seconds = photoSeconds()) {
  clearTimeout(timer);
  if (!paused && !sleeping) timer = setTimeout(() => advance(), seconds * 1000);
  runRing(paused || sleeping ? 0 : seconds);
}
// The ring around Pause / Play fills up until the next photo, so it's plain
// that the slideshow is carrying on.
let ringAnim = null;
function runRing(seconds) {
  ringAnim?.cancel();
  ringAnim = null;
  if (!seconds) return;
  ringAnim = document.querySelector("#playpause .ring circle")
    .animate([{ strokeDashoffset: 232.5 }, { strokeDashoffset: 0 }], { duration: seconds * 1000, fill: "forwards" });
}

async function advance(opts = {}) {
  if (sleeping) return;
  if (busy || settingsOpen()) return schedule(5);
  if (forward.length) return show(forward.pop(), opts);
  if (upcoming) {
    const u = upcoming;
    upcoming = null;
    busy = true;
    const img = await u.img;
    busy = false;
    return show(u.item, { ...opts, ready: img });
  }
  const item = feed.next();
  if (item) show(item, opts);
}

function goBack(opts = {}) {
  if (busy || sleeping || !history.length) return;
  forward.push({ photo: current.photo, slug: current.slug, src: current.src });
  const prev = history.pop();
  show({ photo: prev.photo, slug: prev.slug, src: prev.src }, { ...opts, backward: true });
}

function status(text) {
  const s = $("status");
  s.hidden = !text;
  if (text) s.textContent = text;
}

// --- Credit -----------------------------------------------------------------

function renderCredit() {
  const { photo, slug } = current;
  const home = homeSlug(photo, slug);
  const title = slug === "favorites" ? ["♥ Favorites", categoryTitle(home)].filter(Boolean).join(" · ")
    : slug.startsWith("zen-") ? `Zen · ${categoryTitle(slug)}` : categoryTitle(slug);
  $("kicker").textContent = title || "Unsplash";
  updateHeart();
  $("title").textContent = photo.title;
  const byline = $("byline");
  // NASA: a sentence or two on what the picture shows.
  const about = $("about");
  about.textContent = photo.source === "nasa" ? photo.about || "" : "";
  about.hidden = !about.textContent;
  if (photo.source === "nasa") {
    byline.textContent = `Image: ${photo.name} · `;
    byline.append(link(photo.via || "NASA", photo.profile));
  } else {
    byline.textContent = "Photo by ";
    byline.append(link(photo.name, withUTM(photo.profile)), " on ", link("Unsplash", withUTM("https://unsplash.com/")));
  }

  const place = $("place");
  if (photo.location) {
    const q = photo.location.lat != null ? `${photo.location.lat.toFixed(6)},${photo.location.lng.toFixed(6)}` : photo.location.name;
    place.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    place.title = "Open in Google Maps";
    place.querySelector("span").textContent = photo.location.name;
    place.hidden = false;
  } else {
    place.hidden = true;
  }
  renderWorld(photo);

  const links = $("links");
  links.replaceChildren();
  const nasa = photo.source === "nasa";
  const pills = nasa ? [
    ["This image at NASA", photo.page],
    [`More from ${photo.via || "NASA"}`, photo.profile],
    ...(photo.wiki ? [["Learn more on Wikipedia", wikipediaURL(photo.wiki)]] : []),
  ] : [
    [`More by ${photo.name}`, withUTM(photo.profile)],
    ["This photo & related images", withUTM(photo.page)],
  ];
  const cat = catalogue.categories.find((c) => c.slug === home);
  if (nasa) {
    if (photo.profile !== NASA_MORE) pills.push(["More NASA images", NASA_MORE]);
  } else if (cat && home !== "recent" && home !== "favorites") {
    pills.push([cat.user ? `More ${cat.title} photos` : `More ${cat.title.toLowerCase()} photos`,
      withUTM(categoryURL(cat))]);
  }
  for (const [text, url] of pills) {
    const a = link(text, url);
    a.className = "pill-link";
    links.append(a);
  }
}

function link(text, href) {
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

function flashCredit() {
  document.body.classList.add("credit-on");
  clearTimeout(creditTimer);
  creditTimer = setTimeout(() => document.body.classList.remove("credit-on"), CREDIT_SECONDS * 1000);
}

// The clock and weather (bottom-right) can fade away too (Settings › Screen ›
// Fade the date, time and weather): they show on each new photo, or with the
// controls, then fade after the seconds chosen. Off, they stay on.
let cornerTimer = null;
const cornerSeconds = () => Math.min(600, Math.max(1, Math.round(Number(settings.cornerSeconds)) || defaults.cornerSeconds));
function flashCorner() {
  document.body.classList.toggle("corner-fade", !!settings.cornerFade);
  document.body.classList.add("corner-on");
  clearTimeout(cornerTimer);
  if (settings.cornerFade) cornerTimer = setTimeout(() => document.body.classList.remove("corner-on"), cornerSeconds() * 1000);
}

// --- Controls: shown when the mouse moves, hidden when it rests -------------

let controlsTimer = null;
let lastAwake = 0;
function activateControls() {
  // Any use of the page restarts the "keep the screen awake" time.
  if (Date.now() - lastAwake > 30_000) { lastAwake = Date.now(); keepAwake(); }
  document.body.classList.add("controls");
  document.body.classList.remove("idle");
  clearTimeout(controlsTimer);
  controlsTimer = setTimeout(hideControls, CONTROLS_SECONDS * 1000);
}
function hideControls(now = false) {
  clearTimeout(controlsTimer);
  // Everything fades the same way once the mouse, keys and taps rest, even
  // while paused (the Paused pill stays) or with the pointer on a button.
  // Only Settings keeps the controls up.
  if (!now && settingsOpen()) {
    controlsTimer = setTimeout(hideControls, 1000);
    return;
  }
  document.body.classList.remove("controls");
  document.body.classList.add("idle");
  toggleDislikeMenu(false);
}
// A touch screen: phones, and iPads even with a keyboard or trackpad attached
// (iPad Safari reports itself as a Mac, but with touch points).
const touch = matchMedia("(hover: none)").matches || navigator.maxTouchPoints > 1;
const canFullscreen = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function fullscreenElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
// Opened from a Home Screen icon: already full screen, with no Safari bars.
const homeScreen = navigator.standalone === true ||
  matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
function updateHint() {
  const full = !!fullscreenElement();
  // On iPhone and iPad the button explains the Home Screen (Safari's own full
  // screen keeps a ✕ on screen that a page can't hide). Not needed when the
  // site is already open from the Home Screen.
  $("fullscreen").hidden = homeScreen || !(canFullscreen || touch);
  $("hint").textContent = touch ? "Swipe for photos   ·   tap for options   ·   double-tap to favorite"
    : full ? "Esc leaves full screen   ·   ← →   ·   Space pauses   ·   double-click to favorite"
    : canFullscreen ? "F for full screen   ·   ← →   ·   Space pauses   ·   double-click to favorite"
    : "← → previous / next   ·   Space pauses   ·   double-click to favorite";
  $("fullscreen").title = full ? "Leave full screen (Esc)" : "Full screen (F)";
}
function flashHint() {
  document.body.classList.add("hint");
  setTimeout(() => document.body.classList.remove("hint"), (CREDIT_SECONDS + 2) * 1000);
}
let noteTimer = null;
function note(html, seconds = 4) {
  const n = $("note");
  n.innerHTML = html;
  n.classList.add("on");
  activateControls();
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => n.classList.remove("on"), seconds * 1000);
}

// The full-screen button: on a Mac, straight to full screen. On iPhone and
// iPad, first a card about the Home Screen, with Safari's full screen as an
// option where it exists (iPad).
function fullscreenButton() {
  if (touch && !fullscreenElement()) {
    // iPad: Share is at the top right. iPhone: in Safari's toolbar, which
    // moves between the bottom and the top as the phone turns.
    const iPad = Math.min(screen.width, screen.height) >= 700;
    $("fs-where").textContent = iPad ? "at the top right of Safari" : "in Safari's toolbar";
    $("fs-safari").hidden = !canFullscreen;
    $("fsinfo").hidden = false;
    hideControls(true);
    return;
  }
  toggleFullscreen();
}
function closeFsInfo() { $("fsinfo").hidden = true; }
$("fs-ok").onclick = closeFsInfo;
$("fs-safari").onclick = () => { closeFsInfo(); toggleFullscreen(); };
$("fsinfo").addEventListener("click", (e) => { if (e.target.id === "fsinfo") closeFsInfo(); });

function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (fullscreenElement()) (d.exitFullscreen || d.webkitExitFullscreen)?.call(d);
  else {
    const r = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    r?.catch?.(() => {});
  }
}

// --- Download: Unsplash's own download link, reported through the Worker ---

function download() {
  if (!current) return;
  const p = current.photo;
  const nasa = p.source === "nasa";
  // NASA's full-size file opens from NASA (a browser won't force-download
  // another site's image); Unsplash's link credits the photographer.
  const a = link("", nasa ? (p.full || p.raw) : `https://unsplash.com/photos/${p.id}/download?force=true&${UTM}`);
  a.target = "_self";
  a.download = "";
  document.body.append(a);
  a.click();
  a.remove();
  // Unsplash asks to be told about each download (its download_location,
  // which needs the key): the search Worker does that for us.
  if (!nasa && SEARCH_URL) {
    fetch(`${SEARCH_URL}download?${new URLSearchParams({ id: p.id })}`, { keepalive: true }).catch(() => {});
  }
  const md = creditsNote(p, current.slug);
  const blob = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  note(`${nasa ? "Opening the full-size image from NASA" : "Downloading from Unsplash"} · <a href="${blob}" download="${fileBase(p)}.md">Save the credits note</a>`, 8);
}

function fileBase(p) {
  const slug = (s, n) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, n).replace(/-$/, "");
  return `${slug(p.title, 50) || "photo"}-by-${slug(p.name, 30) || "unknown"}-${p.id}`;
}

function creditsNote(p, slug) {
  const esc = (s) => s.replace(/[[\]]/g, "\\$&");
  if (p.source === "nasa") {
    // NASA's images are generally free to use with credit; an Astronomy
    // Picture of the Day with a named owner belongs to them.
    const owned = p.kind === "apod" && p.name !== "NASA";
    return [
      `# ${esc(p.title)}`, "",
      `Image: ${esc(p.name)} · [${esc(p.via || "NASA")}](${p.profile})`, "",
      `- **This image at NASA:** [${esc(p.title)}](${p.page})`,
      ...(p.about ? [`- **What it shows:** ${esc(p.about)}`] : []),
      ...(p.wiki ? [`- **Learn more:** [Wikipedia](${wikipediaURL(p.wiki)})`] : []),
      owned ? `- **Rights:** © ${esc(p.name)}. Ask them before using it beyond personal viewing.`
        : "- **Rights:** NASA images are generally free to use with credit; see [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).",
      "", `_Saved from Pale Blue · Web on ${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}._`, "",
    ].join("\n");
  }
  slug = homeSlug(p, slug);
  const cat = catalogue.categories.find((c) => c.slug === slug);
  const lines = [
    `# ${esc(p.title)}`, "",
    `Photo by [${esc(p.name)}](${withUTM(p.profile)}) on [Unsplash](${withUTM("https://unsplash.com/")})`, "",
    `- **This photo and related images:** [${esc(p.title)} on Unsplash](${withUTM(p.page)})`,
    `- **Photographer:** [${esc(p.name)}](${withUTM(p.profile)}) (more of their work on Unsplash)`,
  ];
  if (cat && slug !== "recent" && slug !== "favorites") {
    const url = withUTM(categoryURL(cat));
    lines.push(`- **Same category:** [More ${cat.user ? cat.title : cat.title.toLowerCase()} photos on Unsplash](${url})`);
  }
  if (p.location) lines.push(`- **Taken in:** [${esc(p.location.name)}](${$("place").href}) (Google Maps)`);
  lines.push(`- **License:** [Unsplash License](${withUTM("https://unsplash.com/license")}): free to use; credit appreciated`, "",
    `_Saved from Pale Blue · Web on ${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}._`, "");
  return lines.join("\n");
}

// --- Keep the screen awake for the chosen time (Screen Wake Lock) ----------

let wakeLock = null, awakeUntil = 0, awakeTimer = null;
async function keepAwake() {
  const minutes = settings.awakeMinutes;
  awakeUntil = minutes === 0 ? Infinity : Date.now() + minutes * 60_000;
  clearTimeout(awakeTimer);
  if (minutes !== 0) awakeTimer = setTimeout(releaseAwake, minutes * 60_000);
  if (!wakeLock && "wakeLock" in navigator && document.visibilityState === "visible") {
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch { /* not allowed now (e.g. battery saver) */ }
  }
}
function releaseAwake() { wakeLock?.release(); wakeLock = null; }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && Date.now() < awakeUntil) keepAwake();
});

// --- Settings panel ---------------------------------------------------------

function settingsOpen() { return !$("settings").hidden; }

function buildSettings() {
  const s = $("seconds");
  s.max = STEPS.length - 1;
  $("seconds-ticks").innerHTML = STEPS.map((_, i) => `<option value="${i}"></option>`).join("");
  s.value = nearestStep(settings.seconds);
  $("seconds-label").textContent = durationTitle(STEPS[s.value]);
  s.oninput = () => {
    settings.seconds = STEPS[s.value];
    $("seconds-label").textContent = durationTitle(settings.seconds);
    saveSettings();
    schedule();
  };

  const awake = $("awake");
  awake.innerHTML = AWAKE.map(([m, t]) => `<option value="${m}">${t}</option>`).join("");
  awake.value = AWAKE.some(([m]) => m === settings.awakeMinutes) ? settings.awakeMinutes : 10;
  awake.onchange = () => { settings.awakeMinutes = Number(awake.value); saveSettings(); keepAwake(); };

  buildTopics();

  segmented($("transition"), TRANSITIONS, "transition", () => {});
  segmented($("filter"), Object.entries(FILTERS).map(([k, [t]]) => [k, t]), "filter", applyFilter);
  segmented($("clock-style"), CLOCKS, "clock", updateClock);

  const night = $("night");
  night.innerHTML = NIGHTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  night.value = NIGHTS.some(([v]) => v === settings.night) ? settings.night : "off";
  night.onchange = () => { settings.night = night.value; saveSettings(); checkNight(); };

  // Zen mode
  $("zen").checked = settings.zen;
  $("zen").onchange = () => { settings.zen = $("zen").checked; saveSettings(); zenChanged(); topicsChanged(); updateTopicsSummary(); };
  const zs = $("zen-sound");
  zs.innerHTML = ZEN_SOUNDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  zs.value = settings.zenSound;
  zs.onchange = () => { settings.zenSound = zs.value; saveSettings(); updateZenSound(); };
  const zv = $("zen-volume");
  zv.value = settings.zenVolume;
  zv.oninput = () => { settings.zenVolume = Number(zv.value); saveSettings(); updateZenSound(); };
  $("sound-always").checked = settings.soundAlways;
  $("sound-always").onchange = () => { settings.soundAlways = $("sound-always").checked; saveSettings(); zenChanged(); };

  // Weather
  buildWeatherSettings();
  $("weather-form").onsubmit = (e) => { e.preventDefault(); setWeatherPlace($("weather-place").value); };

  // Fade the date, time and weather
  $("corner-fade").checked = settings.cornerFade;
  $("corner-seconds").value = cornerSeconds();
  const cornerChanged = () => {
    settings.cornerFade = $("corner-fade").checked;
    settings.cornerSeconds = $("corner-seconds").value;
    settings.cornerSeconds = cornerSeconds(); // a whole number from 1 to 600
    $("corner-seconds").value = settings.cornerSeconds;
    saveSettings();
    flashCorner();
  };
  $("corner-fade").onchange = cornerChanged;
  $("corner-seconds").onchange = cornerChanged;
  // Typing a number turns fading on, as if the box were part of the tick.
  $("corner-seconds").oninput = () => { if ($("corner-seconds").value) $("corner-fade").checked = true; };

  // Sleep overnight
  $("sleep-on").checked = settings.sleep;
  $("sleep-from").value = settings.sleepFrom;
  $("sleep-to").value = settings.sleepTo;
  const sleepChanged = () => {
    settings.sleep = $("sleep-on").checked;
    settings.sleepFrom = $("sleep-from").value || defaults.sleepFrom;
    settings.sleepTo = $("sleep-to").value || defaults.sleepTo;
    saveSettings();
    sleepOverride = false;
    checkSleep();
  };
  $("sleep-on").onchange = $("sleep-from").onchange = $("sleep-to").onchange = sleepChanged;

  // Hidden with 👎
  updateUnwantedSummary();
  $("unhide").onclick = unhideAll;

  // Edit list
  $("edit-topics").onclick = () => { setEditingTopics(!editingTopics); if (editingTopics) setTopicsOpen(true); };
  $("topics-toggle").onclick = () => setTopicsOpen($("topics-body").hidden);
  $("restore-topics").onclick = () => { settings.removed = []; saveSettings(); buildTopics(); };

  // Your own categories
  $("search-form").hidden = !SEARCH_URL;
  $("search-form").onsubmit = (e) => {
    e.preventDefault();
    const field = $("search-words");
    const text = field.value;
    field.value = "";
    addSearch(text);
  };
}

function buildTopics() {
  const topics = $("topics");
  topics.replaceChildren();
  // Favorites, then "Right now" (when there are photos for it), then the
  // categories; the time-and-season ones are only reached through Right now.
  const removed = settings.removed || [];
  const listed = catalogue.categories.filter((c) => !c.hidden);
  const hasMoments = catalogue.categories.some((c) => c.slug.startsWith("moment-") && catalogue.photos[c.slug]?.length);
  if (hasMoments) listed.splice(listed[0]?.slug === "favorites" ? 1 : 0, 0, { slug: "now", title: "Right now" });
  for (const c of listed) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.dataset.slug = c.slug;
    box.checked = settings.topics.includes(c.slug);
    box.dataset.title = c.slug === "favorites" ? "♥ Favorites" : c.slug === "now" ? "Right now" : c.title;
    box.onchange = () => {
      settings.topics = [...topics.querySelectorAll("input")].filter((b) => b.checked).map((b) => b.dataset.slug);
      saveSettings();
      topicsChanged();
      updateTopicsSummary();
      refreshSearches(); // a search ticked again may need photos
    };
    if (c.slug === "favorites") {
      label.id = "favorites-label";
      label.append(box, span("♥ Favorites ", Object.assign(document.createElement("small"), { id: "favorites-count" })));
    } else if (c.search) {
      label.title = `Photos found on Unsplash for “${c.title}”`;
      label.append(box, span(`🔍 ${c.title}`));
    } else if (c.slug === "now") {
      label.title = "Sunrise in the morning, sunset in the evening, the night sky at night, and the season in between";
      label.append(box, span("🕰 Right now ", Object.assign(document.createElement("small"), { textContent: "(time of day & season)" })));
    } else {
      label.append(box, span(c.title));
    }
    if (removed.includes(c.slug)) continue;
    // Editing: a ⊖ to take the category off the list (not Favorites or NASA's own).
    if (!PERMANENT.includes(c.slug)) {
      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "remove";
      minus.textContent = "⊖";
      minus.title = `Take ${c.slug === "now" ? "Right now" : c.title} off the list`;
      minus.setAttribute("aria-label", minus.title);
      minus.onclick = (e) => { e.preventDefault(); removeTopic(c.slug); };
      label.prepend(minus);
    }
    topics.append(label);
  }
  updateFavoritesLabel();
  updateRestoreButton();
  updateTopicsSummary();
}

function span(...parts) {
  const s = document.createElement("span");
  s.append(...parts);
  return s;
}

// Settings in five tabs: Photos, Zen & Sound, Screen, Favorites, About.
const TABS = ["photos", "sound", "screen", "favorites", "about"];
function showTab(name, focus = false) {
  for (const t of TABS) {
    const on = t === name;
    $(`tab-${t}`).setAttribute("aria-selected", on);
    $(`tab-${t}`).tabIndex = on ? 0 : -1;
    $(`pane-${t}`).hidden = !on;
  }
  document.querySelector(".panel-body").scrollTop = 0;
  if (focus) $(`tab-${name}`).focus();
}
TABS.forEach((t, i) => {
  $(`tab-${t}`).onclick = () => showTab(t);
  // ← and → move between the tabs, as in other tab bars.
  $(`tab-${t}`).onkeydown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    e.stopPropagation();
    showTab(TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length], true);
  };
});

// Categories stay folded to one line, which says what's chosen, until opened.
function setTopicsOpen(open) {
  $("topics-body").hidden = !open;
  $("topics-toggle").setAttribute("aria-expanded", open);
  if (!open && editingTopics) setEditingTopics(false);
}
function updateTopicsSummary() {
  const chosen = [...$("topics").querySelectorAll("input:checked")].map((b) => b.dataset.title);
  let text;
  if (settings.zen) text = "Zen mode's calming photos";
  else if (!chosen.length) text = "All categories";
  else if (chosen.length <= 2) text = chosen.join(", ");
  else text = `${chosen.slice(0, 2).join(", ")} and ${chosen.length - 2} more`;
  $("topics-summary").textContent = `· ${text}`;
}

// The optional clock (Settings › Clock), set to the minute.
const CLOCKS = [["off", "Off"], ["time", "Time"], ["timeAndDate", "Time and date"]];
let clockTimer;
function updateClock() {
  clearTimeout(clockTimer);
  const style = settings.clock;
  $("clock").hidden = (style !== "time" && style !== "timeAndDate") || sleeping;
  if ($("clock").hidden) return;
  const now = new Date();
  $("clock-time").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  $("clock-date").textContent = style === "timeAndDate"
    ? now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "";
  clockTimer = setTimeout(updateClock, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
}
// Back from the background (a phone or a sleeping laptop): catch up at once.
document.addEventListener("visibilitychange", () => { if (!document.hidden) updateClock(); });

function updateFavoritesLabel() {
  const c = $("favorites-count");
  if (c) c.textContent = favorites.length ? `(${favorites.length})` : (touch ? "(double-tap a photo to add)" : "(double-click a photo to add)");
}

function segmented(el, items, key, changed) {
  el.replaceChildren();
  // On phones the bar shows as a one-line menu instead (styles.css), kept in step.
  let menu = null;
  if (el.closest(".setting.inline") && !el.classList.contains("units")) {
    menu = el.nextElementSibling?.classList.contains("seg-select") ? el.nextElementSibling : document.createElement("select");
    menu.className = "seg-select";
    menu.setAttribute("aria-label", el.closest(".setting").querySelector("h3").firstChild.textContent.trim());
    menu.innerHTML = items.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
    menu.value = settings[key];
    menu.onchange = () => {
      settings[key] = menu.value;
      saveSettings();
      el.querySelectorAll("button").forEach((x, i) => x.setAttribute("aria-pressed", items[i][0] === menu.value));
      changed();
    };
    el.after(menu);
  }
  for (const [value, text] of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-pressed", settings[key] === value);
    b.onclick = () => {
      settings[key] = value;
      saveSettings();
      el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      if (menu) menu.value = value;
      changed();
    };
    el.append(b);
  }
}

// A new choice of categories shows a photo from them right away.
let topicsTimer = null;
function topicsChanged() {
  clearTimeout(topicsTimer);
  topicsTimer = setTimeout(() => {
    feed.reset();
    forward = [];
    upcoming = null;
    const item = feed.next();
    if (item && !busy && !sleeping) show(item);
    if (!settingsOpen()) sayWaiting();
  }, 600);
}

function applyFilter() {
  const base = FILTERS[settings.filter]?.[1] ?? "none";
  const night = nightNow() ? "brightness(0.62) saturate(0.85)" : "";
  stage.style.filter = [base === "none" ? "" : base, night].filter(Boolean).join(" ") || "none";
  document.body.classList.toggle("night", nightNow());
}

// --- Night mode ---------------------------------------------------------------
// From a chosen hour, the photos dim and darker scenes are picked: for a
// bedside or kitchen photo frame. Checked every minute.
const NIGHTS = [
  ["off", "Off"], ["21-7", "9 PM to 7 AM"], ["22-6", "10 PM to 6 AM"], ["23-7", "11 PM to 7 AM"], ["always", "Always"],
];
function nightNow(at = new Date()) {
  if (settings.night === "always") return true;
  const m = /^(\d+)-(\d+)$/.exec(settings.night || "");
  if (!m) return false;
  const h = at.getHours(), from = Number(m[1]), to = Number(m[2]);
  return from > to ? h >= from || h < to : h >= from && h < to;
}
// 0 (black) to 1 (white), from a colour such as "#26402b".
function brightness(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  if (!m) return 0.5;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
let wasNight = null;
function checkNight() {
  const night = nightNow();
  if (night !== wasNight) { wasNight = night; applyFilter(); }
}
setInterval(checkNight, 60000);

function openSettings() {
  $("settings").hidden = false;
  activateControls();
  $("done").focus();
}
function closeSettings() {
  $("settings").hidden = true;
  $("welcome").hidden = true;
  $("done").textContent = "Done";
  activateControls();
  if (!current) start();
  else sayWaiting();
}

// --- Input ------------------------------------------------------------------

// Phones and tablets also send mouse events after a tap; ignore those.
let lastTouch = 0;
const fromTouch = () => Date.now() - lastTouch < 800;

// After a click hides the controls, a small nudge of the mouse doesn't bring
// them straight back; a real move (or another click) does.
let quiet = null; // { until, x, y }
addEventListener("mousemove", (e) => {
  if (fromTouch()) return;
  if (quiet) {
    if (Date.now() < quiet.until && Math.hypot(e.clientX - quiet.x, e.clientY - quiet.y) < 30) return;
    quiet = null;
  }
  activateControls();
});
addEventListener("keydown", (e) => {
  if (!$("coach").hidden) { if (e.key === "Escape" || e.key === "Enter") closeCoach(); return; }
  if (settingsOpen()) {
    if (e.key === "Escape") closeSettings();
    return;
  }
  if (sleeping) {
    // Asleep: Space shows photos until the morning; other keys show when it wakes.
    if (e.key === " ") { e.preventDefault(); wakeUntilMorning(); }
    else activateControls();
    return;
  }
  if (e.key === "Escape" && !$("dislike-menu").hidden) { toggleDislikeMenu(false); return; }
  if (e.key === " " || e.key === "k" || e.key === "K") { e.preventDefault(); paused ? play() : pause(); }
  else if (e.key === "ArrowRight") { advance(); activateControls(); }
  else if (e.key === "ArrowLeft") { goBack(); activateControls(); }
  else if (e.key === "f" || e.key === "F") toggleFullscreen();
  else if (e.key === "l" || e.key === "L") { toggleFavorite(); }
  else if (e.key !== "Escape") activateControls();
});
// A click on the photo hides the controls (a little faster than on their
// own), or shows them when hidden. It waits a moment, in case it's the first
// half of a double-click (which adds to Favorites).
let clickTimer = null;
stage.addEventListener("click", (e) => {
  if (fromTouch()) return;
  clearTimeout(clickTimer);
  if (e.detail > 1) return;
  clickTimer = setTimeout(() => {
    if (!$("dislike-menu").hidden) { toggleDislikeMenu(false); return; }
    if (document.body.classList.contains("controls") && !sleeping) {
      document.body.classList.add("quick-fade");
      hideControls(true);
      clearTimeout(creditTimer);
      document.body.classList.remove("credit-on", "hint");
      setTimeout(() => document.body.classList.remove("quick-fade"), 600);
      quiet = { until: Date.now() + 1200, x: e.clientX, y: e.clientY };
    } else {
      activateControls();
    }
  }, 260);
});

// --- Touch: swipe, tap, double-tap, press and hold --------------------------
//   Swipe left / right   next / previous photo (the photo follows the finger)
//   Tap                  show or hide the options (with Pause); while paused they stay
//   Double-tap           add the photo to Favorites
//   Press and hold       Settings

const SWIPE_MIN = 60;      // px to count as a swipe
const SWIPE_FLICK = 0.45;  // px per ms: a quick flick counts even if short
const TAP_SLOP = 12;       // px a tap may wander
const DOUBLE_TAP_MS = 300;
const HOLD_MS = 650;

let gesture = null;        // the touch in progress
let tapTimer = null, lastTap = null;

function touchTarget(e) {
  return !e.target.closest("a, button, input, select, label, #settings, #coach .card, #fsinfo");
}

addEventListener("touchstart", (e) => {
  lastTouch = Date.now();
  if (e.touches.length !== 1 || !touchTarget(e) || settingsOpen() || !$("coach").hidden) { gesture = null; return; }
  const t = e.touches[0];
  gesture = { x: t.clientX, y: t.clientY, t: Date.now(), dx: 0, dragging: false, held: false, samples: [] };
  gesture.hold = setTimeout(() => {
    if (!gesture || gesture.dragging) return;
    gesture.held = true;
    navigator.vibrate?.(10);
    openSettings();
  }, HOLD_MS);
}, { passive: true });

addEventListener("touchmove", (e) => {
  lastTouch = Date.now();
  if (!gesture || gesture.held) return;
  const t = e.touches[0];
  const dx = t.clientX - gesture.x, dy = t.clientY - gesture.y;
  if (!gesture.dragging) {
    if (Math.hypot(dx, dy) < TAP_SLOP) return;
    clearTimeout(gesture.hold);
    // Mostly sideways: a swipe. Otherwise ignore (no page to scroll).
    if (Math.abs(dx) < Math.abs(dy) || busy || !current) { gesture.cancelled = true; return; }
    gesture.dragging = true;
  }
  if (gesture.cancelled) return;
  e.preventDefault();
  // Nothing behind to go back to: resist, like a rubber band.
  const resist = dx > 0 && !history.length;
  gesture.dx = resist ? dx * 0.25 : dx;
  gesture.samples.push([Date.now(), t.clientX]);
  if (gesture.samples.length > 5) gesture.samples.shift();
  current.el.style.transform = `translateX(${gesture.dx}px)`;
  if (gesture.dx < 0) showPeek(1, gesture.dx);
  else if (history.length) showPeek(-1, gesture.dx);
  else clearPeek();
}, { passive: false });

addEventListener("touchend", (e) => {
  lastTouch = Date.now();
  const g = gesture;
  gesture = null;
  if (!g) return;
  clearTimeout(g.hold);
  if (g.held) return;

  if (g.dragging && !g.cancelled) {
    const s = g.samples;
    const speed = s.length > 1 ? (s[s.length - 1][1] - s[0][1]) / Math.max(1, s[s.length - 1][0] - s[0][0]) : 0;
    const goNext = g.dx < -SWIPE_MIN || speed < -SWIPE_FLICK;
    const goPrev = (g.dx > SWIPE_MIN || speed > SWIPE_FLICK) && history.length;
    const el = current.el;
    if (goNext || goPrev) {
      const swipe = { offset: g.dx, speed: Math.abs(speed), cover: peek?.el };
      peek = null; // show() replaces it with the real slide, in the same place
      if (swipe.cover) setTimeout(() => swipe.cover.remove(), 8000); // just in case
      // The photo stays where the finger left it until the next one is ready;
      // the transition then carries it off. If nothing comes, put it back.
      setTimeout(() => { if (current?.el === el) el.style.transform = ""; }, 8000);
      (goNext ? advance : goBack)({ swipe });
    } else {
      // Not far enough: settle back.
      el.animate([{ transform: `translateX(${g.dx}px)` }, { transform: "none" }],
        { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
      el.style.transform = "";
      clearPeek(true);
    }
    return;
  }
  if (g.cancelled) return;

  // A tap. Wait a moment to see whether a second tap follows.
  const t = e.changedTouches[0];
  const now = Date.now();
  if (lastTap && now - lastTap.t < DOUBLE_TAP_MS && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 40) {
    clearTimeout(tapTimer);
    lastTap = null;
    favoriteAt(t.clientX, t.clientY);
    return;
  }
  lastTap = { t: now, x: t.clientX, y: t.clientY };
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => {
    lastTap = null;
    if (!document.body.classList.contains("controls")) activateControls();
    else hideControls(true);
  }, DOUBLE_TAP_MS);
});
addEventListener("touchcancel", () => {
  if (gesture?.dragging && current) current.el.style.transform = "";
  clearPeek();
  if (gesture) clearTimeout(gesture.hold);
  gesture = null;
});

// --- Pause and play ---------------------------------------------------------
// While paused, the options stay on screen (with Play) until Play is chosen;
// then the slideshow carries on and everything fades away.

let paused = false;
function setPlayButton() {
  const b = $("playpause");
  b.classList.toggle("is-paused", paused);
  b.setAttribute("aria-label", paused ? "Play" : "Pause");
  b.title = paused ? (touch ? "Play" : "Play (Space)") : (touch ? "Pause" : "Pause (Space)");
}
// "Paused" or "Playing" under the button for a moment, as in the Mac app.
function showBadge(text) {
  const b = $("badge");
  b.textContent = text;
  b.getAnimations().forEach((a) => a.cancel());
  b.animate([
    { opacity: 0, transform: "translateX(-50%) scale(0.85)" },
    { opacity: 1, transform: "translateX(-50%) scale(1.05)", offset: 0.12 },
    { opacity: 1, transform: "translateX(-50%) scale(1)", offset: 0.2 },
    { opacity: 1, transform: "translateX(-50%) scale(1)", offset: 0.75 },
    { opacity: 0, transform: "translateX(-50%) scale(0.96)" },
  ], { duration: 1600, easing: "ease-out" });
}
$("paused-pill").textContent = `❚❚  Paused · ${touch ? "tap ▶ to play" : "Space to play"}`;
function pause() {
  if (paused || !current) return;
  paused = true;
  clearTimeout(timer);
  runRing(0);
  showBadge("❚❚  Paused");
  stage.querySelectorAll(".slide img").forEach((img) => img.getAnimations().forEach((a) => a.pause()));
  document.body.classList.add("paused");
  setPlayButton();
  activateControls();
}
function play() {
  if (!paused) return;
  paused = false;
  document.body.classList.remove("paused");
  setPlayButton();
  showBadge("▶  Playing");
  stage.querySelectorAll(".slide img").forEach((img) => img.getAnimations().forEach((a) => a.play()));
  keepAwake();
  schedule();
  activateControls(); // fades with everything else once the mouse rests
}
$("playpause").onclick = () => (paused ? play() : pause());

// --- Double-tap or double-click: add to Favorites, with a heart that pops ---

function favoriteAt(x, y) {
  if (!current) return;
  popHeart(x, y);
  if (isFavorite(current.photo)) note("Already in Favorites ♥", 3);
  else toggleFavorite();
}
function popHeart(x, y) {
  const h = document.createElement("div");
  h.className = "heart-pop";
  h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.9 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3.4 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3Z"/></svg>';
  h.style.left = `${x}px`;
  h.style.top = `${y}px`;
  document.body.append(h);
  h.animate([
    { transform: "translate(-50%, -50%) scale(0.3)", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1.15)", opacity: 0.95, offset: 0.25 },
    { transform: "translate(-50%, -50%) scale(1)", opacity: 0.95, offset: 0.45 },
    { transform: "translate(-50%, -60%) scale(1.05)", opacity: 0 },
  ], { duration: 950, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }).finished.then(() => h.remove());
}
addEventListener("dblclick", (e) => {
  if (fromTouch() || !touchTarget(e) || settingsOpen()) return;
  favoriteAt(e.clientX, e.clientY);
});

// --- First visit on a touch screen: a short guide to the gestures ----------

function showCoach() {
  if (!touch || localStorage.getItem(STORE + "-coached")) return;
  $("coach").hidden = false;
}
function closeCoach() {
  $("coach").hidden = true;
  localStorage.setItem(STORE + "-coached", "1");
  activateControls();
}
$("coach-ok").onclick = closeCoach;
$("prev").onclick = () => { goBack(); activateControls(); };
$("next").onclick = () => { advance(); activateControls(); };
$("dislike").onclick = () => toggleDislikeMenu();
$("hide-photo").onclick = () => hideCurrent(false);
$("hide-person").onclick = () => hideCurrent(true);
$("sleep-wake").onclick = wakeUntilMorning;
document.addEventListener("fullscreenchange", updateHint);
document.addEventListener("webkitfullscreenchange", updateHint);
$("fullscreen").onclick = fullscreenButton;
$("gear").onclick = () => (settingsOpen() ? closeSettings() : openSettings());
$("download").onclick = download;
$("favorite").onclick = toggleFavorite;
$("fav-export").onclick = exportFavorites;
$("fav-import").onclick = () => $("fav-file").click();
$("fav-file").onchange = (e) => { const f = e.target.files?.[0]; if (f) importFavorites(f); e.target.value = ""; };
$("done").onclick = closeSettings;
$("settings").addEventListener("click", (e) => { if (e.target.id === "settings") closeSettings(); });

// --- Not for me (👎): hide a photo or a photographer, for good -------------
// Kept in this browser: only the photo's ID or the photographer's username
// (with a name, to show in Settings).

const UNWANTED = STORE + "-hidden";
let unwanted = { photos: [], people: [] };
try { unwanted = { photos: [], people: [], ...JSON.parse(localStorage.getItem(UNWANTED) || "{}") }; } catch { /* keep empty */ }
function saveUnwanted() {
  try { localStorage.setItem(UNWANTED, JSON.stringify(unwanted)); } catch { /* storage full */ }
}
function isUnwanted(photo) {
  return unwanted.photos.some((p) => p.id === photo.id) || (!!photo.username && unwanted.people.some((p) => p.username === photo.username));
}

function toggleDislikeMenu(open = $("dislike-menu").hidden) {
  if (open && !current) return;
  $("dislike-menu").hidden = !open;
  $("dislike").setAttribute("aria-expanded", open);
  if (open) {
    $("hide-person").textContent = `Hide all by ${current.photo.name}`;
    $("hide-person").hidden = !current.photo.username;
    activateControls();
  }
}
function hideCurrent(person) {
  if (!current) return;
  const p = current.photo;
  if (person) {
    if (!unwanted.people.some((x) => x.username === p.username)) unwanted.people.push({ username: p.username, name: p.name });
  } else if (!unwanted.photos.some((x) => x.id === p.id)) {
    unwanted.photos.push({ id: p.id, title: p.title });
  }
  saveUnwanted();
  toggleDislikeMenu(false);
  // Hidden favorites leave Favorites too.
  const before = favorites.length;
  favorites = favorites.filter((f) => !isUnwanted(f));
  if (favorites.length !== before) {
    saveFavorites();
    catalogue.photos.favorites = favorites;
    updateFavoritesLabel();
  }
  // Out of everything already lined up, and on to the next photo.
  history = history.filter((h) => !isUnwanted(h.photo));
  forward = forward.filter((h) => !isUnwanted(h.photo));
  if (upcoming && isUnwanted(upcoming.item.photo)) upcoming = null;
  feed.decks = {};
  note(person ? `Hidden: all photos by ${escapeHTML(p.name)}` : "Hidden: you won't see this photo again");
  updateUnwantedSummary();
  advance();
}
function updateUnwantedSummary() {
  const n = unwanted.photos.length, m = unwanted.people.length;
  const parts = [];
  if (n) parts.push(`${n} ${n === 1 ? "photo" : "photos"}`);
  if (m) parts.push(`${m} ${m === 1 ? "photographer" : "photographers"}`);
  const el = $("hidden-summary");
  el.textContent = parts.length ? parts.join(" and ") : "Nothing hidden. Use 👎 on a photo you'd rather not see.";
  el.title = [...unwanted.people.map((p) => `All by ${p.name}`), ...unwanted.photos.map((p) => p.title)].join("\n");
  $("unhide").hidden = !parts.length;
}
function unhideAll() {
  unwanted = { photos: [], people: [] };
  saveUnwanted();
  feed.decks = {};
  updateUnwantedSummary();
}
function escapeHTML(t) { return String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); }

// --- ‹ and › either side of Pause / Play ----------------------------------

function updateEdges() { $("prev").disabled = !history.length; }

// --- Where in the world: a small map and the local time there -------------
// The map is made of OpenStreetMap tiles around the photo's position; the
// time zone comes with the photo list (looked up by the builder).

const MAP_ZOOM = 5, TILE = 128; // 256-pixel tiles shown at half size: sharp on Retina
function renderWorld(photo) {
  const loc = photo.location;
  const world = $("world");
  const hasMap = loc?.lat != null;
  world.hidden = !hasMap && !loc?.tz;
  $("world-map").hidden = !hasMap;
  if (hasMap) {
    const box = $("world-map");
    box.href = $("place").href;
    const w = box.clientWidth || 112, h = box.clientHeight || 72;
    const n = 2 ** MAP_ZOOM;
    const x = ((loc.lng + 180) / 360) * n;
    const lat = Math.max(-85, Math.min(85, loc.lat)) * Math.PI / 180;
    const y = ((1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2) * n;
    const left = x * TILE - w / 2, top = y * TILE - h / 2;
    const tiles = box.querySelector(".tiles");
    tiles.replaceChildren();
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + h) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const img = new Image();
        img.alt = "";
        img.src = `https://tile.openstreetmap.org/${MAP_ZOOM}/${((tx % n) + n) % n}/${ty}.png`;
        img.style.left = `${tx * TILE - left}px`;
        img.style.top = `${ty * TILE - top}px`;
        tiles.append(img);
      }
    }
  }
  updateWorldTime();
}
function updateWorldTime() {
  const tz = current?.photo.location?.tz;
  const t = $("world-time");
  t.textContent = "";
  if (!tz) return;
  try {
    const now = new Date();
    const there = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz });
    const wall = (zone) => new Date(now.toLocaleString("en-US", { timeZone: zone }));
    const diff = Math.round((wall(tz) - wall(undefined)) / 900000) * 15; // minutes, to the quarter hour
    const abs = Math.abs(diff), hours = Math.floor(abs / 60), mins = abs % 60;
    const amount = hours === 0 ? `${mins} minutes`
      : `${hours}${mins === 30 ? "½" : ""} ${hours === 1 && mins !== 30 ? "hour" : "hours"}${mins && mins !== 30 ? ` ${mins} minutes` : ""}`;
    t.textContent = `${there} there · ${diff === 0 ? "same time as here" : `${amount} ${diff > 0 ? "ahead" : "behind"}`}`;
  } catch { /* an unknown time zone */ }
}
setInterval(updateWorldTime, 30000);

// --- Zen mode: calming photos, a slower pace and calming sound -------------
// The research behind the choices: docs/zen-mode-research.md in the Mac app.

const ZEN_SOUNDS = [["ocean", "Ocean waves"], ["rain", "Gentle rain"], ["birds", "Birdsong"], ["tones", "Soft tones"],
  ["lofi", "Lo-fi beats"], ["off", "No sound"]];
/** False for a photo that isn't calming: very dark, or a loud red or magenta
 *  (judged by the average colour Unsplash sends with every photo). */
function zenSuits(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  if (!m) return true;
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const s = max ? d / max : 0;
  if (max < 0.12) return false;
  let hue = 0;
  if (d) hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  return !(s > 0.5 && max > 0.3 && (hue < 25 || hue > 290));
}

// The sound is made in the browser as it plays (zen-sound.js). Browsers only
// start sound after a click, tap or key, so it may wait for one. The sound
// engine is asked to start right inside that click, tap or key (no waiting
// first), or Safari and Chrome keep it silent.
let audio = null, audioCtx = null, audioReady = null, audioStop = null, audioWaiting = false;
function zenSoundWanted() { return (settings.zen || settings.soundAlways) && settings.zenSound !== "off" && !sleeping; }
/** The sound engine, set up once (null where the browser can't). */
function ensureAudio() {
  audioReady ??= (async () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !("audioWorklet" in AC.prototype)) return null;
    // iPhone and iPad: play even when the ring switch is on silent.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* older Safari */ }
    audioCtx = new AC();
    await audioCtx.audioWorklet.addModule("zen-sound.js");
    const node = new AudioWorkletNode(audioCtx, "zen-sound", { numberOfInputs: 0, outputChannelCount: [2] });
    node.connect(audioCtx.destination);
    audio = { ctx: audioCtx, node };
    return audio;
  })().catch(() => null); // no sound here; the photos carry on
  return audioReady;
}
/** Asks the sound engine to start. Never waited on: a browser that wants a
 *  click first leaves the request pending until then. */
function startAudio() {
  if (!audioCtx || audioCtx.state === "running") return;
  audioCtx.resume().then(() => { audioWaiting = audioCtx.state !== "running"; }, () => {});
}
async function updateZenSound() {
  if (!zenSoundWanted()) {
    audioWaiting = false;
    if (audio && !audioStop) {
      audio.node.port.postMessage({ volume: 0 });
      audioStop = setTimeout(() => { if (!zenSoundWanted()) audio.ctx.suspend(); audioStop = null; }, 2000);
    }
    return;
  }
  clearTimeout(audioStop);
  audioStop = null;
  const a = await ensureAudio();
  if (!a || !zenSoundWanted()) return;
  a.node.port.postMessage({ sound: settings.zenSound, volume: settings.zenVolume });
  if (a.ctx.state === "running") { audioWaiting = false; return; }
  audioWaiting = true;
  startAudio();
  // Still silent a moment later: the browser is waiting for a click, tap or key.
  await new Promise((r) => setTimeout(r, 400));
  if (audioWaiting && zenSoundWanted() && a.ctx.state !== "running" && !settingsOpen())
    note(`${settings.zen ? "Zen mode · " : ""}${touch ? "tap for sound" : "click or press a key for sound"}`, 6);
}
// Any click, tap or key lets a waiting sound start.
for (const type of ["pointerdown", "pointerup", "click", "keydown", "touchend"]) {
  addEventListener(type, () => { if (zenSoundWanted()) startAudio(); }, true);
}
function zenChanged() {
  document.body.classList.toggle("zen", settings.zen);
  $("zen-sound-row").classList.toggle("off", !settings.zen && !settings.soundAlways);
  $("zen-topics-note").hidden = !settings.zen;
  $("seconds-label").textContent = settings.zen && settings.seconds < 30 ? "30 seconds · Zen" : durationTitle(settings.seconds);
  updateZenSound();
}

// --- Weather in the corner (Open-Meteo: free, no key, no Unsplash requests) --

// In portrait the credit lifts above the weather and clock (see styles.css).
new ResizeObserver(() => {
  const h = $("corner").offsetHeight;
  document.documentElement.style.setProperty("--corner-lift", h ? `${h + 14}px` : "0px");
}).observe($("corner"));

const WEATHERS = [["off", "Off"], ["temp", "Temperature"], ["tempSky", "Temperature and sky"]];
const WEATHER_STORE = STORE + "-weather";
let weatherTimer = null;
function fahrenheit() {
  if (typeof settings.fahrenheit === "boolean") return settings.fahrenheit;
  const region = (navigator.language || "").split("-")[1] || "";
  return ["US", "LR", "MM", "BS", "BZ", "KY", "PW", "FM", "MH"].includes(region.toUpperCase());
}
function sky(code, day) {
  const map = {
    0: [day ? "☀️" : "🌙", "Clear"], 1: [day ? "🌤️" : "🌙", "Mostly clear"], 2: [day ? "⛅️" : "☁️", "Partly cloudy"],
    3: ["☁️", "Cloudy"], 45: ["🌫️", "Fog"], 48: ["🌫️", "Fog"], 51: ["🌦️", "Drizzle"], 53: ["🌦️", "Drizzle"], 55: ["🌦️", "Drizzle"],
    56: ["🌧️", "Freezing rain"], 57: ["🌧️", "Freezing rain"], 66: ["🌧️", "Freezing rain"], 67: ["🌧️", "Freezing rain"],
    61: ["🌧️", "Rain"], 63: ["🌧️", "Rain"], 65: ["🌧️", "Heavy rain"], 71: ["🌨️", "Snow"], 73: ["🌨️", "Snow"], 75: ["🌨️", "Snow"], 77: ["🌨️", "Snow"],
    80: ["🌦️", "Showers"], 81: ["🌦️", "Showers"], 82: ["🌧️", "Heavy showers"], 85: ["🌨️", "Snow showers"], 86: ["🌨️", "Snow showers"],
    95: ["⛈️", "Thunderstorm"], 96: ["⛈️", "Thunderstorm, hail"], 99: ["⛈️", "Thunderstorm, hail"],
  };
  return map[code] || ["🌡️", ""];
}
function lastWeather() { try { return JSON.parse(localStorage.getItem(WEATHER_STORE) || "null"); } catch { return null; } }
function renderWeather() {
  const b = $("weather");
  const place = settings.weatherPlace;
  const w = lastWeather();
  const show = settings.weather !== "off" && place && w && w.place === place.name && !sleeping;
  b.hidden = !show;
  if (!show) return;
  const f = fahrenheit();
  let n = Math.round(f ? w.celsius * 9 / 5 + 32 : w.celsius);
  if (Object.is(n, -0)) n = 0;
  const [icon, words] = sky(w.code, w.isDay);
  b.textContent = `${icon} ${n}°${f ? "F" : "C"}${settings.weather === "tempSky" && words ? ` ${words}` : ""}`;
  b.href = forecastLink(place);
  b.title = `Weather in ${place.name} · click for the full forecast on AccuWeather`;
}
/** The full forecast for the place, on AccuWeather (free, worldwide; the
 *  most-visited weather site after weather.com, with fewer complaints about
 *  ads). Its location search takes "latitude,longitude" and goes straight to
 *  the nearest town's forecast page, so no key or lookup is needed. It opens
 *  as an ordinary link in a new tab, which works the same on Android, iPhone,
 *  iPad and computers, and from the Home Screen app too. */
function forecastLink(place) {
  const q = `${place.lat.toFixed(4)},${place.lng.toFixed(4)}`;
  return `https://www.accuweather.com/en/search-locations?query=${q}`;
}
async function updateWeather(force = false) {
  clearTimeout(weatherTimer);
  weatherTimer = setTimeout(updateWeather, 5 * 60_000);
  renderWeather();
  const place = settings.weatherPlace;
  if (settings.weather === "off" || !place || sleeping || document.hidden) return;
  const w = lastWeather();
  if (!force && w && w.place === place.name && Date.now() - w.fetched < 30 * 60_000) return;
  try {
    const q = new URLSearchParams({ latitude: place.lat.toFixed(4), longitude: place.lng.toFixed(4), current: "temperature_2m,weather_code,is_day" });
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
    const c = (await r.json())?.current;
    if (typeof c?.temperature_2m !== "number") return;
    localStorage.setItem(WEATHER_STORE, JSON.stringify({ celsius: c.temperature_2m, code: c.weather_code, isDay: c.is_day !== 0, fetched: Date.now(), place: place.name }));
    renderWeather();
  } catch { /* offline: keep the last reading */ }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) updateWeather(); });

/** Finds a place with Open-Meteo's free geocoding: "Portland", or "Portland,
 *  Maine" (the part after a comma picks among places of the same name). */
async function findPlace(text) {
  const parts = text.split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  const hint = parts.slice(1).join(" ").toLowerCase();
  const q = new URLSearchParams({ name: parts[0], count: "10", language: "en", format: "json" });
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`);
  const results = (await r.json())?.results || [];
  const words = (x) => ["admin1", "admin2", "country", "country_code"].map((k) => x[k] || "").join(" ").toLowerCase();
  const pick = !hint ? results[0] : results.find((x) => hint.split(/\s+/).every((h) => words(x).includes(h)));
  if (!pick) return null;
  const label = [pick.name];
  if (pick.admin1 && pick.admin1 !== pick.name) label.push(pick.admin1);
  if (pick.country) label.push(pick.country);
  return { name: label.join(", "), lat: pick.latitude, lng: pick.longitude };
}
async function setWeatherPlace(text) {
  const notePlace = (t) => { $("weather-note").textContent = t; };
  if (!text.trim()) return notePlace("Type a town or city first.");
  notePlace("Looking it up…");
  try {
    const place = await findPlace(text);
    if (!place) return notePlace(`Couldn't find “${text.trim()}”. Try adding the state or country after a comma.`);
    settings.weatherPlace = place;
    if (settings.weather === "off") settings.weather = "tempSky";
    saveSettings();
    buildWeatherSettings();
    notePlace(`Showing the weather for ${place.name}.`);
    updateWeather(true);
  } catch {
    notePlace("Couldn't reach the weather service. Check the connection and try again.");
  }
}
function buildWeatherSettings() {
  segmented($("weather-style"), WEATHERS, "weather", () => updateWeather());
  const unit = $("weather-unit");
  unit.replaceChildren();
  for (const [f, t] of [[true, "°F"], [false, "°C"]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.setAttribute("aria-pressed", fahrenheit() === f);
    b.onclick = () => { settings.fahrenheit = f; saveSettings(); buildWeatherSettings(); renderWeather(); };
    unit.append(b);
  }
  if (settings.weatherPlace && document.activeElement !== $("weather-place")) $("weather-place").value = settings.weatherPlace.name;
  if (!$("weather-note").textContent) {
    $("weather-note").textContent = settings.weatherPlace ? `For ${settings.weatherPlace.name}.` : "Only the place you type is sent, to Open-Meteo, to find it on the map.";
  }
}

// --- Sleep overnight: a black screen between the chosen times -------------
// No photos load while asleep. Space (or "Show photos anyway") shows photos
// until the morning; in the morning a fresh photo fades in by itself.

let sleeping = false, sleepOverride = false;
function minutesOf(hhmm) { const [h, m] = (hhmm || "0:0").split(":").map(Number); return h * 60 + (m || 0); }
function sleepHours(at = new Date()) {
  if (!settings.sleep) return false;
  const now = at.getHours() * 60 + at.getMinutes(), from = minutesOf(settings.sleepFrom), to = minutesOf(settings.sleepTo);
  if (from === to) return false;
  return from > to ? now >= from || now < to : now >= from && now < to;
}
function wakeTimeText() {
  const [h, m] = settings.sleepTo.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function checkSleep() {
  const hours = sleepHours();
  if (!hours) sleepOverride = false; // the morning: the override has done its job
  const should = hours && !sleepOverride;
  if (should === sleeping) return;
  sleeping = should;
  document.body.classList.toggle("sleeping", sleeping);
  $("sleep").hidden = !sleeping;
  $("sleep-text").textContent = `Sleeping until ${wakeTimeText()}.`;
  if (sleeping) {
    clearTimeout(timer);
    upcoming = null;
    if (paused) play();
    toggleDislikeMenu(false);
  } else if (!current) {
    if (!settingsOpen()) start();
  } else {
    // Awake: a fresh photo fades in.
    advance();
  }
  updateZenSound();
  renderWeather();
  updateClock();
}
function wakeUntilMorning() {
  sleepOverride = true;
  checkSleep();
}
setInterval(checkSleep, 30000);

// --- Taking categories off the list (Settings › Edit list) ----------------

let editingTopics = false;
function setEditingTopics(on) {
  editingTopics = on;
  $("topics").classList.toggle("editing", on);
  $("edit-bar").hidden = !on;
  $("edit-topics").textContent = on ? "Done editing" : "Edit list";
  updateRestoreButton();
}
function removeTopic(slug) {
  if (PERMANENT.includes(slug)) return;
  const words = searchWords(slug);
  if (words != null) {
    // Your own searches leave the list for good; type them again to add back.
    settings.searches = settings.searches.filter((w) => w !== words);
    saveSearchPhotos();
    addSearchCategories();
  } else {
    settings.removed = [...new Set([...(settings.removed || []), slug])];
  }
  const wasOn = settings.topics.includes(slug);
  settings.topics = settings.topics.filter((s) => s !== slug);
  saveSettings();
  buildTopics();
  if (wasOn) topicsChanged();
}
function updateRestoreButton() {
  const n = (settings.removed || []).length;
  const b = $("restore-topics");
  b.hidden = !n;
  b.textContent = `Bring back ${n} removed`;
}

// --- Start ------------------------------------------------------------------

function start() {
  checkSleep();
  if (sleeping) return; // the first photo comes in the morning
  const item = feed.next();
  if (!item) { status("No photos yet. Please try again in a little while."); return; }
  status("Loading photos…");
  show(item, { quick: true });
  keepAwake();
  flashHint();
  setTimeout(showCoach, 2500);
  if (offline) note("You're offline. Showing photos seen recently on this device.", 8);
}

await loadCatalogue();
addFavoritesCategory();
addSearchCategories();
applyFilter();
updateClock();
setPlayButton();
updateHint();
buildSettings();
checkSleep();
zenChanged();
updateWeather();
if (firstVisit) {
  // First visit: choose categories first.
  $("welcome").hidden = false;
  $("done").textContent = "Start";
  setTopicsOpen(true); // the first thing to choose
  saveSettings();
  openSettings();
} else {
  start();
}
refreshSearches().then(sayWaiting);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
