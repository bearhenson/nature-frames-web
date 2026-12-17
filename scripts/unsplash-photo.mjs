// Shared by the photo-list builder (scripts/build-catalogue.mjs) and the
// search Worker (worker/search.js), so a photo found either way has the same
// compact form in the page. Plain JavaScript: runs in Node and in Workers.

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

/** Only what the page needs from an Unsplash photo, to keep things small.
 *  Unsplash+ (premium) photos are skipped: null. */
export function slim(p) {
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

/** Adds `tz` (time zone) to each location with a map position, for the
 *  "local time there" line. Open-Meteo is free, needs no key and takes up
 *  to 100 places per request. Returns how many were found. */
export async function lookUpTimeZones(locations, log = () => {}) {
  let found = 0;
  for (let i = 0; i < locations.length; i += 100) {
    const batch = locations.slice(i, i + 100);
    const q = new URLSearchParams({
      latitude: batch.map((l) => l.lat.toFixed(4)).join(","),
      longitude: batch.map((l) => l.lng.toFixed(4)).join(","),
      timezone: "auto", current: "is_day",
    });
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
      if (!r.ok) { log(`time zones: HTTP ${r.status}`); break; }
      const j = await r.json();
      (Array.isArray(j) ? j : [j]).forEach((res, k) => {
        if (res?.timezone && res.timezone !== "GMT") { batch[k].tz = res.timezone; found++; }
      });
    } catch (e) {
      log(`time zones: ${e.message}`);
      break;
    }
  }
  return found;
}
