// Builds site/data/catalogue.json: about 30 fresh photos per category from
// the Unsplash API, merged with the photos already on the live site so the
// list grows to a varied pool. Run by the GitHub Action every 3 hours (and
// locally for testing). Visitors only ever read this file, so the access
// key never reaches a browser and visitors cost no API requests.
//
//   UNSPLASH_ACCESS_KEY  the key (from the environment, or .env locally)
//   PREVIOUS_URL         the live catalogue to merge with (optional)
//   CATEGORIES           comma-separated slugs, to fetch only some (testing)
//   NASA_API_KEY         NASA's key, for the NASA category's Astronomy Picture
//                        of the Day (environment or .env; DEMO_KEY without one)
//   (Time zones for the "local time there" line come from Open-Meteo: free, no key.)
//
// Requires Node 18 or later (built-in fetch). No dependencies.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "site/data/catalogue.json");

const KEEP_PER_CATEGORY = 120; // newest first; older photos drop off
const MIN_REMAINING = 8;       // stop early to leave requests for the Mac app

// The categories offered, in the order shown. `nasa` means NASA's own
// imagery, fetched from NASA (see fetchNASA); the rest are searched on
// Unsplash by their name.
export const CATEGORIES = [
  { slug: "nature", title: "Nature" },
  { slug: "travel", title: "Travel" },
  { slug: "animals", title: "Animals" },
  { slug: "nasa", title: "NASA (NASA sites)", nasa: true },   // can't be removed in Edit list
  { slug: "nasa-unsplash", title: "NASA (Unsplash)", user: "nasa" },
  { slug: "wallpapers", title: "Wallpapers" },
  { slug: "architecture-interior", title: "Architecture" },
  { slug: "street-photography", title: "Street Photography" },
  { slug: "people", title: "People" },
  { slug: "film", title: "Film" },
  { slug: "textures-patterns", title: "Textures" },
  { slug: "patterns", title: "Patterns" },
  { slug: "3d-renders", title: "3D Renders" },
  { slug: "experimental", title: "Experimental" },
  { slug: "the-holidays", title: "The Holidays" },
  { slug: "food-drink", title: "Food & Drink" },
  { slug: "fashion-beauty", title: "Fashion & Beauty" },
  { slug: "interiors", title: "Interiors" },
  { slug: "spirituality", title: "Spirituality" },
  { slug: "sports", title: "Sports" },
  { slug: "business-work", title: "Business & Work" },
  { slug: "current-events", title: "Current Events" },
];

// Photos for the time of day and the season, shown by the "Right now"
// category (not listed on their own). Each run refreshes only a couple of
// them, in turn, to spare API requests; empty ones go first.
export const MOMENTS = [
  { slug: "moment-sunrise", title: "Sunrise", query: "sunrise landscape" },
  { slug: "moment-sunset", title: "Sunset", query: "sunset golden hour landscape" },
  { slug: "moment-night", title: "Night sky", query: "night sky stars" },
  { slug: "moment-spring", title: "Spring", query: "spring blossom nature" },
  { slug: "moment-summer", title: "Summer", query: "summer nature landscape" },
  { slug: "moment-autumn", title: "Autumn", query: "autumn leaves forest" },
  { slug: "moment-winter", title: "Winter", query: "winter snow landscape" },
].map((m) => ({ ...m, hidden: true }));

// Zen mode's calming photos: water, greenery and wide views, the same six
// searches as the Mac app's Zen mode. Hidden too, and refreshed in turn.
export const ZEN = [
  { slug: "zen-calm-lake", title: "Calm lake", query: "calm lake" },
  { slug: "zen-misty-forest", title: "Misty forest", query: "misty forest" },
  { slug: "zen-ocean-shore", title: "Ocean shore", query: "ocean shore" },
  { slug: "zen-waterfall", title: "Waterfall", query: "waterfall" },
  { slug: "zen-green-meadow", title: "Green meadow", query: "green meadow" },
  { slug: "zen-mountain-valley", title: "Mountain valley", query: "mountain valley" },
].map((m) => ({ ...m, hidden: true }));
const PER_RUN = 2; // of each hidden list, refreshed per run

/** Which of a hidden list to refresh this run: empty ones first (up to 4),
 *  otherwise two in turn. */
