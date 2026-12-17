// Order status log, kept in this browser (IndexedDB) and moved between devices
// as CSV. Every entry has a unique id, so importing the same change twice
// never creates a second row.
// Entry: { id, ts, oid, name, from, to, device }

const DB = "mo_status_log";
const STORE = "changes";
const DEVICE_KEY = "mo_device_name";
const MIN_TS = Date.UTC(2020, 0, 1);

let entries = []; // newest first
let snapshot = { entries, ready: false };
let loading = null;
let channel = null;
const subs = new Set();

const publish = (ready = snapshot.ready) => {
  snapshot = { entries, ready };
  subs.forEach((f) => f());
};
const byNewest = (a, b) => b.ts - a.ts || (a.id < b.id ? 1 : -1);

const openDb = () =>
  new Promise((ok, bad) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
const readAll = async () => {
  const db = await openDb();
  try {
    return await new Promise((ok, bad) => {
      const r = db.transaction(STORE).objectStore(STORE).getAll();
      r.onsuccess = () => ok(r.result || []);
      r.onerror = () => bad(r.error);
    });
  } finally {
    db.close();
  }
};
const putAll = async (list) => {
  const db = await openDb();
  try {
    await new Promise((ok, bad) => {
      const tx = db.transaction(STORE, "readwrite");
      list.forEach((e) => tx.objectStore(STORE).put(e));
      tx.oncomplete = ok;
      tx.onerror = () => bad(tx.error);
      tx.onabort = () => bad(tx.error);
    });
  } finally {
    db.close();
  }
  channel?.postMessage("changed"); // other open tabs of this browser
};

const refresh = async () => {
  const saved = await readAll();
  const seen = new Set(saved.map((e) => e.id));
  // Keep anything recorded while the read was running.
  entries = [...saved, ...entries.filter((e) => !seen.has(e.id))].sort(byNewest);
  publish(true);
};
export const loadStatusLog = () => {
  if (typeof indexedDB === "undefined") return Promise.resolve();
  if (!loading) {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(DB);
      channel.onmessage = () => refresh().catch(() => {});
    }
    loading = refresh().catch((e) => {
      console.error("Status log couldn't be read:", e);
      publish(true);
    });
  }
  return loading;
};

export const subscribeStatusLog = (f) => {
  subs.add(f);
  loadStatusLog();
  return () => subs.delete(f);
};
export const getStatusLog = () => snapshot;
const EMPTY = { entries: [], ready: false };
export const getServerStatusLog = () => EMPTY;

/* ── This device's name (shown on each change) ── */
const guessDevice = () => {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Computer";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, br].filter(Boolean).join(" ");
};
export const deviceName = () => {
  try {
    return localStorage.getItem(DEVICE_KEY) || guessDevice();
  } catch {
    return guessDevice();
  }
};
export const setDeviceName = (v) => {
  try {
    const n = String(v || "").trim().slice(0, 40);
    if (n) localStorage.setItem(DEVICE_KEY, n);
    else localStorage.removeItem(DEVICE_KEY);
  } catch {}
};

/* ── Recording ── */
export const recordStatusChange = ({ oid, name = "", from = "", to }) => {
  const a = String(from || "").trim();
  const b = String(to || "").trim();
  const id = String(oid || "").trim();
  if (!id || !b || a === b) return;
  const ts = Date.now();
  const e = {
    id: `${ts.toString(36)}-${id}-${Math.random().toString(36).slice(2, 8).padEnd(6, "0")}`,
    ts,
    oid: id,
    name: String(name || "").replace(/\s*\(unconfirmed\)\s*/i, "").trim(),
    from: a,
    to: b,
    device: deviceName(),
  };
  if (!entries.length) navigator.storage?.persist?.().catch?.(() => {});
  entries = [e, ...entries];
  publish();
  putAll([e]).catch((err) => console.error("Status log couldn't be saved:", err));
};

