// Simulated India Post journey for tracking.thebookx.in.
//
// Every parcel leaves our Mumbai hub. Between Mumbai and the customer we pick
// the real sorting-hub cities that sit along the way (inside a corridor around
// the straight line), so the progress bar shows believable stops such as
// Mumbai → Pune → Kolhapur → Belagavi → Hubballi → Bengaluru.

export const ORIGIN = { name: "Mumbai", state: "Maharashtra", lat: 19.076, lng: 72.8777 };

// [name, state, lat, lng]: big mail / rail hubs across India.
const HUBS = [
  ["Thane", "Maharashtra", 19.2183, 72.9781],
  ["Bhiwandi", "Maharashtra", 19.2813, 73.0483],
  ["Kalyan", "Maharashtra", 19.2403, 73.1305],
  ["Navi Mumbai", "Maharashtra", 19.033, 73.0297],
  ["Panvel", "Maharashtra", 18.9894, 73.1175],
  ["Pune", "Maharashtra", 18.5204, 73.8567],
  ["Nashik", "Maharashtra", 19.9975, 73.7898],
  ["Aurangabad", "Maharashtra", 19.8762, 75.3433],
  ["Ahmednagar", "Maharashtra", 19.0948, 74.748],
  ["Solapur", "Maharashtra", 17.6599, 75.9064],
  ["Kolhapur", "Maharashtra", 16.705, 74.2433],
  ["Satara", "Maharashtra", 17.6805, 74.0183],
  ["Ratnagiri", "Maharashtra", 16.9902, 73.312],
  ["Nagpur", "Maharashtra", 21.1458, 79.0882],
  ["Amravati", "Maharashtra", 20.9374, 77.7796],
  ["Akola", "Maharashtra", 20.7002, 77.0082],
  ["Jalgaon", "Maharashtra", 21.0077, 75.5626],
  ["Nanded", "Maharashtra", 19.1383, 77.321],
  ["Latur", "Maharashtra", 18.4088, 76.5604],
  ["Surat", "Gujarat", 21.1702, 72.8311],
  ["Vapi", "Gujarat", 20.3893, 72.9106],
  ["Vadodara", "Gujarat", 22.3072, 73.1812],
  ["Ahmedabad", "Gujarat", 23.0225, 72.5714],
  ["Rajkot", "Gujarat", 22.3039, 70.8022],
  ["Bhavnagar", "Gujarat", 21.7645, 72.1519],
  ["Jamnagar", "Gujarat", 22.4707, 70.0577],
  ["Panaji", "Goa", 15.4909, 73.8278],
  ["Belagavi", "Karnataka", 15.8497, 74.4977],
  ["Hubballi", "Karnataka", 15.3647, 75.124],
  ["Davanagere", "Karnataka", 14.4644, 75.9218],
  ["Tumakuru", "Karnataka", 13.3379, 77.1173],
  ["Bengaluru", "Karnataka", 12.9716, 77.5946],
  ["Mysuru", "Karnataka", 12.2958, 76.6394],
  ["Mangaluru", "Karnataka", 12.9141, 74.856],
  ["Kalaburagi", "Karnataka", 17.3297, 76.8343],
  ["Ballari", "Karnataka", 15.1394, 76.9214],
  ["Hyderabad", "Telangana", 17.385, 78.4867],
  ["Warangal", "Telangana", 17.9689, 79.5941],
  ["Kurnool", "Andhra Pradesh", 15.8281, 78.0373],
  ["Anantapur", "Andhra Pradesh", 14.6819, 77.6006],
  ["Vijayawada", "Andhra Pradesh", 16.5062, 80.648],
  ["Guntur", "Andhra Pradesh", 16.3067, 80.4365],
  ["Nellore", "Andhra Pradesh", 14.4426, 79.9865],
  ["Tirupati", "Andhra Pradesh", 13.6288, 79.4192],
  ["Visakhapatnam", "Andhra Pradesh", 17.6868, 83.2185],
  ["Rajahmundry", "Andhra Pradesh", 17.0005, 81.804],
  ["Chennai", "Tamil Nadu", 13.0827, 80.2707],
  ["Vellore", "Tamil Nadu", 12.9165, 79.1325],
  ["Krishnagiri", "Tamil Nadu", 12.5186, 78.2137],
  ["Salem", "Tamil Nadu", 11.6643, 78.146],
  ["Coimbatore", "Tamil Nadu", 11.0168, 76.9558],
  ["Erode", "Tamil Nadu", 11.341, 77.7172],
  ["Tiruchirappalli", "Tamil Nadu", 10.7905, 78.7047],
  ["Madurai", "Tamil Nadu", 9.9252, 78.1198],
  ["Tirunelveli", "Tamil Nadu", 8.7139, 77.7567],
  ["Puducherry", "Puducherry", 11.9416, 79.8083],
  ["Kochi", "Kerala", 9.9312, 76.2673],
  ["Thrissur", "Kerala", 10.5276, 76.2144],
  ["Kozhikode", "Kerala", 11.2588, 75.7804],
  ["Palakkad", "Kerala", 10.7867, 76.6548],
  ["Thiruvananthapuram", "Kerala", 8.5241, 76.9366],
  ["Indore", "Madhya Pradesh", 22.7196, 75.8577],
  ["Bhopal", "Madhya Pradesh", 23.2599, 77.4126],
  ["Ujjain", "Madhya Pradesh", 23.1765, 75.7885],
  ["Jabalpur", "Madhya Pradesh", 23.1815, 79.9864],
  ["Gwalior", "Madhya Pradesh", 26.2183, 78.1828],
  ["Sagar", "Madhya Pradesh", 23.8388, 78.7378],
  ["Raipur", "Chhattisgarh", 21.2514, 81.6296],
  ["Bilaspur", "Chhattisgarh", 22.0797, 82.1409],
  ["Jaipur", "Rajasthan", 26.9124, 75.7873],
  ["Udaipur", "Rajasthan", 24.5854, 73.7125],
  ["Kota", "Rajasthan", 25.2138, 75.8648],
  ["Ajmer", "Rajasthan", 26.4499, 74.6399],
  ["Jodhpur", "Rajasthan", 26.2389, 73.0243],
  ["Bikaner", "Rajasthan", 28.0229, 73.3119],
  ["Agra", "Uttar Pradesh", 27.1767, 78.0081],
  ["Mathura", "Uttar Pradesh", 27.4924, 77.6737],
  ["Lucknow", "Uttar Pradesh", 26.8467, 80.9462],
  ["Kanpur", "Uttar Pradesh", 26.4499, 80.3319],
  ["Jhansi", "Uttar Pradesh", 25.4484, 78.5685],
  ["Prayagraj", "Uttar Pradesh", 25.4358, 81.8463],
  ["Varanasi", "Uttar Pradesh", 25.3176, 82.9739],
  ["Gorakhpur", "Uttar Pradesh", 26.7606, 83.3732],
  ["Bareilly", "Uttar Pradesh", 28.367, 79.4304],
  ["Meerut", "Uttar Pradesh", 28.9845, 77.7064],
  ["Noida", "Uttar Pradesh", 28.5355, 77.391],
  ["New Delhi", "Delhi", 28.6139, 77.209],
  ["Gurugram", "Haryana", 28.4595, 77.0266],
  ["Ambala", "Haryana", 30.3782, 76.7767],
  ["Chandigarh", "Chandigarh", 30.7333, 76.7794],
  ["Ludhiana", "Punjab", 30.901, 75.8573],
  ["Jalandhar", "Punjab", 31.326, 75.5762],
  ["Amritsar", "Punjab", 31.634, 74.8723],
  ["Dehradun", "Uttarakhand", 30.3165, 78.0322],
  ["Shimla", "Himachal Pradesh", 31.1048, 77.1734],
  ["Jammu", "Jammu and Kashmir", 32.7266, 74.857],
  ["Srinagar", "Jammu and Kashmir", 34.0837, 74.7973],
  ["Patna", "Bihar", 25.5941, 85.1376],
  ["Gaya", "Bihar", 24.7914, 85.0002],
  ["Muzaffarpur", "Bihar", 26.1209, 85.3647],
  ["Ranchi", "Jharkhand", 23.3441, 85.3096],
  ["Jamshedpur", "Jharkhand", 22.8046, 86.2029],
  ["Dhanbad", "Jharkhand", 23.7957, 86.4304],
  ["Kolkata", "West Bengal", 22.5726, 88.3639],
  ["Asansol", "West Bengal", 23.6739, 86.9524],
  ["Siliguri", "West Bengal", 26.7271, 88.3953],
  ["Bhubaneswar", "Odisha", 20.2961, 85.8245],
  ["Cuttack", "Odisha", 20.4625, 85.8828],
  ["Sambalpur", "Odisha", 21.4669, 83.9812],
  ["Guwahati", "Assam", 26.1445, 91.7362],
  ["Shillong", "Meghalaya", 25.5788, 91.8933],
  ["Agartala", "Tripura", 23.8315, 91.2868],
  ["Imphal", "Manipur", 24.817, 93.9368],
  ["Gangtok", "Sikkim", 27.3389, 88.6065],
].map(([name, state, lat, lng]) => ({ name, state, lat, lng }));

