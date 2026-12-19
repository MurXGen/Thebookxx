// Names and addresses typed in Indian scripts (or Urdu) → English letters, so
// the sheet, labels and couriers can always read them. Done here in code:
// customer details never go to an outside translation service.
// Common address words become the English word (मकान नंबर → House No);
// everything else is spelled out by sound (शांति नगर → Shanti Nagar).

const NON_LATIN = /[؀-ۿऀ-ൿ‌‍]/;
export const needsEnglish = (s) => NON_LATIN.test(String(s || ""));

// The Indian blocks share one layout, so Devanagari's table covers them all.
const BASES = [0x0900, 0x0980, 0x0a00, 0x0a80, 0x0b00, 0x0b80, 0x0c00, 0x0c80, 0x0d00];
// Scripts that don't drop the silent "a" at the end of a word (South Indian, Odia).
const KEEP_A = new Set([0x0b00, 0x0b80, 0x0c00, 0x0c80, 0x0d00]);

const VOWELS = {
  0x05: "a", 0x06: "aa", 0x07: "i", 0x08: "i", 0x09: "u", 0x0a: "u", 0x0b: "ri", 0x0d: "e", 0x0e: "e",
  0x0f: "e", 0x10: "ai", 0x11: "o", 0x12: "o", 0x13: "o", 0x14: "au", 0x72: "a",
};
const SIGNS = {
  0x3e: "aa", 0x3f: "i", 0x40: "i", 0x41: "u", 0x42: "u", 0x43: "ri", 0x45: "e", 0x46: "e", 0x47: "e",
  0x48: "ai", 0x49: "o", 0x4a: "o", 0x4b: "o", 0x4c: "au",
};
const CONS = {
  0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "n", 0x1a: "ch", 0x1b: "chh", 0x1c: "j", 0x1d: "jh",
  0x1e: "n", 0x1f: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n", 0x24: "t", 0x25: "th", 0x26: "d",
  0x27: "dh", 0x28: "n", 0x29: "n", 0x2a: "p", 0x2b: "ph", 0x2c: "b", 0x2d: "bh", 0x2e: "m", 0x2f: "y",
  0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v", 0x36: "sh", 0x37: "sh", 0x38: "s",
  0x39: "h", 0x58: "q", 0x59: "kh", 0x5a: "g", 0x5b: "z", 0x5c: "r", 0x5d: "rh", 0x5e: "f", 0x5f: "y",
};
const NUKTA = { k: "q", kh: "kh", g: "g", j: "z", d: "r", dh: "rh", ph: "f" };
const VIRAMA = 0x4d;

// Whole words / phrases with a settled English form (Hindi, Marathi, Gujarati).
const WORDS = {
  "मकान नंबर": "House No", "मकान नं": "House No", "मकान": "House", "घर नंबर": "House No", "घर नं": "House No",
  "घर क्रमांक": "House No", "घर": "House", "फ्लैट नंबर": "Flat No", "फ्लैट": "Flat", "फ्लॅट": "Flat",
  "प्लॉट": "Plot", "प्लाट": "Plot", "दुकान": "Shop", "नंबर": "No", "नं": "No", "क्रमांक": "No", "गली": "Gali",
  "रोड": "Road", "सड़क": "Road", "रस्ता": "Road", "मार्ग": "Marg", "कॉलोनी": "Colony", "कालोनी": "Colony",
  "कॉलनी": "Colony", "सोसायटी": "Society", "सोसाइटी": "Society", "अपार्टमेंट": "Apartment", "बिल्डिंग": "Building",
  "टावर": "Tower", "फ्लोर": "Floor", "मंजिल": "Floor", "मंज़िल": "Floor", "मजला": "Floor", "ब्लॉक": "Block",
  "सेक्टर": "Sector", "वार्ड": "Ward", "के पास": "Near", "के सामने": "Opposite", "के पीछे": "Behind", "जवळ": "Near",
  "समोर": "Opposite", "मागे": "Behind", "पास": "Near", "स्कूल": "School", "शाळा": "School", "अस्पताल": "Hospital",
  "हॉस्पिटल": "Hospital", "बैंक": "Bank", "बँक": "Bank", "स्टेशन": "Station", "बस स्टैंड": "Bus Stand", "मंदिर": "Mandir",
  "मस्जिद": "Masjid", "बाजार": "Bazar", "बाज़ार": "Bazar", "चौक": "Chowk", "गांव": "Village", "गाँव": "Village",
  "गाव": "Village", "ग्राम": "Village", "पोस्ट": "Post", "तहसील": "Tehsil", "तालुका": "Taluka", "जिला": "District",
  "ज़िला": "District", "जिल्हा": "District", "थाना": "Thana", "मुंबई": "Mumbai", "वाराणसी": "Varanasi", "कोलकाता": "Kolkata", "কলকাতা": "Kolkata", "दिल्ली": "Delhi", "पुणे": "Pune",
  "कॉलेज": "College", "पंप": "Pump", "पेट्रोल": "Petrol", "मेन": "Main", "न्यू": "New", "पार्क": "Park",
  "ઘર નંબર": "House No", "મકાન": "House", "નંબર": "No", "રોડ": "Road", "સોસાયટી": "Society", "પાસે": "Near",
  "સામે": "Opposite", "ફ્લેટ": "Flat", "કોલોની": "Colony",
};
const PHRASES = Object.keys(WORDS).sort((a, b) => b.length - a.length);
// Any mark or letter next to it means we're inside a longer word.
const EDGE = "[\\u0900-\\u0963\\u0970-\\u0D7F]";
const PHRASE_RE = new RegExp(`(?<!${EDGE})(${PHRASES.join("|")})(?!${EDGE})`, "g");

