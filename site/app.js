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

const defaults = { seconds: 15, awakeMinutes: 10, topics: ["nature"], transition: "crossFade", filter: "original" };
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
    const chosen = settings.topics.filter((s) => available.includes(s));
    return offline || chosen.length === 0 ? available : chosen;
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
  img.src = imageURL(item.photo, quick);
  await img.decode();
  return img;
}

// The next photo loads in the background while this one shows, so the
// change is instant.
let upcoming = null; // { item, img: Promise<Image|null> }
function prepareNext() {
  if (upcoming || forward.length) return;
  const item = feed.next();
  upcoming = item ? { item, img: preload(item).catch(() => null) } : null;
}

async function show(item, { backward = false, ready = null, quick = false } = {}) {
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
  drift(img, item.photo);
  const old = current?.el;
  await transition(old, el, backward);
  if (old) old.remove();
  if (current && !backward) history = [...history, current].slice(-HISTORY);
  current = { ...item, el };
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

function transition(from, to, backward) {
  const dir = backward ? -1 : 1;
  const opts = (ms) => ({ duration: ms, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "both" });
  if (!from) return to.animate([{ opacity: 0 }, { opacity: 1 }], opts(1200)).finished;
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
  timer = setTimeout(() => advance(), seconds * 1000);
}

async function advance() {
  if (busy || settingsOpen()) return schedule(5);
  if (forward.length) return show(forward.pop());
  if (upcoming) {
    const u = upcoming;
    upcoming = null;
    busy = true;
    const img = await u.img;
    busy = false;
    return show(u.item, { ready: img });
  }
  const item = feed.next();
  if (item) show(item);
}

function goBack() {
  if (busy || !history.length) return;
  forward.push({ photo: current.photo, slug: current.slug });
  const prev = history.pop();
  show({ photo: prev.photo, slug: prev.slug }, { backward: true });
}

function status(text) {
  const s = $("status");
  s.hidden = !text;
  if (text) s.textContent = text;
}

// --- Credit -----------------------------------------------------------------

function renderCredit() {
  const { photo, slug } = current;
  const title = categoryTitle(slug);
  $("kicker").textContent = title || "Unsplash";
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
  const cat = catalogue.categories.find((c) => c.slug === slug);
  if (cat && slug !== "recent") {
    pills.push([cat.user ? `More ${cat.title} photos` : `More ${cat.title.toLowerCase()} photos`,
      withUTM(cat.user ? `https://unsplash.com/@${cat.user}` : `https://unsplash.com/t/${slug}`)]);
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
function hideControls() {
  if (settingsOpen() || document.querySelector("#chrome:hover, #credit:hover")) {
    controlsTimer = setTimeout(hideControls, 1000);
    return;
  }
  document.body.classList.remove("controls");
  document.body.classList.add("idle");
}
const touch = matchMedia("(hover: none)").matches;
const canFullscreen = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function fullscreenElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
function updateHint() {
  const full = !!fullscreenElement();
  $("fullscreen").hidden = !canFullscreen;
  $("hint").textContent = touch ? "Swipe for the previous or next photo   ·   tap to show the controls"
    : full ? "Press Esc to leave full screen   ·   ← → previous / next photo"
    : canFullscreen ? "F for full screen   ·   ← → previous / next photo" : "← → previous / next photo";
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
  const cat = catalogue.categories.find((c) => c.slug === slug);
  const lines = [
    `# ${esc(p.title)}`, "",
    `Photo by [${esc(p.name)}](${withUTM(p.profile)}) on [Unsplash](${withUTM("https://unsplash.com/")})`, "",
    `- **This photo and related images:** [${esc(p.title)} on Unsplash](${withUTM(p.page)})`,
    `- **Photographer:** [${esc(p.name)}](${withUTM(p.profile)}) (more of their work on Unsplash)`,
  ];
  if (cat && slug !== "recent") {
    const url = withUTM(cat.user ? `https://unsplash.com/@${cat.user}` : `https://unsplash.com/t/${slug}`);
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
  for (const c of catalogue.categories) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = settings.topics.includes(c.slug);
    box.onchange = () => {
      settings.topics = [...topics.querySelectorAll("input")].map((b, i) => b.checked && catalogue.categories[i].slug).filter(Boolean);
      saveSettings();
      topicsChanged();
    };
    label.append(box, c.title);
    topics.append(label);
  }

  segmented($("transition"), TRANSITIONS, "transition", () => {});
  segmented($("filter"), Object.entries(FILTERS).map(([k, [t]]) => [k, t]), "filter", applyFilter);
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

function applyFilter() { stage.style.filter = FILTERS[settings.filter]?.[1] ?? "none"; }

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

addEventListener("mousemove", activateControls);
addEventListener("keydown", (e) => {
  if (settingsOpen()) {
    if (e.key === "Escape") closeSettings();
    return;
  }
  if (e.key === "ArrowRight") { advance(); activateControls(); }
  else if (e.key === "ArrowLeft") { goBack(); activateControls(); }
  else if (e.key === "f" || e.key === "F") toggleFullscreen();
  else if (e.key !== "Escape") activateControls();
});
stage.addEventListener("click", activateControls);
let touchX = null;
addEventListener("touchstart", (e) => {
  touchX = e.target.closest("a, button, #settings") ? null : e.touches[0].clientX;
}, { passive: true });
addEventListener("touchend", (e) => {
  if (touchX == null || settingsOpen()) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 60) (dx < 0 ? advance : goBack)();
  else activateControls();
});
document.addEventListener("fullscreenchange", updateHint);
document.addEventListener("webkitfullscreenchange", updateHint);
$("fullscreen").onclick = toggleFullscreen;
$("gear").onclick = () => (settingsOpen() ? closeSettings() : openSettings());
$("download").onclick = download;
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
  if (offline) note("You're offline. Showing photos seen recently on this device.", 8);
}

await loadCatalogue();
applyFilter();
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