// A sensible fallback point per state when the pincode can't be geocoded.
const STATE_HUB = {
  maharashtra: "Pune", gujarat: "Ahmedabad", goa: "Panaji", karnataka: "Bengaluru",
  telangana: "Hyderabad", "andhra pradesh": "Vijayawada", "tamil nadu": "Chennai",
  kerala: "Kochi", "madhya pradesh": "Bhopal", chhattisgarh: "Raipur", rajasthan: "Jaipur",
  "uttar pradesh": "Lucknow", delhi: "New Delhi", "new delhi": "New Delhi", haryana: "Gurugram",
  punjab: "Ludhiana", chandigarh: "Chandigarh", uttarakhand: "Dehradun",
  "himachal pradesh": "Shimla", "jammu and kashmir": "Jammu", "jammu & kashmir": "Jammu",
  bihar: "Patna", jharkhand: "Ranchi", "west bengal": "Kolkata", odisha: "Bhubaneswar",
  orissa: "Bhubaneswar", assam: "Guwahati", meghalaya: "Shillong", tripura: "Agartala",
  manipur: "Imphal", sikkim: "Gangtok", puducherry: "Puducherry", pondicherry: "Puducherry",
};

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

export function findHub(name) {
  const n = norm(name);
  if (!n) return null;
  return HUBS.find((h) => norm(h.name) === n) || null;
}