function inTurn(list, previous) {
  const empty = list.filter((m) => !previous.photos?.[m.slug]?.length);
  const run = Math.floor(Date.now() / (3 * 3600 * 1000));
  const turn = [0, 1].map((i) => list[(run * PER_RUN + i) % list.length]);
  return [...new Set([...empty, ...turn])].slice(0, Math.max(PER_RUN, Math.min(empty.length, 4)));
}

// The time zone of each photo's map position, for the "local time there"
// line. Open-Meteo is free, needs no key and takes many places per request;
// it has nothing to do with the Unsplash limit. Only photos without one yet,
// and at most 500 places a run (Open-Meteo allows 600 a minute), so the
// first runs fill in the older photos bit by bit.
const TIME_ZONES_PER_RUN = 500;
async function addTimeZones(photos) {
  const need = [];
  const seen = new Set();
  for (const list of Object.values(photos)) {
    for (const p of list) {
      const l = p.location;
      if (l?.lat != null && !l.tz && !seen.has(p.id)) { seen.add(p.id); need.push(l); }
    }
  }
  let found = 0;
  need.splice(TIME_ZONES_PER_RUN);
  for (let i = 0; i < need.length; i += 100) {
    const batch = need.slice(i, i + 100);
    const q = new URLSearchParams({
      latitude: batch.map((l) => l.lat.toFixed(4)).join(","),
      longitude: batch.map((l) => l.lng.toFixed(4)).join(","),
      timezone: "auto", current: "is_day",
    });
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
      if (!r.ok) { console.log(`time zones: HTTP ${r.status}`); break; }
      const j = await r.json();
      (Array.isArray(j) ? j : [j]).forEach((res, k) => {
        if (res?.timezone && res.timezone !== "GMT") { batch[k].tz = res.timezone; found++; }
      });
    } catch (e) {
      console.log(`time zones: ${e.message}`);
      break;
    }
  }
  // The same photo can sit in two categories: share what was found.
  const byId = new Map();
  for (const list of Object.values(photos)) for (const p of list) if (p.location?.tz) byId.set(p.id, p.location.tz);
  for (const list of Object.values(photos)) for (const p of list) if (p.location?.lat != null && !p.location.tz && byId.has(p.id)) p.location.tz = byId.get(p.id);
  console.log(`time zones: ${found} found for ${need.length} places`);
}

