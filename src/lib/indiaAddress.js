// India-only address rules shared by checkout and the order page's
// "Edit delivery details" sheet.

// All Indian States & Union Territories — used for the checkout State dropdown
// when the pincode lookup can't resolve a state automatically.
export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

// India-only delivery: a typed State must be an Indian state / UT (common old
// or short spellings accepted), and neither City nor State may name a place
// abroad. States filled from the India Post pincode lookup are always Indian.
const normPlace = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const INDIAN_STATE_SET = new Set([
  ...INDIAN_STATES.map(normPlace),
  "orissa", "pondicherry", "new delhi", "nct of delhi", "delhi ncr", "j and k",
  "jk", "uttaranchal", "tamilnadu", "chattisgarh", "telengana", "andaman",
  "andaman and nicobar", "dadra and nagar haveli", "daman and diu", "daman",
  "diu", "dadra", "up", "mp", "ap", "hp", "tn", "wb",
]); // "UK" is left out: it reads as Britain, not Uttarakhand
const FOREIGN_PLACES = new RegExp(
  "\\b(" +
    [
      "usa", "us", "u s a", "united states", "america", "united kingdom", "uk",
      "england", "scotland", "wales", "britain", "canada", "australia",
      "new zealand", "ireland", "uae", "u a e", "united arab emirates", "dubai",
      "abu dhabi", "sharjah", "ajman", "saudi", "saudi arabia", "riyadh",
      "jeddah", "qatar", "doha", "kuwait", "oman", "muscat", "bahrain",
      "singapore", "malaysia", "kuala lumpur", "nepal", "kathmandu",
      "bangladesh", "dhaka", "sri lanka", "colombo", "pakistan", "karachi",
      "lahore", "islamabad", "bhutan", "thimphu", "maldives", "germany",
      "berlin", "france", "paris", "london", "manchester", "new york",
      "new jersey", "california", "texas", "chicago", "toronto", "vancouver",
      "sydney", "melbourne", "japan", "tokyo", "china", "beijing", "hong kong",
      "thailand", "bangkok", "indonesia", "philippines", "vietnam", "nigeria",
      "kenya", "south africa", "netherlands", "amsterdam", "italy", "spain",
      "switzerland", "sweden", "norway", "russia", "poland",
    ].join("|") +
    ")\\b",
);
export const isForeignPlace = (s) => FOREIGN_PLACES.test(normPlace(s));
export const isIndianState = (s) => INDIAN_STATE_SET.has(normPlace(s));

// Google Maps link for a pinned spot (stored in the "Location URL" column).
export const mapsLinkFor = (pos) =>
  pos && Number.isFinite(pos.lat) && Number.isFinite(pos.lng)
    ? `https://www.google.com/maps?q=${pos.lat.toFixed(6)},${pos.lng.toFixed(6)}`
    : "";

// Back from a saved link → { lat, lng } (null if it isn't one of ours).
export const parseMapsLink = (url) => {
  const m = String(url || "").match(/[?&]q=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};