// A hub city named anywhere in a longer office name ("Butibori Nagpur").
export function hubInside(name) {
  const n = ` ${norm(name)} `;
  if (n.includes(" mumbai ") && !n.includes(" navi ")) return ORIGIN;
  return findHub(name) || HUBS.find((h) => n.includes(` ${norm(h.name)} `)) || null;
}

export function stateFallback(state) {
  return findHub(STATE_HUB[norm(state)] || "") || null;
}

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;
export function km(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Project p onto the a→b line in a flat km plane: t = 0 at a, 1 at b,
// off = sideways distance from the line in km.
function project(a, b, p) {
  const kx = 111.32 * Math.cos(rad((a.lat + b.lat) / 2));
  const ky = 110.57;
  const bx = (b.lng - a.lng) * kx, by = (b.lat - a.lat) * ky;
  const px = (p.lng - a.lng) * kx, py = (p.lat - a.lat) * ky;
  const L2 = bx * bx + by * by || 1;
  const t = (px * bx + py * by) / L2;
  const off = Math.abs(px * by - py * bx) / Math.sqrt(L2);
  return { t, off };
}

// Stops from Mumbai to dest: [{name, state, lat, lng, t, km}] with t in 0..1
// as the share of the trip. First = Mumbai, last = the customer's city.
export function buildRoute(dest) {
  const total = km(ORIGIN, dest);
  const stops = [{ ...ORIGIN, t: 0, km: 0, kind: "origin" }];
  if (total > 40) {
    // A wider corridor for long trips (mail goes via the big hubs).
    const corridor = Math.max(40, Math.min(140, total * 0.11));
    const minGap = Math.max(60, total / 9);
    const cands = HUBS.map((h) => ({ ...h, ...project(ORIGIN, dest, h) }))
      .filter((h) => h.t > 0.04 && h.t < 0.96 && h.off <= corridor)
      .filter((h) => km(h, dest) > 30 && km(h, ORIGIN) > 25)
      // Prefer cities right on the line.
      .sort((a, b) => a.off - b.off);
    const picked = [];
    for (const h of cands) {
      if (picked.length >= 6) break;
      if (picked.every((p) => km(p, h) >= minGap)) picked.push(h);
    }
    picked
      .sort((a, b) => a.t - b.t)
      .forEach((h) => stops.push({ name: h.name, state: h.state, lat: h.lat, lng: h.lng, t: h.t, km: Math.round(total * h.t) }));
  }
  stops.push({ ...dest, t: 1, km: Math.round(total), kind: "dest" });
  return { stops, totalKm: Math.round(total) };
}

// The route when India Post told us where the parcel is: only real stops
// (Mumbai → that place → the customer's city), no guessed hubs.
export function buildRealRoute(dest, place) {
  const a = km(ORIGIN, place);
  const b = km(place, dest);
  const total = a + b;
  const stops = [{ ...ORIGIN, t: 0, km: 0, kind: "origin" }];
  // Still in Mumbai → nothing between the two ends.
  if (a > 25) stops.push({ ...place, t: Math.max(0.06, Math.min(0.96, a / (total || 1))), km: Math.round(a), real: true });
  stops.push({ ...dest, t: 1, km: Math.round(total), kind: "dest" });
  return { stops, totalKm: Math.round(total) };
}

// Same curve as the order page: about half way by day ~3 (standard post) or
// ~1.3 (express), creeping on after that, never past 97% until delivered.
// winDays: the order's own last day, so the parcel nears home as it comes up.
export function curve(express, winDays = 0) {
  const win = winDays || (express ? 6 : 14);
  const k = 0.724 / (win * 0.214);
  return {
    at: (days) => Math.max(0.05, Math.min(0.97, 0.97 * (1 - Math.exp(-k * Math.max(0, days))))),
    // Days needed to reach progress p (for a stop's "reached" time).
    daysFor: (p) => (p <= 0 ? 0 : p >= 0.97 ? Infinity : -Math.log(1 - p / 0.97) / k),
    win,
  };
}
