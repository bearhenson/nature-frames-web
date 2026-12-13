// Nature Frames · Web: a full-screen slideshow of Unsplash photos in the
// categories the visitor chooses. The photo list (data/catalogue.json) is
// built every few hours by a GitHub Action; this page never calls the
// Unsplash API and holds no key. Images are hotlinked from Unsplash.

const UTM = "utm_source=nature_frames&utm_medium=referral";
const STORE = "natureframes-web";
const CREDIT_SECONDS = 8;     // how long the credit stays on each new photo
const CONTROLS_SECONDS = matchMedia("(hover: none)").matches ? 5 : 3.5; // after the mouse stops, or a tap
const HISTORY = 12;           // photos ← can go back through
const OFFLINE_KEEP = 100;     // recently shown photos remembered for offline
const FAVORITES_KEEP = 1000;  // favorites kept in this browser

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

const defaults = { seconds: 15, awakeMinutes: 10, topics: ["nature"], transition: "crossFade", filter: "original", clock: "off", night: "off" };
const firstVisit = !localStorage.getItem(STORE);
const settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || "{}") };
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
// Both read and write the same file ("Nature Frames Favorites.json"): the
// photos' details as kept here, plus the category each came from. Importing
// adds only the photos not already in Favorites.

const FAVORITES_FORMAT = "nature-frames-favorites";

function exportFavorites() {
  if (!favorites.length) return favNote("No Favorites to export yet.");
  const file = {
    format: FAVORITES_FORMAT, version: 1, app: "Nature Frames Web", exported: new Date().toISOString(),
    favorites: favorites.map(({ from, ...p }) => ({ ...p, category: from ?? null })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "Nature Frames Favorites.json" });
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
    return favNote("That isn't a Nature Frames Favorites file.");
  }
  const str = (v) => (typeof v === "string" ? v : null);
  const have = new Set(favorites.map((p) => p.id));
  const added = [];
  for (const p of list) {
    const raw = str(p?.raw), page = str(p?.page), profile = str(p?.profile), id = str(p?.id);
    // Only Unsplash photos, linking to Unsplash.
    if (!id || have.has(id) || !raw?.startsWith("https://images.unsplash.com/")
        || !page?.startsWith("https://unsplash.com/") || !profile?.startsWith("https://unsplash.com/")) continue;
    const loc = p.location && str(p.location.name)
      ? { name: p.location.name, ...(typeof p.location.lat === "number" && typeof p.location.lng === "number" && { lat: p.location.lat, lng: p.location.lng }) }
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
    const chosen = [...new Set(settings.topics.map((s) => (s === "now" ? now : s)))].filter((s) => s && available.includes(s));
    // None chosen shows every listed category (Favorites only when picked).
    if (chosen.length) return chosen;
    const all = available.filter((s) => s !== "favorites" && !isHidden(s));
    return all.length ? all : available;
  },
  reset() { this.turn = []; this.decks = {}; },
  next() {
    const slugs = this.activeSlugs();
    if (!slugs.length) return null;
    for (let tries = 0; tries < 40; tries++) {
      if (!this.turn.length) this.turn = shuffle([...slugs]);
      const slug = this.turn.pop();
      if (!this.decks[slug]?.length) this.decks[slug] = shuffle([...catalogue.photos[slug]]);
      const photo = this.decks[slug].pop();
      // The same photo can sit in two categories; don't repeat it soon.
      if (this.recentIds.includes(photo.id) && tries < 30) continue;
      // Night mode: pass over bright photos (by Unsplash's main colour).
      if (nightNow() && brightness(photo.color) > 0.45 && tries < 25) continue;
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
  const fill = Math.max(innerWidth, innerHeight * (p.w / p.h)) * Math.min(devicePixelRatio || 1, 2);
  const w = quick ? Math.min(1600, WIDTHS.find((s) => s >= fill) ?? 1600) : WIDTHS.find((s) => s >= fill) ?? 3000;
  // auto=format sends AVIF or WebP to browsers that take them: much smaller.
  return `${p.raw}${p.raw.includes("?") ? "&" : "?"}w=${w}&q=75&auto=format&fit=max`;
}
function withUTM(url) { return url + (url.includes("?") ? "&" : "?") + UTM; }
function categoryTitle(slug) { return catalogue.categories.find((c) => c.slug === slug)?.title; }
function isHidden(slug) { return !!catalogue.categories.find((c) => c.slug === slug)?.hidden; }
/** Where a category's "More … photos" link goes on Unsplash. */
function categoryURL(cat) {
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
  await img.decode();
  return img;
}

// The next photo loads in the background while this one shows, so the
// change is instant.
let upcoming = null; // { item, img: Promise<Image|null> }
function prepareNext() {
  if (upcoming || forward.length) return;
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
  renderCredit();
  flashCredit();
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
  const duration = (settings.seconds + 4) * 1000;
  const overflow = (photo.w / photo.h) / (innerWidth / innerHeight);
  if (overflow > 1.25) {
    const [from, to] = Math.random() < 0.5 ? ["0%", "100%"] : ["100%", "0%"];
    img.animate([{ objectPosition: `${from} 50%`, transform: "scale(1.02)" },
                 { objectPosition: `${to} 50%`, transform: "scale(1.06)" }],
      { duration, easing: "ease-in-out", fill: "forwards" });
    return;
  }
  img.style.transformOrigin = `${20 + Math.random() * 60}% ${20 + Math.random() * 60}%`;
  img.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }],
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

