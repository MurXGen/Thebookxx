"use client";

// Visitors: what happens to bags that are started on the store, from the
// "Abandoned Cart" sheet. One cart per shopper (see cartMerge.js). Read-only.
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Lightbulb, RefreshCw } from "lucide-react";
import { parseCartBooks } from "@/utils/cartRecovery";
import { shopperCarts } from "./cartMerge";
import { Totals } from "./FileReview";
import "./FileReview.css";
import "./Pages.css";

const DAY = 864e5;
const RANGES = [
  ["7", "7 days", 7],
  ["30", "30 days", 30],
  ["90", "90 days", 90],
  ["all", "All time", null],
];
const BOOK_SORTS = [
  ["left", "Most abandoned"],
  ["carts", "Most carted"],
  ["conv", "Best converting"],
];
// A row needs this many carts before its rate is ranked or used in advice.
const MIN_N = 5;

const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
// Books snapshot → titles (catalogue-aware, so titles with commas stay whole).
const titlesOf = (s) => parseCartBooks(s).map((b) => b.name);

// Duration → "2 min", "1 h 5 min", "3 d".
const dur = (ms) => {
  if (!(ms > 0)) return "—";
  const m = Math.round(ms / 60000);
  if (m < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const d = Math.floor(h / 24);
  return `${d} d${h % 24 ? ` ${h % 24} h` : ""}`;
};

const sourceOf = (src) => {
  const s = String(src || "").trim();
  if (!s || s === "/") return "Home page";
  if (s.startsWith("/bag")) return "Bag page";
  if (/^\/(books|author)\//.test(s)) return "Book page";
  if (s.startsWith("/profile")) return "Profile";
  if (/^\/(search|category|genre|collections?)/.test(s)) return "Browse & search";
  return "Other pages";
};

// Bucket helper: [{label, test}] → rows with carts / converted / value.
function bucket(carts, defs) {
  return defs.map(({ label, test }) => {
    const rows = carts.filter(test);
    const conv = rows.filter((c) => c.done).length;
    return {
      label,
      n: rows.length,
      conv,
      rate: pct(conv, rows.length),
      lost: rows.filter((c) => !c.done).reduce((s, c) => s + c.cartValue, 0),
    };
  });
}

export default function InsightsPanel({ onOpenCarts }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [range, setRange] = useState("30");
  const [bookSort, setBookSort] = useState("left");
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const r = await fetch("/api/abandoned-cart", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setRows(Array.isArray(d.carts) ? d.carts : []);
    } catch {
      setErr("Couldn't load the bags. Tap Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const a = useMemo(() => {
    const now = Date.now();
    const days = RANGES.find((r) => r[0] === range)?.[2];
    const since = days ? now - days * DAY : 0;
    const merged = shopperCarts(rows);
    const dupRows = rows.length - merged.length;
    const all = merged.filter((c) => !since || c.at >= since);
    const emptied = all.filter((c) => c.itemCount <= 0 && !c.done);
    // Everything below is about real bags (at least one book, or ordered).
    const carts = all.filter((c) => c.itemCount > 0 || c.done);
    const done = carts.filter((c) => c.done);
    const open = carts.filter((c) => !c.done);
    const withPhone = (c) => /^\d{10}$/.test(c.phone || "");

    const kpi = {
      carts: carts.length,
      conv: done.length,
      rate: pct(done.length, carts.length),
      lost: open.reduce((s, c) => s + c.cartValue, 0),
      won: done.reduce((s, c) => s + c.cartValue, 0),
      avgOpen: open.length ? open.reduce((s, c) => s + c.cartValue, 0) / open.length : 0,
      avgDone: done.length ? done.reduce((s, c) => s + c.cartValue, 0) / done.length : 0,
      phoneShare: pct(carts.filter(withPhone).length, carts.length),
      emptied: emptied.length,
    };

    // Recover now: open bags with a phone, by how long since last touch.
    const age = (c) => (now - c.upd) / DAY;
    const recover = [
      ["Today", (c) => age(c) < 1],
      ["1–3 days", (c) => age(c) >= 1 && age(c) < 3],
      ["3–7 days", (c) => age(c) >= 3 && age(c) < 7],
      ["Older", (c) => age(c) >= 7],
    ].map(([label, test]) => {
      const r = open.filter((c) => test(c));
      const reach = r.filter(withPhone);
      return { label, n: r.length, reach: reach.length, value: reach.reduce((s, c) => s + c.cartValue, 0) };
    });

    const bySize = bucket(carts, [
      { label: "1 book", test: (c) => c.itemCount <= 1 },
      { label: "2 books", test: (c) => c.itemCount === 2 },
      { label: "3 books", test: (c) => c.itemCount === 3 },
      { label: "4+ books", test: (c) => c.itemCount >= 4 },
    ]);
    const byValue = bucket(carts, [
      { label: "Under ₹300", test: (c) => c.cartValue < 300 },
      { label: "₹300–499", test: (c) => c.cartValue >= 300 && c.cartValue < 500 },
      { label: "₹500–799", test: (c) => c.cartValue >= 500 && c.cartValue < 800 },
      { label: "₹800+", test: (c) => c.cartValue >= 800 },
    ]);
    const srcLabels = [...new Set(carts.map((c) => sourceOf(c.source)))];
    const bySource = bucket(
      carts,
      srcLabels.map((l) => ({ label: l, test: (c) => sourceOf(c.source) === l })),
    ).sort((x, y) => y.n - x.n);
    const byAction = bucket(carts, [
      { label: "Opened the bill", test: (c) => c.viewBillClicks > 0 },
      { label: "Didn't open the bill", test: (c) => !c.viewBillClicks },
      { label: "Tapped “Suggest me”", test: (c) => c.suggestClicks > 0 },
      { label: "Left a phone number", test: withPhone },
      { label: "No phone number", test: (c) => !withPhone(c) },
    ]);

    // Per book across bags.
    const books = new Map();
    carts.forEach((c) =>
      new Set(titlesOf(c.books)).forEach((t) => {
        const k = t.toLowerCase();
        if (!books.has(k)) books.set(k, { name: t, carts: 0, conv: 0 });
        const b = books.get(k);
        b.carts += 1;
        if (c.done) b.conv += 1;
      }),
    );
    const bookList = [...books.values()].map((b) => ({ ...b, left: b.carts - b.conv, rate: pct(b.conv, b.carts) }));

    // Daily bags (last 30 days max) with converted share.
    const span = Math.min(days || 30, 30);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const startMs = start.getTime() - (span - 1) * DAY;
    const daily = Array.from({ length: span }, (_, i) => ({ t: startMs + i * DAY, n: 0, c: 0 }));
    carts.forEach((c) => {
      const i = Math.floor((c.at - startMs) / DAY);
      if (i >= 0 && i < span) {
        daily[i].n += 1;
        if (c.done) daily[i].c += 1;
      }
    });

    // Timing: gap between one shopper starting a cart and the next one.
    const arrivals = all.map((c) => c.at).filter(Boolean).sort((x, y) => x - y);
    const gaps = arrivals.slice(1).map((t, i) => t - arrivals[i]);
    const sortedGaps = [...gaps].sort((x, y) => x - y);
    let longest = { ms: 0, from: 0 };
    gaps.forEach((g, i) => {
      if (g > longest.ms) longest = { ms: g, from: arrivals[i] };
    });
    const hours = Array(24).fill(0);
    arrivals.forEach((t) => (hours[new Date(t).getHours()] += 1));
    const peak = hours.indexOf(Math.max(...hours));
    const active = open.map((c) => c.upd - c.at).filter((x) => x > 0).sort((x, y) => x - y);
    const timing = {
      avgGap: gaps.length ? gaps.reduce((s2, g) => s2 + g, 0) / gaps.length : 0,
      medGap: sortedGaps.length ? sortedGaps[Math.floor(sortedGaps.length / 2)] : 0,
      longest,
      peak: arrivals.length ? peak : null,
      // Median, so shoppers who return days later don't skew it.
      avgActive: active.length ? active[Math.floor(active.length / 2)] : 0,
      perDay: arrivals.length ? arrivals.length / Math.max(1, (now - (since || arrivals[0])) / DAY) : 0,
      sinceLast: arrivals.length ? now - arrivals[arrivals.length - 1] : 0,
    };
    const lastOpen = [...open].sort((x, y) => y.upd - x.upd)[0] || null;

    // ── What to improve — rules over the numbers above ─────────────────
    const tips = [];
    const add = (tone, title, body) => tips.push({ tone, title, body });
    const hot = recover[0].value + recover[1].value;
    const hotN = recover[0].reach + recover[1].reach;
    if (hotN > 0)
      add("act", `Recover ${inr(hot)} in the last 3 days`, `${hotN} open bag${hotN === 1 ? "" : "s"} from the last 3 days have a phone number. Message them on WhatsApp today, while they still remember the books.`);
    if (kpi.carts >= MIN_N && kpi.phoneShare < 50)
      add("warn", `Only ${kpi.phoneShare}% of bags have a phone number`, `The rest can't be followed up. Ask for a WhatsApp number earlier — when a book is added or with the offer timer — not only at checkout.`);
    const billY = byAction[0], billN = byAction[1];
    if (billY.n >= MIN_N && billN.n >= MIN_N && billY.rate + 5 < billN.rate)
      add("warn", `Opening the bill lowers conversion (${billY.rate}% vs ${billN.rate}%)`, `Shoppers who see the bill drop off more — the delivery/COD charges may be a surprise. Show those charges on the book page and bag before the bill.`);
    else if (billY.n >= MIN_N && billN.n >= MIN_N && billY.rate > billN.rate + 5)
      add("good", `Shoppers who open the bill convert ${billY.rate}% vs ${billN.rate}%`, `The bill reassures people. Make "View bill" more prominent in the bag.`);
    const one = bySize[0];
    const multi = bySize.slice(1).reduce((s, b) => ({ n: s.n + b.n, conv: s.conv + b.conv }), { n: 0, conv: 0 });
    if (one.n >= MIN_N && multi.n >= MIN_N && pct(multi.conv, multi.n) > one.rate + 5)
      add("idea", `Bigger bags convert better (${pct(multi.conv, multi.n)}% vs ${one.rate}% for 1 book)`, `${pct(one.n, kpi.carts)}% of bags hold a single book. Nudge a second book — "add 1 more for free bookmarks / free delivery", bundles, or "Suggest me" in the bag.`);
    const big = byValue[3];
    if (big.n >= MIN_N && big.rate + 5 < kpi.rate)
      add("warn", `₹800+ bags convert only ${big.rate}% (${inr(big.lost)} left)`, `Big baskets hesitate. Offer the ₹99 advance / prepaid saving clearly, or a small discount above ₹800.`);
    const leak = bookList.filter((b) => b.carts >= MIN_N).sort((x, y) => x.rate - y.rate || y.left - x.left)[0];
    if (leak && leak.rate + 5 < kpi.rate)
      add(
        "idea",
        `"${leak.name}" is in ${leak.carts} bags but only ${leak.rate}% ordered`,
        /price\s*drop/i.test(leak.name)
          ? "It's already a price drop, so price isn't the blocker — check the cover, description, delivery time shown and that it's in stock."
          : "Check its price, cover and description, and that it's in stock — or try a price drop on it.",
      );
    if (kpi.emptied >= MIN_N)
      add("warn", `${kpi.emptied} bags were emptied`, `Shoppers added books and then removed everything. Look at delivery charges and dates shown in the bag — that's usually where they back out.`);
    const weakSrc = bySource.filter((s) => s.n >= MIN_N && s.label !== "Other pages").sort((x, y) => x.rate - y.rate)[0];
    if (weakSrc && weakSrc.rate + 5 < kpi.rate)
      add("idea", `Bags started on the ${weakSrc.label.toLowerCase()} convert ${weakSrc.rate}%`, `That's below your ${kpi.rate}% average — give that page a clearer "Checkout" path and the offer timer.`);
    if (!tips.length && kpi.carts)
      add("good", "No obvious leaks in this range", "Keep nudging fresh bags on WhatsApp and watch the books table for titles people leave behind.");

    return { kpi, recover, bySize, byValue, bySource, byAction, bookList, daily, tips, timing, lastOpen, all, dupRows, merged: merged.length };
  }, [rows, range]);

  const books = useMemo(() => {
    const by = {
      left: (x, y) => y.left - x.left || y.carts - x.carts,
      carts: (x, y) => y.carts - x.carts,
      conv: (x, y) => (y.carts >= MIN_N) - (x.carts >= MIN_N) || y.rate - x.rate || y.carts - x.carts,
    }[bookSort];
    return [...a.bookList].sort(by);
  }, [a.bookList, bookSort]);
  const shown = showAll ? books : books.slice(0, 12);
  const maxCarts = Math.max(1, ...books.map((b) => b.carts));
  const maxDay = Math.max(1, ...a.daily.map((d) => d.n));
  const k = a.kpi;

  // Bar length = bags, darker part = the share that ordered.
  const rates = (title, sub, list) => {
    const max = Math.max(1, ...list.map((r) => r.n));
    return (
      <section className="fr-sec pg-card">
        <h2>{title}</h2>
        <p>{sub}</p>
        <ul className="pg-bars vs-bars">
          {list.map((r) => (
            <li key={r.label}>
              <span>{r.label}</span>
              <i title={`${r.n} bags, ${r.conv} ordered, ${inr(r.lost)} left`}><u style={{ width: `${(r.n / max) * 100}%` }}><s style={{ width: `${r.rate}%` }} /></u></i>
              <b>{r.n}</b>
              <small className={r.n < MIN_N ? "" : r.rate >= k.rate + 5 ? "is-good" : r.rate + 5 < k.rate ? "is-bad" : ""}>{r.n ? `${r.rate}% ordered` : "none"}</small>
            </li>
          ))}
        </ul>
      </section>
    );
  };
  const t = a.timing;
  const hour = t.peak == null ? "" : `${((t.peak + 11) % 12) + 1} ${t.peak < 12 ? "am" : "pm"}`;
  const reach = a.recover.reduce((s, r) => s + r.reach, 0);
  const waiting = loading && !rows.length;

  return (
    <div className="fr">
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Date range">
          {RANGES.map(([key, label]) => <button key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)}>{label}</button>)}
        </div>
        <button type="button" className="fr-btn" onClick={load} disabled={loading} data-no-busy><RefreshCw size={16} className={loading ? "mo-spin" : ""} /> Refresh</button>
      </div>
      {err && <p className="pg-empty is-bad">{err}</p>}
      {waiting ? (
        <div className="fr-sec pg-skel" aria-label="Loading visitors">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
      ) : !k.carts ? (
        !err && <p className="pg-empty">No bags in this range.</p>
      ) : (
        <>
          <Totals items={[
            { l: "Bags that became orders", v: `${k.rate}% · ${k.conv} of ${k.carts}` },
            { l: "Left in open bags", v: inr(k.lost) },
            { l: "Ordered from bags", v: inr(k.won) },
            { l: "Gave a phone number", v: `${k.phoneShare}%` },
          ]} />

          <section className="fr-sec pg-card">
            <h2>What to improve</h2>
            <ol className="vs-tips">
              {a.tips.map((x) => {
                const Icon = x.tone === "good" ? CheckCircle2 : x.tone === "warn" ? AlertTriangle : Lightbulb;
                return <li key={x.title} className={`is-${x.tone}`}><Icon size={19} /><span><b>{x.title}</b><small>{x.body}</small></span></li>;
              })}
            </ol>
          </section>

          <div className="pg-two is-even">
            <section className="fr-sec pg-card">
              <h2>Message them now</h2>
              <p>Open bags with a phone number, by when the shopper was last here.</p>
              <ul className="vs-list">{a.recover.map((r) => <li key={r.label}><span>{r.label}<small>{r.reach} of {r.n} have a number</small></span><b>{inr(r.value)}</b></li>)}</ul>
              {reach > 0 && <button type="button" className="fr-btn is-main" onClick={onOpenCarts}>Open Abandoned carts</button>}
            </section>
            <section className="fr-sec pg-card">
              <h2>When they shop</h2>
              <p>How often a new bag is started, and how long people stay.</p>
              <ul className="vs-list">
                <li><span>Busiest hour<small>{t.perDay.toFixed(1)} new bags a day</small></span><b>{hour}</b></li>
                <li><span>Usual gap between new bags</span><b>{dur(t.medGap)}</b></li>
                <li><span>Last new bag</span><b>{dur(t.sinceLast)} ago</b></li>
                <li><span>Usual time in a bag before leaving</span><b>{dur(t.avgActive)}</b></li>
              </ul>
            </section>
          </div>

          <section className="fr-sec pg-card">
            <h2>New bags each day</h2>
            <p>The darker part became an order.</p>
            <div className="vs-days">
              {a.daily.map((d) => {
                const day = new Date(d.t);
                return (
                  <div key={d.t} title={`${day.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${d.n} bags, ${d.c} ordered`}>
                    <i style={{ height: `${(d.n / maxDay) * 100}%` }}><u style={{ height: `${pct(d.c, d.n)}%` }} /></i>
                    <span>{day.getDate()}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="pg-two is-even">
            {rates("Where bags start", "The page the first book was added on.", a.bySource)}
            {rates("What shoppers did", "And how many of them ordered.", a.byAction)}
            {rates("Books in the bag", "Do bigger bags order more?", a.bySize)}
            {rates("Bag value", "Which totals make people stop?", a.byValue)}
          </div>

          <section className="fr-sec pg-card">
            <div className="pg-bar">
              <h2>Books in bags</h2>
              <div className="pg-seg" role="group" aria-label="Sort books">
                {BOOK_SORTS.map(([key, label]) => <button key={key} type="button" aria-pressed={bookSort === key} onClick={() => setBookSort(key)}>{label}</button>)}
              </div>
            </div>
            <ul className="pg-bars vs-bars is-books">
              {shown.map((b) => (
                <li key={b.name}>
                  <span title={b.name}>{b.name}</span>
                  <i title={`In ${b.carts} bags, ${b.conv} ordered`}><u style={{ width: `${(b.carts / maxCarts) * 100}%` }}><s style={{ width: `${b.rate}%` }} /></u></i>
                  <b>{b.left} left</b>
                  <small className={b.carts < MIN_N ? "" : b.rate >= k.rate + 5 ? "is-good" : b.rate + 5 < k.rate ? "is-bad" : ""}>{b.rate}% ordered</small>
                </li>
              ))}
            </ul>
            {books.length > 12 && <button type="button" className="fr-btn vs-more" onClick={() => setShowAll((x) => !x)}>{showAll ? "Show the top 12" : `Show all ${books.length} books`}</button>}
          </section>
        </>
      )}
    </div>
  );
}
