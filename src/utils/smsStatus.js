// India Post SMS → parcel status. Reads SMS text (messages separated by blank
// lines) and returns, per article number, "delivered" or "ofd" (out for
// delivery). Delivered wins when both appear for the same article.
// Examples it understands:
//   "Article CM228055937IN delivered on 2026-12-04 to aayappan …"
//   "Delivery attempt for BUSINESS_PARCEL No: CM228055937IN is Successful on …"
//   "Article EM123456789IN is out for delivery …"
// "is Unsuccessful" attempts are ignored.

const ARTICLE = /\b([A-Z]{2}\d{9}IN)\b/g;

const isDelivered = (m) =>
  /\bdelivered\s+(on|to|at)\b/i.test(m) ||
  /\bhas\s+been\s+delivered\b/i.test(m) ||
  /\bsuccessfully\s+delivered\b/i.test(m) ||
  /delivery\s+attempt[\s\S]*?\bis\s+successful\b/i.test(m);

const isOutForDelivery = (m) => /\bout\s*for\s*delivery\b/i.test(m) || /\bOFD\b/.test(m);

export function smsStatuses(text) {
  const out = new Map();
  String(text || "")
    .split(/\n\s*\n+/)
    .forEach((msg) => {
      const ids = [...msg.toUpperCase().matchAll(ARTICLE)].map((x) => x[1]);
      if (!ids.length) return;
      const st = isDelivered(msg) ? "delivered" : isOutForDelivery(msg) ? "ofd" : null;
      if (!st) return;
      ids.forEach((id) => {
        if (out.get(id) !== "delivered") out.set(id, st);
      });
    });
  return out;
}
