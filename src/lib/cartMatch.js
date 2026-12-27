// Carts that did become orders but were never marked "Converted".
//
// The shopper's browser marks its cart once the order is confirmed on screen.
// UPI payments (the ₹99 COD advance too) are confirmed by hand, so when the
// shopper leaves first the cart stays "Active" for good. Here those carts are
// matched to an order when they are read; the sheet itself is not changed.
//
//  1. Same phone, ordered after the bag was started.
//  2. No phone to go by: exactly the same books, ordered within 30 minutes of
//     the cart's last activity.
// An order belongs to one cart only.

import { gvizQuery, tableToObjects, findColumn } from "@/lib/serverSheets";
import { parseSheetTime } from "@/lib/sheetTime";

const MIN = 60000;
const BOOKS_WINDOW = 30 * MIN;
const PHONE_AFTER = 24 * 60 * MIN;

const phone10 = (v) => {
  const d = String(v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? d : "";
};
const plain = (s) =>
  String(s)
    .toLowerCase()
    .replace(/\((price drop|free)[^)]*\)/g, "")
    .replace(/\s[x×]\s*\d+\s*$/, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
// Titles can hold commas, which also separate the cart's books, so compare the
// sorted comma pieces of both sides instead of whole titles.
const booksKey = (titles) =>
  titles.flatMap((t) => String(t).split(",")).map(plain).filter(Boolean).sort().join("|");
const cartKeyOf = (books) => booksKey([String(books ?? "")]);
const orderKeyOf = (list) =>
  booksKey([...String(list ?? "").matchAll(/^\s*\d+\.\s*(.*?)\s*\|/gm)].map((m) => m[1]));

const orderTime = (o) => {
  const t = parseSheetTime(o["Timestamp"]);
  if (t) return t;
  // Order IDs carry the time they were made: ORD + epoch ms.
  const m = String(o["Order ID"] ?? "").match(/^ORD(\d{13})$/);
  return m ? +m[1] : 0;
};

const isOpen = (c) =>
  !/convert/i.test(String(c["Status"] ?? "")) && !String(c["Order ID"] ?? "").trim();

// → Map(cart key → { orderId, name, phone })
export function matchCartsToOrders(cartRows, orderRows) {
  const taken = new Set(cartRows.map((c) => String(c["Order ID"] ?? "").trim()).filter(Boolean));
  const orders = orderRows
    .map((o) => ({
      id: String(o["Order ID"] ?? "").trim(),
      t: orderTime(o),
      phone: phone10(o["Phone Number"]),
      name: String(o["Customer Name"] ?? "").replace(/\s*\(unconfirmed\)\s*/i, "").trim(),
      books: orderKeyOf(o["Books List"]),
      status: String(o["Order Status"] ?? "").trim(),
    }))
    .filter((o) => o.id && o.t && o.status && !/unconfirmed/i.test(o.status) && !taken.has(o.id));
  const byPhone = new Map();
  const byBooks = new Map();
  const put = (map, k, o) => k && (map.has(k) ? map.get(k).push(o) : map.set(k, [o]));
  orders.forEach((o) => {
    put(byPhone, o.phone, o);
    put(byBooks, o.books, o);
  });

  const pairs = [];
  cartRows.forEach((c) => {
    const key = String(c["Cart Key"] ?? "").trim();
    const first = parseSheetTime(c["First Added"]);
    if (!key || !first || !isOpen(c)) return;
    const last = parseSheetTime(c["Last Updated"]) || first;
    const phone = phone10(c["Phone"]);
    const add = (o, rank) => pairs.push({ key, o, rank, gap: Math.abs(o.t - last) });
    if (phone)
      (byPhone.get(phone) || []).forEach((o) => {
        if (o.t >= first - MIN && o.t <= last + PHONE_AFTER) add(o, 0);
      });
    else
      (byBooks.get(cartKeyOf(c["Books"])) || []).forEach((o) => {
        if (o.t >= first - MIN && Math.abs(o.t - last) <= BOOKS_WINDOW) add(o, 1);
      });
  });

  // Phone matches first, then the closest in time.
  pairs.sort((a, b) => a.rank - b.rank || a.gap - b.gap);
  const out = new Map();
  const used = new Set();
  pairs.forEach(({ key, o }) => {
    if (out.has(key) || used.has(o.id)) return;
    used.add(o.id);
    out.set(key, { orderId: o.id, name: o.name, phone: o.phone });
  });
  return out;
}

const NEEDED = ["Timestamp", "Order ID", "Customer Name", "Phone Number", "Books List", "Order Status"];

// Cart rows with the missed orders filled in. If the orders can't be read, the
// rows come back as they are.
export async function withMissedOrders(cartRows) {
  try {
    const head = await gvizQuery({ tq: "select * limit 0" });
    const cols = NEEDED.map((label) => findColumn(head, label)?.id);
    if (cols.some((c) => !c)) return cartRows;
    const table = await gvizQuery({ tq: `select ${cols.join(",")}` });
    const found = matchCartsToOrders(cartRows, tableToObjects(table));
    if (!found.size) return cartRows;
    return cartRows.map((c) => {
      const hit = found.get(String(c["Cart Key"] ?? "").trim());
      if (!hit || !isOpen(c)) return c;
      return {
        ...c,
        Status: "Converted",
        "Order ID": hit.orderId,
        Name: String(c["Name"] ?? "").trim() || hit.name,
        Phone: phone10(c["Phone"]) || hit.phone,
      };
    });
  } catch {
    return cartRows;
  }
}