/** A value from the environment, or else from .env (local runs). */
function envValue(name) {
  if (process.env[name]) return process.env[name].trim();
  const env = join(root, ".env");
  if (existsSync(env)) {
    for (const line of readFileSync(env, "utf8").split("\n")) {
      const m = line.match(new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\s]+)`));
      if (m) return m[1];
    }
  }
  return null;
}

function key() {
  const k = envValue("UNSPLASH_ACCESS_KEY");
  if (!k) throw new Error("No UNSPLASH_ACCESS_KEY (set it in the environment or .env)");
  return k;
}

// --- NASA ---------------------------------------------------------------------
// The NASA category is NASA's own imagery, the same three sources as the Mac
// app: the Astronomy Picture of the Day (20 random days; the only request
// that uses the key, NASA_API_KEY or else DEMO_KEY), one NASA Image Library
// search (Hubble, Webb, Mars and more; no key), and the latest EPIC day (the
// whole Earth from DSCOVR; no key). Three requests a run, none of them
// Unsplash's. The key goes only into the APOD request, never into the list.
// Each image keeps the page's compact form, marked `source: "nasa"`, with its
// credit (`name`) and where it came from (`via`).

const NASA_SEARCHES = [
  "hubble", "james webb space telescope", "nebula", "galaxy", "star cluster",
  "mars perseverance", "mars curiosity", "jupiter juno", "saturn cassini",
  "earth observatory", "aurora iss", "apollo earthrise", "solar dynamics observatory",
];
const https = (s) => (s?.startsWith("http://") ? "https://" + s.slice(7) : s);
const slugged = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A sentence or two from NASA's description, to say what the picture shows
 *  (the same rules as the Mac app's NASA.summary). */
function summary(text) {
  if (!text) return null;
  const entities = { "&quot;": '"', "&#39;": "'", "&apos;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&amp;": "&" };
  const t = text.replace(/<[^>]+>/g, " ").replace(/&(quot|#39|apos|lt|gt|nbsp|amp);/g, (m) => entities[m])
    .replace(/\s+/g, " ").trim();
  let out = "";
  for (const s of t.split(/(?<=[.!?])\s+(?=[A-Z"“(])/)) {
    const low = s.toLowerCase();
    if (/^(credit|image credit|photo credit|image:|folder lists)/.test(low) || low.includes("http") || s.length < 12) continue;
    if (out && out.length + s.length > 280) break;
    out += (out ? " " : "") + s;
    if (out.length >= 120) break;
  }
  if (out.length > 300) out = out.slice(0, 280).replace(/\s+\S*$/, "") + "…";
  return out || null;
}

// Library keywords that name an instrument or agency, not what's pictured.
const GENERIC_KEYWORDS = new Set(["nasa", "jpl", "esa", "stsci", "gsfc", "goddard", "hubble", "hubble space telescope",
  "webb", "jwst", "james webb space telescope", "space", "astronomy", "image", "photo", "nasa goddard", "nasa marshall",
  "science", "planetary science"]);
/** What to look up on Wikipedia: a keyword the title names, else the first
 *  specific keyword, else the title. */
function wikiTerm(title, keywords = []) {
  const specific = keywords.map((k) => String(k).trim()).filter((k) => k && k.length < 60 && !GENERIC_KEYWORDS.has(k.toLowerCase()));
  const lower = title.toLowerCase();
  return specific.find((k) => lower.includes(k.toLowerCase())) ?? specific[0] ?? title;
}
// Press events, and maps or charts rather than pictures.
const isEvent = (d, title = "") => /press conference|news conference|briefing|ceremony|panel discussion|\bthis (map|chart|graph|diagram|plot)\b/i.test(d || "")
  || /\b(map|chart|graph|diagram|plot)\b/i.test(title);

function nasaPhoto({ id, kind, title, raw, full, fallback, page, name, profile, via, fit, about, wiki }) {
  return {
    id, title: title ? title[0].toUpperCase() + title.slice(1) : "Untitled",
    color: "#000", w: fit ? 1 : 3, h: fit ? 1 : 2,
    raw, ...(full && full !== raw && { full }), ...(fallback && { fallback }),
    page, name, username: `nasa-${kind}-${slugged(name)}`, profile, location: null,
    source: "nasa", kind, via, ...(fit && { fit: true }),
    ...(about && { about }), wiki: wiki || title,
  };
}

async function getJSON(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(40000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function apod() {
  const q = new URLSearchParams({ api_key: envValue("NASA_API_KEY") || "DEMO_KEY", count: "20" });
  const list = await getJSON(`https://api.nasa.gov/planetary/apod?${q}`);
  return list.filter((a) => a.media_type === "image" && a.date && a.url).map((a) => {
    // A named copyright belongs to that person; otherwise it's NASA's.
    const owner = (a.copyright || "").split(/\s*\n\s*/).join(" ").trim();
    const d = a.date.replace(/-/g, "").slice(2);
    return nasaPhoto({
      id: `nasa-apod-${a.date}`, kind: "apod", title: (a.title || "Astronomy Picture of the Day").trim(),
      raw: https(a.hdurl) || https(a.url), fallback: a.hdurl ? https(a.url) : undefined,
      page: `https://apod.nasa.gov/apod/ap${d}.html`, name: owner || "NASA",
      profile: "https://apod.nasa.gov/apod/archivepix.html", via: "NASA Astronomy Picture of the Day",
      about: summary(a.explanation),
      // "M31: The Andromeda Galaxy" -> "M31"; others whole.
      wiki: /^[^:]{1,20}:/.test(a.title || "") ? a.title.split(":")[0] : (a.title || "").trim(),
    });
  });
}

async function nasaLibrary() {
  const q = pick(NASA_SEARCHES);
  const first = await getJSON(`https://images-api.nasa.gov/search?${new URLSearchParams({ q, media_type: "image", page_size: "50" })}`);
  // A random page among the first few: the best matches come first, and deep
  // pages drift into event photos.
  const pages = Math.max(1, Math.min(Math.floor((first.collection?.metadata?.total_hits ?? 0) / 50), 5));
  const page = 1 + Math.floor(Math.random() * pages);
  const j = page === 1 ? first
    : await getJSON(`https://images-api.nasa.gov/search?${new URLSearchParams({ q, media_type: "image", page_size: "50", page: String(page) })}`);
  const items = (j.collection?.items ?? []).sort(() => Math.random() - 0.5);
  const out = [];
  for (const item of items) {
    if (out.length >= 14) break;
    const d = item.data?.[0], href = item.links?.[0]?.href;
    // Headquarters' photos are mostly events and people.
    // Untitled ones (the title is just the file's ID) are usually snapshots.
    if (!d?.nasa_id || !d.title || d.title.trim() === d.nasa_id || !href?.endsWith(".jpg") || !href.includes("~")
        || d.center === "HQ" || isEvent(d.description, d.title)) continue;
    const base = href.slice(0, href.lastIndexOf("~"));
    // Asset files: <id>~orig.jpg, ~large.jpg… Not every image has a "large"
    // one; it's checked (no key, not counted) and preferred, as it's lighter
    // for visitors. Images with neither are left out.
    const large = await fetch(`${base}~large.jpg`, { method: "HEAD" }).then((r) => r.ok).catch(() => false);
    let name = [d.photographer, d.secondary_creator].map((s) => (s || "").trim()).find(Boolean)
      || (d.center ? `NASA ${d.center}` : "NASA");
    if (!/nasa/i.test(name)) name = `NASA/${name}`; // NASA asks for "NASA/Name"
    out.push(nasaPhoto({
      id: `nasa-lib-${d.nasa_id}`, kind: "library", title: d.title.trim(),
      raw: large ? `${base}~large.jpg` : `${base}~orig.jpg`, full: `${base}~orig.jpg`,
      page: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`, name,
      profile: "https://images.nasa.gov/", via: "NASA Image Library",
      about: summary(d.description), wiki: wikiTerm(d.title.trim(), d.keywords),
    }));
  }
  console.log(`nasa library: "${q}" page ${page}`);
  return out;
}

async function epic() {
  const list = await getJSON("https://epic.gsfc.nasa.gov/api/natural");
  return list.sort(() => Math.random() - 0.5).slice(0, 3).filter((e) => e.image && e.date?.length >= 10).map((e) => {
    const day = e.date.slice(0, 10);
    const archive = `https://epic.gsfc.nasa.gov/archive/natural/${day.replace(/-/g, "/")}`;
    const when = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
    return nasaPhoto({
      id: `nasa-epic-${e.image}`, kind: "epic", title: `The whole Earth, seen from a million miles away, ${when}`,
      raw: `${archive}/jpg/${e.image}.jpg`, full: `${archive}/png/${e.image}.png`,
      page: `https://epic.gsfc.nasa.gov/?date=${day}`, name: "NASA EPIC Team",
      profile: "https://epic.gsfc.nasa.gov/", via: "NASA EPIC camera on DSCOVR", fit: true,
      about: epicAbout(e.centroid_coordinates), wiki: "Deep Space Climate Observatory",
    });
  });
}

function epicAbout(c) {
  let s = "The sunlit side of Earth, photographed by NASA's EPIC camera on the DSCOVR spacecraft, "
    + "which sits a million miles (1.5 million km) away, between Earth and the Sun.";
  if (typeof c?.lat === "number" && typeof c?.lon === "number") {
    s += ` The middle of the picture is over ${Math.abs(c.lat).toFixed(0)}°${c.lat >= 0 ? "N" : "S"}, ${Math.abs(c.lon).toFixed(0)}°${c.lon >= 0 ? "E" : "W"}.`;
  }
  return s;
}

/** About 30 NASA images, mixed. Each source may fail on its own. */
async function fetchNASA() {
  const results = await Promise.allSettled([apod(), nasaLibrary(), epic()]);
  ["apod", "library", "epic"].forEach((n, i) => {
    const r = results[i];
    console.log(r.status === "fulfilled" ? `nasa ${n}: ${r.value.length}` : `nasa ${n}: failed (${r.reason?.message})`);
  });
  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).sort(() => Math.random() - 0.5);
}

function location(l) {
  if (!l) return null;
  const full = (l.name || "").trim();
  const short = [l.city, l.country].map((s) => (s || "").trim()).filter(Boolean).join(", ");
  // Some names are full street addresses; prefer "City, Country" then.
  const name = (full.length > 48 && short) || !full ? short : full;
  if (!name) return null;
  const lat = l.position?.latitude, lng = l.position?.longitude;
  const coords = typeof lat === "number" && typeof lng === "number" && !(lat === 0 && lng === 0);
  return coords ? { name, lat, lng } : { name };
}

// Only what the page needs, to keep the file small.
function slim(p) {
  if (p.premium || p.plus || !p.urls?.raw || p.urls.raw.includes("plus.unsplash.com")) return null;
  const text = (p.alt_description || p.description || "").trim();
  return {
    id: p.id,
    title: text ? text[0].toUpperCase() + text.slice(1) : "Untitled",
    color: p.color || "#222",
    w: p.width || 3,
    h: p.height || 2,
    raw: p.urls.raw,
    page: p.links.html,
    name: p.user.name,
    username: p.user.username,
    profile: p.user.links.html,
    location: location(p.location),
  };
}

async function main() {
  const accessKey = key();
  const only = process.env.CATEGORIES?.split(",").map((s) => s.trim()).filter(Boolean);

  // Start from the live site's list (or the local one), so a failed or
  // skipped category keeps the photos it had.
  let previous = { photos: {} };
  if (process.env.PREVIOUS_URL) {
    try {
      const r = await fetch(process.env.PREVIOUS_URL, { cache: "no-store" });
      if (r.ok) previous = await r.json();
    } catch { /* first run, or the site is down */ }
  } else if (existsSync(out)) {
    previous = JSON.parse(readFileSync(out, "utf8"));
  }

  const ALL = [...CATEGORIES, ...MOMENTS, ...ZEN];
  const wanted = only ? ALL.filter((c) => only.includes(c.slug))
    : [...CATEGORIES, ...inTurn(MOMENTS, previous), ...inTurn(ZEN, previous)];
  const photos = {};
  for (const c of ALL) photos[c.slug] = previous.photos?.[c.slug] ?? [];
  // NASA's Unsplash photos from when "nasa" was NASA's Unsplash account move
  // to "NASA (Unsplash)"; NASA images listed before descriptions and
  // Wikipedia links were added are dropped.
  if (!photos["nasa-unsplash"].length) photos["nasa-unsplash"] = photos.nasa.filter((p) => p.source !== "nasa");
  photos.nasa = photos.nasa.filter((p) => p.source === "nasa" && p.wiki);

  let remaining = Infinity;
  for (const c of wanted) {
    if (c.nasa) {
      const fresh = await fetchNASA();
      const seen = new Set(fresh.map((p) => p.id));
      photos[c.slug] = [...fresh, ...photos[c.slug].filter((p) => !seen.has(p.id))].slice(0, KEEP_PER_CATEGORY);
      console.log(`${c.slug}: ${fresh.length} new, ${photos[c.slug].length} total (from NASA)`);
      continue;
    }
    if (remaining < MIN_REMAINING) {
      console.log(`skip ${c.slug}: only ${remaining} requests left this hour`);
      continue;
    }
    const q = new URLSearchParams({ count: "30", orientation: "landscape", content_filter: "high" });
    if (c.user) q.set("username", c.user);
    else q.set("query", c.query ?? c.title.toLowerCase().replace(/&/g, " ").split(/\s+/).join(" "));
    try {
      const r = await fetch(`https://api.unsplash.com/photos/random?${q}`, {
        headers: { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" },
      });
      remaining = Number(r.headers.get("x-ratelimit-remaining") ?? remaining);
      if (!r.ok) {
        console.log(`skip ${c.slug}: HTTP ${r.status}`);
        if (r.status === 403 || r.status === 429) remaining = 0;
        continue;
      }
      const fresh = (await r.json()).map(slim).filter(Boolean);
      const seen = new Set(fresh.map((p) => p.id));
      photos[c.slug] = [...fresh, ...photos[c.slug].filter((p) => !seen.has(p.id))].slice(0, KEEP_PER_CATEGORY);
      console.log(`${c.slug}: ${fresh.length} new, ${photos[c.slug].length} total (${remaining} requests left)`);
    } catch (e) {
      console.log(`skip ${c.slug}: ${e.message}`);
    }
  }

  await addTimeZones(photos);

  const categories = ALL.filter((c) => photos[c.slug].length > 0).map(({ slug, title, user, nasa, query, hidden }) =>
    ({ slug, title, ...(user && { user }), ...(nasa && { nasa }), ...(query && { query }), ...(hidden && { hidden }) }));
  const catalogue = { generated: new Date().toISOString(), categories, photos };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(catalogue));
  const total = Object.values(photos).reduce((n, list) => n + list.length, 0);
  console.log(`wrote ${out}: ${categories.length} categories, ${total} photos`);
  if (total === 0) process.exit(1); // nothing to publish
}

main().catch((e) => { console.error(e.message); process.exit(1); });
