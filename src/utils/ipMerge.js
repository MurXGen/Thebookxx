// Merge India Post bulk files (Speed / Contractual .xlsx) saved on different
// devices into one. Rows are matched by order ID (BULK REFERENCE), then by
// barcode, then by mobile + pincode + name. For a parcel found in more than
// one file, empty fields are filled from the other files, and when two files
// disagree the newest file wins (each disagreement is listed).

import { productFromTracking, parseIpWorkbookFile } from "./indiaPostBulk";

// The two files the console downloads:
//   template: India Post's classic bulk template (ArticleDetails + 3 more tabs)
//   online:   the one-sheet file uploaded on the India Post website
//             ("New India Post format": has REG / OTP columns)
export const FORMATS = {
  template: { label: "India Post template", noun: "India Post template file" },
  online: { label: "Online upload", noun: "online upload file" },
};
export const PRODUCTS = {
  speed: { label: "Speed Post", prefix: "E" },
  contractual: { label: "Contractual", prefix: "C" },
};

// Which of the two files this is, from its ArticleDetails header row.
export async function detectFormat(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", sheetRows: 2 });
  const name = wb.SheetNames.find((n) => n.toLowerCase() === "articledetails") || wb.SheetNames[0];
  const head = (XLSX.utils.sheet_to_json(wb.Sheets[name] || {}, { header: 1 })[0] || []).map((h) =>
    String(h).trim().toUpperCase(),
  );
  const has = (h) => head.includes(h);
  if (!has("RECEIVER NAME") || !has("RECEIVER PINCODE")) return null; // not an India Post bulk file
  if (has("REG") || has("OTP")) return "online";
  if (has("SHAPE OF ARTICLE")) return "template";
  return null;
}

// Speed or Contractual from the file itself: barcodes (E… / C…) first, then
// the file name. { product, mixed, by } — product null when it can't tell.
export function detectProduct(rows, fileName = "") {
  let sp = 0;
  let ct = 0;
  rows.forEach((r) => {
    const p = productFromTracking(r.barcode);
    if (p === "speed") sp += 1;
    else if (p === "contractual") ct += 1;
  });
  if (sp && ct) return { product: null, mixed: true, by: "barcodes" };
  if (sp) return { product: "speed", by: "E… barcodes" };
  if (ct) return { product: "contractual", by: "C… barcodes" };
  if (/speed/i.test(fileName)) return { product: "speed", by: "file name" };
  if (/contract/i.test(fileName)) return { product: "contractual", by: "file name" };
  return { product: null, by: "" };
}

// Read + check one file against the merge it's being added to.
// set: { product (chosen), format (from the first file, or null) }
// → { ok, reason?, note?, format, product, rows, sender }
export async function readForMerge(file, set) {
  const format = await detectFormat(file).catch(() => null);
  if (!format) return { ok: false, reason: "Not an India Post bulk file (no ArticleDetails columns)." };
  if (set.format && format !== set.format)
    return {
      ok: false,
      format,
      reason: `This is an ${FORMATS[format].noun}. This merge is for ${FORMATS[set.format].noun}s only.`,
    };
  const { rows, sender } = await parseIpWorkbookFile(file);
  const d = detectProduct(rows, file.name);
  if (d.mixed) return { ok: false, format, reason: "This file has both Speed (E…) and Contractual (C…) barcodes." };
  if (d.product && d.product !== set.product)
    return {
      ok: false,
      format,
      product: d.product,
      reason: `This is a ${PRODUCTS[d.product].label} file (${d.by}). You're merging ${PRODUCTS[set.product].label}.`,
    };
  const note = d.product ? "" : `Type not detected: make sure it's a ${PRODUCTS[set.product].label} file.`;
  return { ok: true, format, product: set.product, rows, sender, note };
}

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