/* ── CSV ── */
const COLS = ["Change ID", "Date and time", "Order ID", "Customer", "Old status", "New status", "Device"];
const p2 = (n) => String(n).padStart(2, "0");
const stamp = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
// A leading ' stops Excel running a cell that starts like a formula.
const cell = (v) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r']/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
const uncell = (v) => {
  const s = String(v ?? "").trim();
  return /^'[=+\-@']/.test(s) ? s.slice(1) : s;
};
export const toCsv = (list) =>
  `﻿${[COLS, ...list.map((e) => [e.id, stamp(e.ts), e.oid, e.name, e.from, e.to, e.device])]
    .map((r) => r.map(cell).join(","))
    .join("\r\n")}\r\n`;

const parseRows = (text) => {
  const t = text.replace(/^﻿/, "").replace(/^sep=.\r?\n/i, "");
  const first = t.slice(0, t.indexOf("\n") < 0 ? t.length : t.indexOf("\n"));
  const sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c !== '"') cur += c;
      else if (t[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = false;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(cur);
      cur = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) rows.push([...row, cur]);
  return rows.filter((r) => r.some((x) => x.trim()));
};
// Excel may rewrite the date on save, so day-first forms are read too.
const parseWhen = (s) => {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
  if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime();
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
  return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime() : NaN;
};
const okTs = (n) => Number.isFinite(n) && n > MIN_TS && n < Date.now() + 86400000;

export const fromCsv = (text) => {
  const [head, ...rows] = parseRows(text);
  const at = Object.fromEntries(COLS.map((c) => [c, (head || []).findIndex((h) => h.trim().toLowerCase() === c.toLowerCase())]));
  if (at["Order ID"] < 0 || at["New status"] < 0)
    throw new Error("This isn't a status log CSV. It needs Order ID and New status columns.");
  let bad = 0;
  const list = [];
  rows.forEach((r) => {
    const g = (c) => (at[c] < 0 ? "" : uncell(r[at[c]]).slice(0, 200));
    const oid = g("Order ID");
    const to = g("New status");
    const rawId = g("Change ID");
    // The id starts with the exact time, so it survives Excel's date changes.
    const m = /^([0-9a-z]{8})-.+-[0-9a-z]+$/.exec(rawId);
    const fromId = m ? parseInt(m[1], 36) : NaN;
    const ts = okTs(fromId) ? fromId : parseWhen(g("Date and time"));
    if (!oid || !to || !okTs(ts)) {
      bad += 1;
      return;
    }
    const from = g("Old status");
    list.push({ id: rawId || `${ts.toString(36)}-${oid}-${to.toLowerCase().replace(/[^a-z]/g, "") || "x"}`, ts, oid, name: g("Customer"), from, to, device: g("Device") });
  });
  return { list, bad };
};

// Same id = same change. The same change saved by two devices within a minute
// (both had the order open) also counts once.
export const mergeEntries = (have, incoming) => {
  const ids = new Set(have.map((e) => e.id));
  const key = (e) => `${e.oid}|${e.from}|${e.to}`.toLowerCase();
  const near = new Map();
  const note = (e) => near.set(key(e), [...(near.get(key(e)) || []), e]);
  have.forEach(note);
  const added = [];
  let dup = 0;
  incoming.forEach((e) => {
    if (ids.has(e.id) || (near.get(key(e)) || []).some((x) => x.device !== e.device && Math.abs(x.ts - e.ts) < 60000)) {
      dup += 1;
      return;
    }
    ids.add(e.id);
    note(e);
    added.push(e);
  });
  return { added, dup };
};

export const importCsvText = async (text) => {
  await loadStatusLog();
  const { list, bad } = fromCsv(text);
  const { added, dup } = mergeEntries(entries, list);
  if (added.length) {
    await putAll(added);
    const ids = new Set(added.map((e) => e.id));
    entries = [...entries.filter((e) => !ids.has(e.id)), ...added].sort(byNewest);
    publish(true);
  }
  return { added: added.length, dup, bad };
};

// One row per order, latest change first.
export const groupByOrder = (list) => {
  const m = new Map();
  list.forEach((e) => {
    if (!m.has(e.oid)) m.set(e.oid, { oid: e.oid, name: "", items: [] });
    const g = m.get(e.oid);
    g.items.push(e);
    if (!g.name && e.name) g.name = e.name;
  });
  return [...m.values()];
};
