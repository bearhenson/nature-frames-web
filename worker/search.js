// Pale Blue search: the website's "your own categories". A visitor types
// a word in Settings (such as "lighthouses"); the page asks this Worker,
// which searches Unsplash with the key and answers with about 30 photos in
// the same compact form as data/catalogue.json. The key stays here, in the
// Worker's secrets (UNSPLASH_ACCESS_KEY), never in the page.
//
//   GET /?q=lighthouses   ->   { query, photos: [...] }
//   GET /download?id=abc  ->   { counted: true }   (the ⤓ button, see below)
//
// Unsplash's demo key allows 50 requests an hour, shared with the photo-list
// builder and the Mac app, so this Worker spends as few as it can:
// - Each word's answer is kept for 6 hours (in Workers KV, the SEARCHES
//   store), so the same word costs one request however many people ask.
// - It stops searching while Unsplash says fewer than MIN_REMAINING requests
//   are left this hour, leaving those for the builder and the Mac app.
// - Each visitor can start at most 3 new searches a minute (PER_VISITOR).
// - Only the website (ALLOWED_ORIGINS) may ask.
// Unsplash's guidelines apply as in the builder: Unsplash+ photos are skipped
// (slim), and the page credits each photographer and adds the UTM tags.

import { slim, lookUpTimeZones } from "../scripts/unsplash-photo.mjs";

const KEEP_SECONDS = 6 * 3600;   // how long one word's answer is reused
const MIN_REMAINING = 30;         // of Unsplash's 50 an hour, left for the builder and the Mac
const ALLOWED_ORIGINS = [
  "https://bearhenson.github.io",
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/, // trying the site locally
];
const BUDGET_KEY = "remaining"; // Unsplash requests left this hour, as last seen

/** The words as the page saves them: lowercase, single spaces, 40 at most. */
export function cleanWords(q) {
  return String(q || "").toLowerCase().split(/\s+/).filter(Boolean).join(" ").slice(0, 40).trim();
}

function allowed(origin) {
  return !!origin && ALLOWED_ORIGINS.some((o) => (typeof o === "string" ? o === origin : o.test(origin)));
}

function reply(body, status, origin, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...(allowed(origin) && { "access-control-allow-origin": origin, vary: "Origin" }),
      ...extra,
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("origin");
    if (request.method === "OPTIONS") return reply(null, 204, origin, { "access-control-allow-methods": "GET" });
    if (request.method !== "GET") return reply({ error: "GET only" }, 405, origin);
    if (!allowed(origin)) return reply({ error: "This search is only for the Pale Blue website." }, 403, origin);

    const url = new URL(request.url);
    if (url.pathname === "/download") return countDownload(url.searchParams.get("id"), request, env, ctx, origin);

    const words = cleanWords(url.searchParams.get("q"));
    if (!words) return reply({ error: "Type a word to search for." }, 400, origin);

    // The same word asked for in the last 6 hours: the kept answer, free.
    const store = env.SEARCHES;
    const kept = await store.get(`q:${words}`, "json");
    if (kept) return reply(kept, 200, origin, { "x-from": "kept" });

    // A new search: within this visitor's share, and the hour's.
    const visitor = request.headers.get("cf-connecting-ip") || "unknown";
    if (env.PER_VISITOR && !(await env.PER_VISITOR.limit({ key: visitor })).success) {
      return reply({ error: "busy", why: "Too many new searches at once. Try again in a minute." }, 429, origin);
    }
    const budget = await store.get(BUDGET_KEY);
    if (budget != null && Number(budget) < MIN_REMAINING) {
      return reply({ error: "busy", why: "Unsplash's hourly allowance is nearly used. Try again later." }, 429, origin);
    }

    const q = new URLSearchParams({ query: words, count: "30", orientation: "landscape", content_filter: "high" });
    let r;
    try {
      r = await fetch(`https://api.unsplash.com/photos/random?${q}`, {
        headers: { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`, "Accept-Version": "v1" },
      });
    } catch {
      return reply({ error: "Unsplash didn't answer. Try again later." }, 502, origin);
    }
    rememberBudget(r, store, ctx);
    // Unsplash answers 404 when nothing matches the words.
    if (r.status === 404) return found(words, [], store, ctx, origin);
    if (r.status === 403 || r.status === 429) {
      return reply({ error: "busy", why: "Unsplash's hourly allowance is used up. Try again later." }, 429, origin);
    }
    if (!r.ok) return reply({ error: `Unsplash answered ${r.status}. Try again later.` }, 502, origin);

    const list = await r.json();
    const photos = (Array.isArray(list) ? list : [list]).map(slim).filter(Boolean);
    // The local time line needs each place's time zone (Open-Meteo, free).
    await lookUpTimeZones(photos.map((p) => p.location).filter((l) => l?.lat != null));
    return found(words, photos, store, ctx, origin);
  },
};

function found(words, photos, store, ctx, origin) {
  const body = { query: words, photos };
  ctx.waitUntil(store.put(`q:${words}`, JSON.stringify(body), { expirationTtl: KEEP_SECONDS }));
  return reply(body, 200, origin, { "x-from": "unsplash" });
}

/** Remember how many Unsplash requests are left this hour (for the hour at most). */
function rememberBudget(r, store, ctx) {
  const left = r.headers.get("x-ratelimit-remaining") ?? (r.status === 403 || r.status === 429 ? "0" : null);
  if (left != null) ctx.waitUntil(store.put(BUDGET_KEY, String(left), { expirationTtl: 3600 }));
}

// The ⤓ button. Unsplash's guidelines ask apps to tell Unsplash about every
// download by calling the photo's download_location
// (api.unsplash.com/photos/{id}/download), which counts it for the
// photographer. That call needs the key, so the page asks this Worker to make
// it. One Unsplash request per download, never kept or reused; it goes ahead
// even below MIN_REMAINING, since the guidelines require it and downloads are
// rare. Each visitor can report at most 3 downloads a minute.
async function countDownload(id, request, env, ctx, origin) {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(id || "")) return reply({ error: "Which photo?" }, 400, origin);
  const visitor = request.headers.get("cf-connecting-ip") || "unknown";
  if (env.PER_VISITOR && !(await env.PER_VISITOR.limit({ key: `download:${visitor}` })).success) {
    return reply({ error: "busy", why: "Too many downloads at once." }, 429, origin);
  }
  let r;
  try {
    r = await fetch(`https://api.unsplash.com/photos/${id}/download`, {
      headers: { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}`, "Accept-Version": "v1" },
    });
  } catch {
    return reply({ error: "Unsplash didn't answer." }, 502, origin);
  }
  rememberBudget(r, env.SEARCHES, ctx);
  if (!r.ok) return reply({ error: `Unsplash answered ${r.status}.` }, r.status === 404 ? 404 : 502, origin);
  return reply({ counted: true }, 200, origin);
}
