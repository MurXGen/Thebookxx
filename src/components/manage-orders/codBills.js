// Mark paid: the India Post COD bills you have added, kept in this browser.
// One entry per bill: { bill, date: "YYYY-MM-DD", rows: [{ a: article, c: COD, d: delivered }] }
const KEY = "mo_cod_bills";
export const ARTICLE = /^[A-Z]{2}\d{9}IN$/;
export const upId = (v) => String(v || "").trim().toUpperCase();

// "31-10-2026", an Excel day number or an ISO date → "2026-10-31".
export const isoDay = (v) => {
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/^\d{4}-\d{2}-\d{2}/);
  if (m) return m[0];
  const n = Number(s);
  return n > 40000 && n < 80000 ? new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10) : "";
};

// Plain rows from any source (file, download, link) → bills. Anything that is
// not a real tracking ID is dropped.
export const toBills = (rows) => {
  const by = new Map();
  rows.slice(0, 20000).forEach((r) => {
    const a = upId(r.article);
    if (!ARTICLE.test(a)) return;
    const bill = String(r.bill || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40) || "NO-NUMBER";
    const x = by.get(bill) || { bill, date: "", rows: [] };
    x.date = x.date || isoDay(r.billDate) || isoDay((bill.match(/(20\d{2})(\d{2})(\d{2})/) || []).slice(1).join("-"));
    const c = Number(r.codValue);
    if (!x.rows.some((y) => y.a === a)) x.rows.push({ a, c: c > 0 && c < 1e6 ? c : 0, d: isoDay(r.deliveredDate) });
    by.set(bill, x);
  });
  return [...by.values()];
};

// → { bills, added } where `added` counts parcels that were not saved before.
export const mergeBills = (old, more) => {
  const by = new Map(old.map((b) => [b.bill, b]));
  let added = 0;
  more.forEach((b) => {
    const was = by.get(b.bill);
    const fresh = b.rows.filter((r) => !was?.rows.some((x) => x.a === r.a));
    added += fresh.length;
    by.set(b.bill, was ? { ...was, date: was.date || b.date, rows: [...was.rows, ...fresh] } : b);
  });
  return { bills: [...by.values()].sort((x, y) => (y.date || "").localeCompare(x.date || "") || y.bill.localeCompare(x.bill)), added };
};

export const loadBills = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((b) => b?.bill && Array.isArray(b.rows)) : [];
  } catch {
    return [];
  }
};
export const saveBills = (bills) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(bills));
    return true;
  } catch {
    return false;
  }
};

// Download and read back: a plain CSV that also opens in Excel.
const HEAD = ["bill", "bill_date", "article_number", "cod_value", "delivered_date", "order_id", "order_status"];
export const billsToCsv = (bills, orderOf) => {
  const cell = (v) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = bills.flatMap((b) =>
    b.rows.map((r) => {
      const o = orderOf(r.a);
      return [b.bill, b.date, r.a, r.c, r.d, o?.["Order ID"], o?.["Order Status"]].map(cell).join(",");
    }),
  );
  return [HEAD.join(","), ...lines].join("\r\n");
};
export const csvToRows = (text) => {
  const lines = String(text).replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  const cells = (l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim());
  const head = cells(lines[0] || "").map((h) => h.toLowerCase());
  const at = (n) => head.indexOf(n);
  if (at("article_number") < 0) throw new Error("This CSV has no article_number column.");
  return lines.slice(1).map((l) => {
    const c = cells(l);
    return { bill: c[at("bill")], billDate: c[at("bill_date")], article: c[at("article_number")], codValue: c[at("cod_value")], deliveredDate: c[at("delivered_date")] };
  });
};

// A link that carries the bills itself, squeezed small. Nothing is uploaded:
// the part after # never leaves the browser that opens it.
const pipe = async (bytes, via) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(via)).arrayBuffer());
export const billsToLink = async (bills) => {
  const text = bills.map((b) => [b.bill, b.date.replace(/-/g, ""), ...b.rows.map((r) => `${r.a.slice(0, -2)}.${r.c.toString(36)}.${r.d.replace(/-/g, "").slice(2)}`)].join("~")).join("\n");
  const z = await pipe(new TextEncoder().encode(text), new CompressionStream("deflate-raw"));
  let bin = "";
  z.forEach((x) => (bin += String.fromCharCode(x)));
  return `${window.location.origin}/manage-orders?view=mark-paid#bills=${btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
};
export const linkToRows = async (link) => {
  const code = (String(link).match(/#bills=([\w-]+)/) || [])[1];
  if (!code || code.length > 200000) throw new Error("That link has no bills in it.");
  const z = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const text = new TextDecoder().decode(await pipe(z, new DecompressionStream("deflate-raw")));
  const day = (s) => String(s || "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  return text.split("\n").flatMap((l) => {
    const [bill, date, ...rows] = l.split("~");
    return rows.map((r) => {
      const [a, c, d] = r.split(".");
      return { bill, billDate: day(date), article: `${a}IN`, codValue: parseInt(c, 36) || 0, deliveredDate: d ? day(`20${d}`) : "" };
    });
  });
};