const URDU = {
  ا: "a", آ: "aa", أ: "a", ب: "b", پ: "p", ت: "t", ٹ: "t", ث: "s", ج: "j", چ: "ch", ح: "h", خ: "kh", د: "d",
  ڈ: "d", ذ: "z", ر: "r", ڑ: "r", ز: "z", ژ: "zh", س: "s", ش: "sh", ص: "s", ض: "z", ط: "t", ظ: "z", ع: "a",
  غ: "gh", ف: "f", ق: "q", ک: "k", ك: "k", گ: "g", ل: "l", م: "m", ن: "n", ں: "n", و: "o", ہ: "h", ه: "h",
  ھ: "h", ء: "", ئ: "i", ی: "i", ي: "i", ے: "e", "،": ",", "۔": ".", ة: "a",
};

function indicWord(word) {
  // Units: [consonant, vowel]; vowel null = the silent-or-not built-in "a".
  const units = [];
  let base = 0x0900;
  for (const ch of word) {
    const cp = ch.codePointAt(0);
    const b = BASES.find((x) => cp >= x && cp < x + 0x80);
    if (b === undefined) continue; // joiners
    base = b;
    const k = cp - b;
    const last = units[units.length - 1];
    if (CONS[k]) units.push({ c: CONS[k], v: null });
    else if (VOWELS[k]) units.push({ c: "", v: VOWELS[k] });
    else if (SIGNS[k] && last) last.v = SIGNS[k];
    else if (k === VIRAMA && last) last.v = "";
    else if (k === 0x3c && last) last.c = NUKTA[last.c] || last.c;
    else if (b === 0x0a00 && k === 0x71) units.push({ c: "", v: "", gem: true });
    else if ((k === 0x02 || k === 0x01 || k === 0x70) && last) last.n = true;
    else if (k === 0x03 && last) last.h = true;
    else if (k >= 0x66 && k <= 0x6f) units.push({ c: "", v: String(k - 0x66), digit: true });
  }
  const n = units.length;
  const syllables = units.filter((u) => u.v !== "").length;
  units.forEach((u, i) => {
    if (u.v !== null) return;
    u.v = "a";
    if (KEEP_A.has(base) || u.n || u.h) return;
    const prev = units[i - 1];
    // Silent at the end of a word (नगर → nagar) …
    if (i === n - 1 && syllables > 1) u.v = "";
    // … and in the middle, between two full syllables (जलगांव → jalgaon).
    else if (i > 0 && i < n - 1 && prev.v && !prev.n && units[i + 1].c && units[i + 1].v !== "" && (units[i + 1].v !== null || i + 1 < n - 1))
      u.v = "";
  });
  let out = "";
  units.forEach((u, i) => {
    if (u.gem) {
      out += (units[i + 1]?.c || "")[0] || "";
      return;
    }
    // Long "aa" is written with one "a", as people spell names (Sharma, Ram).
    out += u.c + (u.v === "aa" ? "a" : u.v);
    if (u.n) out += /^[pbm]/.test(units[i + 1]?.c || "") ? "m" : "n";
    if (u.h) out += "h";
  });
  return out
    .replace(/chchh/g, "chh")
    .replace(/jn/g, "gy")
    .replace(/([td])\1h/g, "$1$1h");
}

const cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : w);

export function toEnglish(value) {
  const s = String(value ?? "");
  if (!needsEnglish(s)) return s;
  return s
    .normalize("NFC")
    .replace(/।/g, ".")
    .replace(PHRASE_RE, (m) => WORDS[m])
    .replace(/[ऀ-ൿ‌‍]+/g, (w) => cap(indicWord(w)))
    .replace(/[؀-ۿ]+/g, (w) =>
      cap([...w].map((c) => {
        const d = c.codePointAt(0);
        if (d >= 0x0660 && d <= 0x0669) return String(d - 0x0660);
        if (d >= 0x06f0 && d <= 0x06f9) return String(d - 0x06f0);
        return URDU[c] ?? "";
      }).join("")),
    )
    .replace(/ganv\b/g, "gaon") // जलगांव → Jalgaon
    .replace(/[ \t]{2,}/g, " ")
    // "शिव मंदिर के पास" → "Near Shiv Mandir", not "Shiv Mandir Near"
    .replace(/(^|[,\n]\s*)([^,\n]+?) (Near|Opposite|Behind)(?=\s*(?:[,\n]|$))/g, "$1$3 $2");
}

// Sheet columns that must be readable in English (gift messages stay as typed).
const ENGLISH_COLUMNS = ["Customer Name", "Address", "City", "State", "Order Comment"];
export function englishRow(data) {
  if (!data || typeof data !== "object") return data;
  const out = { ...data };
  ENGLISH_COLUMNS.forEach((k) => {
    if (typeof out[k] === "string") out[k] = toEnglish(out[k]);
  });
  return out;
}
