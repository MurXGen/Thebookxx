// Merge India Post bulk files (Speed / Contractual .xlsx) saved on different
// devices into one. Rows are matched by order ID (BULK REFERENCE), then by
// barcode, then by mobile + pincode + name. For a parcel found in more than
// one file, empty fields are filled from the other files, and when two files
// disagree the newest file wins (each disagreement is listed).

import { productFromTracking, SPEED_MAX_GRAMS } from "./indiaPostBulk";

// Fields compared / filled. Order matters only for the conflict list.
export const MERGE_FIELDS = [
  ["barcode", "Barcode"],
  ["weight", "Weight"],
  ["receiverName", "Name"],
  ["mobile", "Mobile"],
  ["add1", "Address 1"],
  ["add2", "Address 2"],
  ["city", "City"],
  ["state", "State"],
  ["pincode", "Pincode"],
  ["length", "Length"],
  ["breadth", "Breadth"],
  ["height", "Height"],
  ["codCode", "COD"],
  ["codValue", "COD value"],
];

const s = (v) => (v === undefined || v === null ? "" : String(v).trim());
const norm = (v) => s(v).toUpperCase().replace(/\s+/g, " ");

export function rowKey(r) {
  const oid = norm(r.orderId);
  if (oid) return `o:${oid}`;
  const bc = norm(r.barcode);
  if (bc) return `b:${bc}`;
  return `p:${s(r.mobile).replace(/\D/g, "").slice(-10)}|${s(r.pincode)}|${norm(r.receiverName)}`;
}

// Speed or Contractual for a whole file: barcodes first (E… / C…), then the
// file name (our downloads are "indiapost-speed-…" / "indiapost-contractual-…"),
// then weights (under 500 g → Speed).
export function detectProduct(rows, fileName = "") {
  let sp = 0;
  let ct = 0;
  rows.forEach((r) => {
    const p = productFromTracking(r.barcode);
    if (p === "speed") sp += 1;
    else if (p === "contractual") ct += 1;
  });
  if (sp || ct) return sp >= ct ? "speed" : "contractual";
  if (/speed/i.test(fileName)) return "speed";
  if (/contract/i.test(fileName)) return "contractual";
  const ws = rows.map((r) => parseFloat(r.weight)).filter((w) => w > 0);
  if (ws.length) return ws.filter((w) => w < SPEED_MAX_GRAMS).length * 2 >= ws.length ? "speed" : "contractual";
  return "speed";
}

// sources: [{ id, name, at (ms, newer wins), product, rows }]
// → { speed: {rows, dupes, conflicts, files}, contractual: {...} }
export function mergeSources(sources) {
  const out = {};
  const ordered = [...sources].sort((a, b) => a.at - b.at); // oldest first; later overwrite
  ordered.forEach((src) => {
    const g = (out[src.product] ||= { map: new Map(), order: [], dupes: 0, conflicts: [], files: 0 });
    g.files += 1;
    src.rows.forEach((r) => {
      const k = rowKey(r);
      const cur = g.map.get(k);
      if (!cur) {
        g.map.set(k, { ...r, _from: [src.name] });
        g.order.push(k);
        return;
      }
      g.dupes += 1;
      const next = { ...cur, _from: [...new Set([...cur._from, src.name])] };
      if (!s(next.orderId) && s(r.orderId)) next.orderId = r.orderId;
      MERGE_FIELDS.forEach(([f, label]) => {
        const a = s(cur[f]);
        const b = s(r[f]);
        if (!b) return; // nothing new
        if (!a) {
          next[f] = r[f];
          return;
        }
        if (norm(a) !== norm(b)) {
          g.conflicts.push({ key: k, orderId: s(r.orderId) || s(cur.orderId), field: label, kept: b, was: a, file: src.name });
          next[f] = r[f];
        }
      });
      if (r.codCode) next.isCOD = true;
      g.map.set(k, next);
    });
  });
  const res = {};
  Object.entries(out).forEach(([p, g]) => {
    res[p] = {
      rows: g.order.map((k, i) => ({ ...g.map.get(k), serial: i + 1 })),
      dupes: g.dupes,
      conflicts: g.conflicts,
      files: g.files,
    };
  });
  return res;
}
