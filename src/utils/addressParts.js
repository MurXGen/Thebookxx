// Delivery address in three parts (house · street/area · landmark), stored and
// sent everywhere as one plain string. Used by checkout to ask for exactly what
// is missing, instead of only counting characters.

export const EMPTY_PARTS = { house: "", street: "", mark: "", noHouse: false };

const MARK_RE =
  /^(near(by)?|nr|opp(osite)?|behind|beside|besides|next to|in front of|adjacent|close to|landmark)\b/i;
const HOUSE_RE =
  /\b(house|h\.? ?no|hno|flat|plot|room|shop|door|floor|wing|block|apartment|apt|villa|niwas|nivas|bhavan|bhawan|sadan|kutir|residency|society|tower|building|bldg|hostel)\b/i;

const tidy = (s) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .replace(/(\s*,\s*){2,}/g, ", ")
    .replace(/^[\s,.·-]+|[\s,.·-]+$/g, "");
const letters = (s) => (String(s || "").match(/\p{L}/gu) || []).length;
const words = (s) => tidy(s).split(/[\s,]+/).filter((w) => letters(w) > 1).length;

export function joinParts(p) {
  const house = p?.noHouse ? "" : tidy(p?.house);
  const mark = tidy(p?.mark);
  return [house, tidy(p?.street), mark && (MARK_RE.test(mark) ? mark : `Near ${mark}`)]
    .filter(Boolean)
    .join(", ");
}

// One-line address (an old order, a shared link) → its parts, best effort.
export function parseParts(raw) {
  const segs = String(raw || "")
    .split(/[,\n]+/)
    .map(tidy)
    .filter(Boolean);
  if (!segs.length) return { ...EMPTY_PARTS };
  const mi = segs.findIndex((s, i) => i > 0 && MARK_RE.test(s));
  const mark = mi >= 0 ? segs.splice(mi, 1)[0] : "";
  const hi = segs.findIndex((s) => /\d/.test(s.replace(/\b\d{6}\b/g, "")) || HOUSE_RE.test(s));
  let house = hi >= 0 ? segs.splice(hi, 1)[0] : "";
  let street = segs.join(", ");
  // "Plot no 4 gat no 470/2 Shraddha colony": everything in one go → split
  // after the last number.
  if (house && !street) {
    const m = house.match(/^(.*\d[\w/-]*)\s+(\D{4,})$/);
    if (m) {
      house = tidy(m[1]);
      street = tidy(m[2]);
    }
  }
  return { house, street, mark, noHouse: !house && !!mark };
}

// Landmark is a must when there is no house number, or the area is one word.
export const needsMark = (p) => !!p?.noHouse || (letters(p?.street) >= 4 && words(p?.street) < 2);

// First thing that would stop a courier from finding the door, or null.
export function addressProblem(p, { city = "" } = {}) {
  const same = (a, b) => tidy(a).toLowerCase() === tidy(b).toLowerCase();
  if (!p?.noHouse && !/\d/.test(p?.house || "") && letters(p?.house) < 3)
    return {
      field: "house",
      msg: tidy(p?.house) ? "Enter your full house / flat number or house name" : "Add your house / flat number",
    };
  if (letters(p?.street) < 4) return { field: "street", msg: "Add your street, area or village" };
  if (city && same(p.street, city))
    return { field: "street", msg: "Add your street or area too, not just the city" };
  if (needsMark(p) && letters(p?.mark) < 4)
    return { field: "mark", msg: "Add a landmark near you, so the courier can find it" };
  return null;
}

// Drop what is already in the pincode / city / state boxes.
export function cleanStreet(street, { city = "", state = "", pincode = "" } = {}) {
  const drop = [city, state, pincode, "india"].map((s) => tidy(s).toLowerCase()).filter(Boolean);
  return String(street || "")
    .split(",")
    .map((s) => tidy(pincode ? s.split(pincode).join(" ") : s))
    .filter((s) => s && !drop.includes(s.toLowerCase()))
    .join(", ");
}

// Street line from a map pin. Never a house number: the map only knows the
// nearest shop or landmark's.
export function streetFromPin(r, city = "") {
  const seen = new Set([tidy(city).toLowerCase(), tidy(r?.city).toLowerCase()]);
  return [r?.road, r?.neighbourhood, r?.suburb]
    .map(tidy)
    .filter((s) => {
      const k = s.toLowerCase();
      if (!s || /unnamed/i.test(s) || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .join(", ");
}