function schedule(seconds = settings.seconds) {
  clearTimeout(timer);
  if (!paused) timer = setTimeout(() => advance(), seconds * 1000);
}

async function advance(opts = {}) {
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
  if (busy || !history.length) return;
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
  const title = slug === "favorites" ? ["♥ Favorites", categoryTitle(home)].filter(Boolean).join(" · ") : categoryTitle(slug);
  $("kicker").textContent = title || "Unsplash";
  updateHeart();
  $("title").textContent = photo.title;
  const byline = $("byline");
  byline.textContent = "Photo by ";
  byline.append(link(photo.name, withUTM(photo.profile)), " on ", link("Unsplash", withUTM("https://unsplash.com/")));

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

  const links = $("links");
  links.replaceChildren();
  const pills = [
    [`More by ${photo.name}`, withUTM(photo.profile)],
    ["This photo & related images", withUTM(photo.page)],
  ];
  const cat = catalogue.categories.find((c) => c.slug === home);
  if (cat && home !== "recent" && home !== "favorites") {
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
  if (paused) return; // the options stay until Play is chosen
  if (!now && (settingsOpen() || document.querySelector("#chrome:hover, #credit:hover"))) {
    controlsTimer = setTimeout(hideControls, 1000);
    return;
  }
  document.body.classList.remove("controls");
  document.body.classList.add("idle");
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

// --- Download: Unsplash's own download link (it credits the photographer) --

function download() {
  if (!current) return;
  const p = current.photo;
  const a = link("", `https://unsplash.com/photos/${p.id}/download?force=true&${UTM}`);
  a.target = "_self";
  a.download = "";
  document.body.append(a);
  a.click();
  a.remove();
  const md = creditsNote(p, current.slug);
  const blob = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
  note(`Downloading from Unsplash · <a href="${blob}" download="${fileBase(p)}.md">Save the credits note</a>`, 8);
}

function fileBase(p) {
  const slug = (s, n) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, n).replace(/-$/, "");
  return `${slug(p.title, 50) || "photo"}-by-${slug(p.name, 30) || "unknown"}-${p.id}`;
}

function creditsNote(p, slug) {
  const esc = (s) => s.replace(/[[\]]/g, "\\$&");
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
    `_Saved from Nature Frames · Web on ${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}._`, "");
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

  const topics = $("topics");
  topics.replaceChildren();
  // Favorites, then "Right now" (when there are photos for it), then the
  // categories; the time-and-season ones are only reached through Right now.
  const listed = catalogue.categories.filter((c) => !c.hidden);
  const hasMoments = catalogue.categories.some((c) => c.hidden && catalogue.photos[c.slug]?.length);
  if (hasMoments) listed.splice(listed[0]?.slug === "favorites" ? 1 : 0, 0, { slug: "now", title: "Right now" });
  for (const c of listed) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.dataset.slug = c.slug;
    box.checked = settings.topics.includes(c.slug);
    box.onchange = () => {
      settings.topics = [...topics.querySelectorAll("input")].filter((b) => b.checked).map((b) => b.dataset.slug);
      saveSettings();
      topicsChanged();
    };
    if (c.slug === "favorites") {
      label.id = "favorites-label";
      label.append(box, "♥ Favorites ", Object.assign(document.createElement("small"), { id: "favorites-count" }));
    } else if (c.slug === "now") {
      label.title = "Sunrise in the morning, sunset in the evening, the night sky at night, and the season in between";
      label.append(box, "🕰 Right now ", Object.assign(document.createElement("small"), { textContent: "(time of day & season)" }));
    } else {
      label.append(box, c.title);
    }
    topics.append(label);
  }
  updateFavoritesLabel();

  segmented($("transition"), TRANSITIONS, "transition", () => {});
  segmented($("filter"), Object.entries(FILTERS).map(([k, [t]]) => [k, t]), "filter", applyFilter);
  segmented($("clock-style"), CLOCKS, "clock", updateClock);

  const night = $("night");
  night.innerHTML = NIGHTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  night.value = NIGHTS.some(([v]) => v === settings.night) ? settings.night : "off";
  night.onchange = () => { settings.night = night.value; saveSettings(); checkNight(); };
}

