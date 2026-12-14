// Builds site/data/catalogue.json: about 30 fresh photos per category from
// the Unsplash API, merged with the photos already on the live site so the
// list grows to a varied pool. Run by the GitHub Action every 3 hours (and
// locally for testing). Visitors only ever read this file, so the access
// key never reaches a browser and visitors cost no API requests.
//
//   UNSPLASH_ACCESS_KEY  the key (from the environment, or .env locally)
//   PREVIOUS_URL         the live catalogue to merge with (optional)
//   CATEGORIES           comma-separated slugs, to fetch only some (testing)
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

// The categories offered, in the order shown. `user` means an Unsplash
// account's own photos (NASA); the rest are searched by their name.
export const CATEGORIES = [
  { slug: "nature", title: "Nature" },
  { slug: "travel", title: "Travel" },
  { slug: "animals", title: "Animals" },
  { slug: "nasa", title: "NASA", user: "nasa" },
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

function key() {
  if (process.env.UNSPLASH_ACCESS_KEY) return process.env.UNSPLASH_ACCESS_KEY.trim();
  const env = join(root, ".env");
  if (existsSync(env)) {
    for (const line of readFileSync(env, "utf8").split("\n")) {
      const m = line.match(/^\s*UNSPLASH_ACCESS_KEY\s*=\s*["']?([^"'\s]+)/);
      if (m) return m[1];
    }
  }
  throw new Error("No UNSPLASH_ACCESS_KEY (set it in the environment or .env)");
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

  let remaining = Infinity;
  for (const c of wanted) {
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

  const categories = ALL.filter((c) => photos[c.slug].length > 0).map(({ slug, title, user, query, hidden }) =>
    ({ slug, title, ...(user && { user }), ...(query && { query }), ...(hidden && { hidden }) }));
  const catalogue = { generated: new Date().toISOString(), categories, photos };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(catalogue));
  const total = Object.values(photos).reduce((n, list) => n + list.length, 0);
  console.log(`wrote ${out}: ${categories.length} categories, ${total} photos`);
  if (total === 0) process.exit(1); // nothing to publish
}

main().catch((e) => { console.error(e.message); process.exit(1); });
