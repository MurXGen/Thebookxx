// Trustpilot review requests on WhatsApp (Manage Orders).
// Who can be asked, who was asked already, and the message itself.

export const TP_KEY = "trustpilot"; // key inside waMessages()
export const TP_URL = "https://www.trustpilot.com/evaluate/thebookx.in";
// People per auto-send in the Android app: the whole batch travels in one app
// link, and a slower pace keeps the WhatsApp number out of trouble.
export const TP_APP_BATCH = 50;

const LOG_KEY = "mo_tp_asked"; // { [phone10]: timestamp }, this device only
const HANDOFF_KEY = "mo_wa_handoff"; // what was last handed to the app

export const phone10Of = (order) => {
  const d = String(order?.["Phone Number"] || "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? d : "";
};

export const trustpilotText = (order) => {
  const first = String(order?.["Customer Name"] || "")
    .replace(/\s*\(unconfirmed\)\s*/i, "")
    .trim()
    .split(/\s+/)[0];
  if (!isDeliveredOrder(order)) {
    return (
      `⭐ *How is your TheBookX experience so far?*\n\n` +
      `Hi ${first || "there"} 👋\n` +
      `Thank you for ordering with us. Could you take a minute to rate us on Trustpilot and share your *honest feedback*?\n\n` +
      `👉 ${TP_URL}\n\n` +
      `It helps other readers, and it helps us improve. If you need anything for your order, just reply here. 🙏\n\n` +
      `— Team *TheBookX* 📚`
    );
  }
  return (
    `⭐ *How was your TheBookX order?*\n\n` +
    `Hi ${first || "there"} 👋\n` +
    `Your books have been delivered. Could you take a minute to rate us on Trustpilot and share your *honest feedback* on the books, packing and delivery?\n\n` +
    `👉 ${TP_URL}\n\n` +
    `It helps other readers, and it helps us improve. If anything is wrong with your order, just reply here and we'll look into it. 🙏\n\n` +
    `— Team *TheBookX* 📚`
  );
};

// Delivered, or delivered and paid. Not "Undelivered", cancelled or refunded.
export const isDeliveredOrder = (order) => {
  const s = String(order?.["Order Status"] || order?.status || "").toLowerCase();
  if (/un-?delivered|not\s+delivered|out for|cancel|return|refund|hold/.test(s)) return false;
  return /delivered|money\s*received/.test(s);
};

const shortDate = (ts) =>
  new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

// Splits the picked orders into people to ask and people to leave out.
//   log     { phone10: ts }  already asked on this device
//   returns { orderId: { moneyReleased } }
//   sentNow order IDs opened in the sheet that is on screen (they stay listed)
//   force   order IDs the user chose to include anyway
export const splitForReview = (orders, { log = {}, returns = {}, sentNow = [], force = [] } = {}) => {
  const ready = [];
  const skipped = [];
  const seen = new Set();
  // Customers already opened in this sheet claim their phone first.
  const sentPhones = new Set(
    orders.filter((o) => sentNow.includes(o["Order ID"])).map(phone10Of),
  );
  orders.forEach((o) => {
    const id = o["Order ID"];
    const phone = phone10Of(o);
    const skip = (why, canForce = false) => skipped.push({ order: o, why, canForce });
    if (sentNow.includes(id)) {
      seen.add(phone);
      ready.push(o);
      return;
    }
    if (!phone) return skip("No valid phone number");
    if (!isDeliveredOrder(o) && !force.includes(id)) return skip("Not delivered yet", true);
    if (seen.has(phone) || sentPhones.has(phone)) return skip("Same customer, already in this list");
    if (!force.includes(id)) {
      const ret = returns[String(id || "").trim()];
      if (ret && !ret.moneyReleased) return skip("Return or refund still open", true);
      if (log[phone]) return skip(`Asked on ${shortDate(log[phone])}`, true);
    }
    seen.add(phone);
    ready.push(o);
  });
  return { ready, skipped };
};

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const writeJson = (key, v) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
};

export const loadAsked = () => (typeof window === "undefined" ? {} : readJson(LOG_KEY) || {});

// asked = false takes the phone back off the list.
export const saveAsked = (phones, asked = true) => {
  const log = loadAsked();
  phones.filter(Boolean).forEach((p) => {
    if (asked) log[p] = Date.now();
    else delete log[p];
  });
  writeJson(LOG_KEY, log);
  return log;
};

// The app returns only order IDs, on a fresh page load, so remember what the
// batch was and whose phone each ID belongs to.
export const rememberHandoff = (key, orders) =>
  writeJson(HANDOFF_KEY, {
    key,
    phones: Object.fromEntries(orders.map((o) => [String(o["Order ID"]), phone10Of(o)])),
  });

// Phones the app says it sent a review request to ([] for other messages).
export const takeHandoffPhones = (sentIds) => {
  const h = readJson(HANDOFF_KEY);
  try {
    localStorage.removeItem(HANDOFF_KEY);
  } catch {}
  if (h?.key !== TP_KEY) return [];
  return sentIds.map((id) => h.phones?.[id]).filter(Boolean);
};