// The optional clock (Settings › Clock), set to the minute.
const CLOCKS = [["off", "Off"], ["time", "Time"], ["timeAndDate", "Time and date"]];
let clockTimer;
function updateClock() {
  clearTimeout(clockTimer);
  const style = settings.clock;
  $("clock").hidden = style !== "time" && style !== "timeAndDate";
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
  for (const [value, text] of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.setAttribute("aria-pressed", settings[key] === value);
    b.onclick = () => {
      settings[key] = value;
      saveSettings();
      el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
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
    if (item && !busy) show(item);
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
}

// --- Input ------------------------------------------------------------------

// Phones and tablets also send mouse events after a tap; ignore those.
let lastTouch = 0;
const fromTouch = () => Date.now() - lastTouch < 800;

addEventListener("mousemove", () => { if (!fromTouch()) activateControls(); });
addEventListener("keydown", (e) => {
  if (!$("coach").hidden) { if (e.key === "Escape" || e.key === "Enter") closeCoach(); return; }
  if (settingsOpen()) {
    if (e.key === "Escape") closeSettings();
    return;
  }
  if (e.key === " " || e.key === "k" || e.key === "K") { e.preventDefault(); paused ? play() : pause(); }
  else if (e.key === "ArrowRight") { advance(); activateControls(); }
  else if (e.key === "ArrowLeft") { goBack(); activateControls(); }
  else if (e.key === "f" || e.key === "F") toggleFullscreen();
  else if (e.key === "l" || e.key === "L") { toggleFavorite(); }
  else if (e.key !== "Escape") activateControls();
});
stage.addEventListener("click", () => { if (!fromTouch()) activateControls(); });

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
    // While paused, the options stay until Play is chosen.
    if (paused || !document.body.classList.contains("controls")) activateControls();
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
function pause() {
  if (paused || !current) return;
  paused = true;
  clearTimeout(timer);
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
  stage.querySelectorAll(".slide img").forEach((img) => img.getAnimations().forEach((a) => a.play()));
  keepAwake();
  schedule();
  // A moment to see the button change, then everything fades away.
  clearTimeout(controlsTimer);
  controlsTimer = setTimeout(() => hideControls(true), 700);
  clearTimeout(creditTimer);
  creditTimer = setTimeout(() => document.body.classList.remove("credit-on"), 700);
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

// --- Start ------------------------------------------------------------------

function start() {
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
applyFilter();
updateClock();
setPlayButton();
updateHint();
buildSettings();
if (firstVisit) {
  // First visit: choose categories first.
  $("welcome").hidden = false;
  $("done").textContent = "Start";
  saveSettings();
  openSettings();
} else {
  start();
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
