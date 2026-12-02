// Server-side geocoder — proxies OpenStreetMap Nominatim (free, no key).
//
// Nominatim's usage policy needs a valid User-Agent/Referer and low volume,
// so we run it on the server with a UA + an in-memory cache. Returns
// { lat, lng, label } for a free-text address / pincode.

const cache = new Map(); // q -> { lat, lng, label } | null
const CONTACT = process.env.NOMINATIM_CONTACT || "orders@thebookx.in";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = String(searchParams.get("q") || "").trim();
  if (q.length < 3) {
    return Response.json({ error: "query too short" }, { status: 400 });
  }

  const key = q.toLowerCase();
  if (cache.has(key)) {
    return Response.json({ result: cache.get(key), cached: true });
  }

  try {
    const url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=" +
      encodeURIComponent(q);
    const res = await fetch(url, {
      headers: {
        "User-Agent": `TheBookX/1.0 (${CONTACT})`,
        "Accept-Language": "en",
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`nominatim HTTP ${res.status}`);
    const arr = await res.json();
    const first = Array.isArray(arr) && arr[0];
    const result = first
      ? {
          lat: parseFloat(first.lat),
          lng: parseFloat(first.lon),
          label: first.display_name || "",
        }
      : null;
    cache.set(key, result);
    if (cache.size > 2000) cache.delete(cache.keys().next().value);
    return Response.json({ result });
  } catch (e) {
    return Response.json({ result: null }, { status: 200 });
  }
}

// Reverse lookup for the checkout map pin: POST { lat, lng } → the road and
// locality around that spot. Coordinates go in the body (not the URL) so they
// stay out of logs. Only street-level parts are returned: OpenStreetMap's
// house number / place name belongs to the nearest shop or landmark, not the
// shopper's home, so the shopper always types their own house / flat number.
const revCache = new Map();
export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    /* empty */
  }
  const lat = Number(body?.lat);
  const lng = Number(body?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ error: "bad coordinates" }, { status: 400 });
  }
  const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  if (revCache.has(key)) return Response.json({ result: revCache.get(key), cached: true });
  try {
    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1" +
      `&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, {
      headers: { "User-Agent": `TheBookX/1.0 (${CONTACT})`, "Accept-Language": "en" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`nominatim HTTP ${res.status}`);
    const d = await res.json();
    const a = d?.address || {};
    const result =
      a.country_code === "in"
        ? {
            road: a.road || a.pedestrian || a.residential || "",
            neighbourhood: a.neighbourhood || a.quarter || "",
            suburb: a.suburb || a.village || a.hamlet || "",
            city: a.city || a.town || a.state_district || "",
            state: a.state || "",
            postcode: String(a.postcode || "").replace(/\D/g, "").slice(0, 6),
          }
        : { abroad: true };
    revCache.set(key, result);
    if (revCache.size > 2000) revCache.delete(revCache.keys().next().value);
    return Response.json({ result });
  } catch {
    return Response.json({ result: null });
  }
}
