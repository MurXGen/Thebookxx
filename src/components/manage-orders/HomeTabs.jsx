"use client";

// Home → Sales, Fulfilment, Products and Customers. Each tab works its numbers
// out itself, so nothing here runs until that tab is open.
//
// `all` = every real order in the period, whatever its status. `counted` = the
// ones that are going ahead. Money and books use `counted`; anything about
// cancelling or delivery success has to use `all`, or it always reads 0%.
import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronRight, Copy, Plus } from "lucide-react";
import BookCoverImg from "@/components/BookCoverImg";
import { odd, sideSlots, useCenterNow } from "@/components/manage-orders/centerNow";
import AgeGroupsCard from "@/components/manage-orders/AgeGroupsCard";
import { TabHero } from "@/components/manage-orders/HomeHero";
import "./Home.css";

const DAY = 86400000;
const DAYS = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const inr = (v) => `${v < 0 ? "−" : ""}₹${Math.abs(Math.round(v || 0)).toLocaleString("en-IN")}`;
const num = (v) => Math.round(v || 0).toLocaleString("en-IN");
const shortInr = (v) => (v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(1)}k` : `₹${Math.round(v)}`);
const share = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const sum = (list, f) => list.reduce((t, x) => t + (f(x) || 0), 0);
const phone10 = (o) => String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10);
const isCod = (o) => /cash|cod/i.test(String(o["Payment Type"] || ""));
const isDone = (s) => /delivered|money received/i.test(s) && !/undelivered/i.test(s);
const tracked = (o) => String(o["Shipping ID"] || o.shippingId || "").trim() !== "";
// The further along, the deeper the orange; green once it has arrived.
const stage = (s) =>
  /money received/i.test(s) ? "st-paid"
  : isDone(s) ? "st-done"
  : /refund/i.test(s) ? "st-refund"
  : /cancel|return|\brto\b|lost|fail/i.test(s) ? "st-lost"
  : /hold/i.test(s) ? "st-hold"
  : /out for delivery/i.test(s) ? "st-out"
  : /transit|shipped/i.test(s) && !/getting/i.test(s) ? "st-way"
  : /process|getting|confirmed/i.test(s) && !/unconfirm/i.test(s) ? "st-pack"
  : "st-wait";
const titleCase = (s) => String(s || "").replace(/(^|[\s-])\w/g, (x) => x.toUpperCase());

function Card({ title, note, right, children, className = "" }) {
  return (
    <section className={`hm-card ${className}`}>
      <header className="hm-head">
        <div>
          <h2>{title}</h2>
          {note ? <p>{note}</p> : null}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

function Seg({ value, onChange, options, label }) {
  return (
    <div className="hm-seg" role="group" aria-label={label}>
      {options.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>
          {t}
        </button>
      ))}
    </div>
  );
}

const Empty = ({ children }) => <p className="hm-empty">{children}</p>;

// Label, bar and value on one line. Rows with onClick are buttons.
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="hm-bars">
      {rows.map((r) => {
        const Tag = r.onClick ? "button" : "div";
        return (
          <li key={r.key || r.label}>
            <Tag {...(r.onClick ? { type: "button", onClick: r.onClick, title: r.hint } : {})}>
              <span className="hm-bar-l">
                {r.label}
                {r.sub ? <small>{r.sub}</small> : null}
              </span>
              <span className="hm-bar-v">
                {r.display}
                {r.extra ? <small>{r.extra}</small> : null}
              </span>
              <span className="hm-bar-t" aria-hidden="true" data-top={r.value === max ? "" : undefined}>
                <i style={{ width: `${r.value ? Math.max(1.5, (r.value / max) * 100) : 0}%` }} />
              </span>
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}

// Upright columns. When today (or this month) is among them it sits in the
// middle, with the days still to come after it; earlier ones scroll in from
// the left. Without a current column they all fit the card.
// col: { key, d, label, sub, now, today, future, tip, cap, parts: [{ v, cls }] }
function Columns({ cols, avg, avgLabel, label, monthly }) {
  const tot = (c) => sum(c.parts, (p) => p.v);
  const max = Math.max(1, avg || 0, ...cols.map(tot));
  const cur = cols.length > 2 ? cols.findIndex((c) => c.today) : -1;
  const view = cur < 0 ? cols.length : odd(cols.length);
  const { before, after } = cur < 0 ? { before: 0, after: 0 } : sideSlots(cols.length, cur, view);
  const last = cols[cols.length - 1]?.d;
  const slots = [
    ...Array.from({ length: before }, (_, i) => ({ key: `b${i}`, future: true, parts: [] })),
    ...cols,
    ...Array.from({ length: after }, (_, i) => {
      const d = monthly
        ? new Date(last.getFullYear(), last.getMonth() + i + 1, 1)
        : new Date(last.getFullYear(), last.getMonth(), last.getDate() + i + 1);
      return {
        key: `a${i}`,
        future: true,
        parts: [],
        label: monthly ? d.toLocaleDateString("en-IN", { month: "short" }) : String(d.getDate()),
        sub: monthly ? "" : d.toLocaleDateString("en-IN", { weekday: "short" }),
      };
    }),
  ];
  const many = view > 16;
  const mid = Math.max(0, cur) + before;
  const ref = useCenterNow(`${cols[0]?.key}|${cols.length}|${cur}`);
  return (
    <div className="hm-chart" role="img" aria-label={label}>
      <div className="hm-scroll" ref={ref}>
        <div className="hm-track" style={cur < 0 ? undefined : { "--n": slots.length, "--v": view, "--vs": Math.min(view, 15) }}>
          <div className={`hm-cols${many ? " many" : ""}`}>
            {avg > 0 && (
              <span className="hm-avg" style={{ bottom: `${(avg / max) * 100}%` }} aria-hidden="true">
                <em>{avgLabel}</em>
              </span>
            )}
            {slots.map((c) => (
              <span key={c.key} className={`hm-col${c.now ? " now" : ""}${c.future ? " future" : ""}`} data-mid={c.today && cur >= 0 ? "" : undefined} data-tip={c.future ? undefined : c.tip}>
                {c.cap && tot(c) > 0 ? <b>{c.cap}</b> : null}
                <span className="hm-stack" style={{ height: `${(tot(c) / max) * 100}%` }}>
                  {c.parts.map((p, i) => (p.v > 0 ? <i key={i} className={p.cls} style={{ flexGrow: p.v }} /> : null))}
                </span>
              </span>
            ))}
          </div>
          <div className="hm-x" aria-hidden="true">
            {slots.map((c, i) => (
              <span key={c.key} className={`${c.now ? "now" : ""}${c.future ? " future" : ""}${many && (i - mid) % 5 && !c.now ? " skip" : ""}`}>
                {c.label}
                {c.sub ? <small>{c.sub}</small> : null}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const Key = ({ items }) => (
  <ul className="hm-key">
    {items.map(([cls, label, value]) => (
      <li key={label}>
        <i className={cls} aria-hidden="true" />
        {label}
        {value != null ? <b>{value}</b> : null}
      </li>
    ))}
  </ul>
);

const Cover = ({ name, lib }) => (
  <span className="hm-cover">
    <BookCoverImg src={lib.getBookImage(name)} name={name} thumb />
  </span>
);

/* ───────────── Sales ───────────── */

// Days, weeks or months that make up the period. A single day shows the two
// weeks up to it, so there is something to compare it with.
function buildBuckets({ period, orders, counted, lib }) {
  const { kind, window: win } = period;
  const now = new Date();
  const monthly = kind === "year" || kind === "all";
  const keyOf = (d) => (monthly ? `${d.getFullYear()}-${d.getMonth()}` : lib.dayKey(d));
  let list = counted;
  let start;
  let end;
  if (kind === "day" && win.start) {
    end = new Date(win.end);
    start = new Date(win.start);
    start.setDate(start.getDate() - 13);
    list = orders.filter((o) => String(o["Order ID"] || "").trim() && lib.isCountedStatus(o["Order Status"]));
  } else if (kind === "all" || !win.start) {
    const first = counted.reduce((m, o) => {
      const d = lib.getOrderDate(o);
      return d && (!m || d < m) ? d : m;
    }, null);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    start = new Date(now.getFullYear(), now.getMonth() - 23, 1);
    if (first && first > start) start = new Date(first.getFullYear(), first.getMonth(), 1);
  } else {
    start = new Date(win.start);
    end = new Date(win.end);
  }
  const out = [];
  const at = {};
  for (const d = new Date(start); d < end && out.length < 400; monthly ? d.setMonth(d.getMonth() + 1) : d.setDate(d.getDate() + 1)) {
    const wd = d.toLocaleDateString("en-IN", { weekday: "short" });
    const k = keyOf(d);
    const months = kind === "all" && start.getFullYear() !== now.getFullYear();
    at[k] = {
      key: k,
      d: new Date(d),
      label: monthly ? lib.MONTH_LABELS[d.getMonth()] : String(d.getDate()),
      sub: monthly ? (months ? `’${String(d.getFullYear()).slice(2)}` : "") : wd,
      full: monthly
        ? d.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
      now: kind === "day" ? k === keyOf(win.start) : k === keyOf(now),
      today: k === keyOf(now),
      future: d > now,
      n: 0,
      revenue: 0,
      cost: 0,
    };
    out.push(at[k]);
  }
  list.forEach((o) => {
    const d = lib.getOrderDate(o);
    const b = d && at[keyOf(d)];
    if (!b) return;
    b.n += 1;
    b.revenue += Number(o.revenue) || 0;
    b.cost += o.totalCost || 0;
  });
  return { buckets: out, monthly };
}

export function SalesTab({ orders, counted, period, overview, prevOverview, delta, range, lib }) {
  const [metric, setMetric] = useState("n");
  const { buckets, monthly } = useMemo(() => buildBuckets({ period, orders, counted, lib }), [period, orders, counted, lib]);
  const when = useMemo(() => {
    const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((l) => ({ l, n: 0 }));
    const tod = [
      { l: "Morning", s: "6 am – 12 pm", n: 0 },
      { l: "Afternoon", s: "12 – 6 pm", n: 0 },
      { l: "Evening", s: "6 pm – 12 am", n: 0 },
      { l: "Late night", s: "12 – 6 am", n: 0 },
    ];
    counted.forEach((o) => {
      const d = lib.getOrderDate(o);
      if (!d) return;
      wd[(d.getDay() + 6) % 7].n += 1;
      tod[(Math.floor(d.getHours() / 6) + 3) % 4].n += 1;
    });
    return { wd, tod };
  }, [counted, lib]);

  const unit = monthly ? "month" : "day";
  const done = buckets.filter((b) => !b.future);
  const isRev = metric === "revenue";
  const show = (v) => (isRev ? inr(v) : plural(v, "order"));
  // Today is still filling up, and the months before the store's first order
  // say nothing, so both stay out of the average.
  const first = monthly ? done.findIndex((b) => b.n) : 0;
  const full = done.filter((b, i) => !b.today && i >= first);
  const avg = full.length ? sum(full, (b) => b[metric]) / full.length : 0;
  const best = done.reduce((a, b) => (b[metric] > (a?.[metric] || 0) ? b : a), null);
  const loss = done.filter((b) => b.revenue < b.cost);
  const busyDay = when.wd.reduce((a, b) => (b.n > a.n ? b : a));
  const busyTime = when.tod.reduce((a, b) => (b.n > a.n ? b : a));

  return (
    <>
      <TabHero
        kicker="Sales and profit"
        range={range}
        items={[
          { label: "Revenue", value: inr(overview.revenue), sub: `${plural(overview.n, "order")} · ${inr(overview.aov)} each`, delta: delta(overview.revenue, prevOverview?.revenue) },
          { label: "Profit", value: inr(overview.profit), sub: `${overview.margin}% of revenue kept`, delta: delta(overview.profit, prevOverview?.profit) },
          { label: "Avg order", value: inr(overview.aov), sub: `${overview.unitsPerOrder} books per order`, delta: delta(overview.aov, prevOverview?.aov) },
          { label: "Cost", value: inr(overview.cost), sub: `incl. ${inr(overview.delivery)} postage`, delta: delta(overview.cost, prevOverview?.cost, true) },
        ]}
      />
      <Card
        title={period.kind === "day" ? "Last 14 days" : `${isRev ? "Revenue" : "Orders"} by ${unit}`}
        note={
          best
            ? `Best ${unit}: ${best.full}, ${show(best[metric])}${avg ? ` · usual ${unit} ${isRev ? inr(avg) : `${avg.toFixed(1)} orders`}` : ""}`
            : `No orders in this period`
        }
        right={<Seg label="Show" value={metric} onChange={setMetric} options={[["n", "Orders"], ["revenue", "Revenue"]]} />}
      >
        <Columns
          monthly={monthly}
          label={`${isRev ? "Revenue" : "Orders"} by ${unit}`}
          avg={full.length > 1 ? avg : 0}
          avgLabel={`Usual ${isRev ? shortInr(avg) : avg.toFixed(1)}`}
          cols={buckets.map((b) => ({
            ...b,
            cap: isRev ? shortInr(b.revenue) : b.n,
            tip: `${b.full}: ${plural(b.n, "order")} · ${inr(b.revenue)}`,
            parts: [{ v: b[metric], cls: "c-main" }],
          }))}
        />
      </Card>
      <Card
        title={`Cost and profit by ${unit}`}
        note={
          loss.length
            ? `Costs were higher than revenue on ${plural(loss.length, unit)}: ${loss.slice(0, 3).map((b) => b.full).join(", ")}${loss.length > 3 ? "…" : ""}`
            : `Each bar is that ${unit}'s revenue, split into what it cost and what you kept`
        }
      >
        <Key
          items={[
            ["c-cost", "Cost", inr(sum(done, (b) => b.cost))],
            ["c-profit", "Profit", inr(sum(done, (b) => Math.max(0, b.revenue - b.cost)))],
            ...(loss.length ? [["c-loss", "Loss", inr(sum(loss, (b) => b.cost - b.revenue))]] : []),
          ]}
        />
        <Columns
          monthly={monthly}
          label={`Cost and profit by ${unit}`}
          cols={buckets.map((b) => {
            const p = b.revenue - b.cost;
            return {
              ...b,
              tip: `${b.full}: cost ${inr(b.cost)} · ${p >= 0 ? "profit" : "loss"} ${inr(Math.abs(p))}`,
              parts:
                p >= 0
                  ? [{ v: p, cls: "c-profit" }, { v: b.cost, cls: "c-cost" }]
                  : [{ v: -p, cls: "c-loss" }, { v: b.revenue, cls: "c-cost" }],
            };
          })}
        />
      </Card>
      {period.kind !== "day" && counted.length > 0 && (
        <div className="hm-two">
          <Card title="Busiest day of the week" note={`${DAYS[busyDay.l]}, ${share(busyDay.n, counted.length)}% of orders`}>
            <Bars rows={when.wd.map((d) => ({ label: d.l, value: d.n, display: num(d.n), extra: `${share(d.n, counted.length)}%` }))} />
          </Card>
          <Card title="Busiest time of day" note={`${busyTime.l}, ${share(busyTime.n, counted.length)}% of orders`}>
            <Bars rows={when.tod.map((d) => ({ label: d.l, sub: d.s, value: d.n, display: num(d.n), extra: `${share(d.n, counted.length)}%` }))} />
          </Card>
        </div>
      )}
    </>
  );
}

/* ───────────── Fulfilment ───────────── */

const SLABS = [
  ["Up to 500 g", 500, 45],
  ["500 g – 1 kg", 1000, 70],
  ["1 – 1.5 kg", 1500, 120],
  ["1.5 – 2 kg", 2000, 180],
  ["Over 2 kg", Infinity, 220],
];

export function FulfilmentTab({ orders, all, counted, overview, prevOverview, delta, range, lib, onOpenStatus, onSearch }) {
  const d = useMemo(() => {
    const st = (o) => String(o["Order Status"] || "").trim();
    const { isLostStatus, isPreCancelStatus, statusOrder } = lib;

    // One row per status, however it was typed in the sheet.
    const by = new Map();
    all.forEach((o) => {
      const raw = st(o) || "No status";
      const k = raw.toLowerCase();
      const r = by.get(k) || { k, label: raw, raws: new Set(), n: 0, value: 0, cod: 0 };
      r.raws.add(raw);
      r.n += 1;
      r.value += o.revenue || 0;
      if (isCod(o)) r.cod += 1;
      by.set(k, r);
    });
    const rank = (k) => {
      const i = statusOrder.indexOf(k);
      return i < 0 ? 99 : i;
    };
    const statuses = [...by.values()].map((r) => ({ ...r, cls: stage(r.label) })).sort((a, b) => rank(a.k) - rank(b.k));

    // Journey. Shipped counts parcels that later came back too.
    const placed = all.filter((o) => !/unconfirm|pending/i.test(st(o)) && !isPreCancelStatus(st(o)));
    const delivered = placed.filter((o) => isDone(st(o)));
    const shipped = placed.filter((o) => isDone(st(o)) || tracked(o) || /shipped|in\s*transit|out for delivery/i.test(st(o)));
    const lost = placed.filter((o) => isLostStatus(st(o)));

    const pay = [["Cash on delivery", placed.filter(isCod)], ["Paid online", placed.filter((o) => !isCod(o))]].map(([label, l]) => {
      const ok = l.filter((o) => isDone(st(o))).length;
      const bad = l.filter((o) => isLostStatus(st(o))).length;
      return { label, n: l.length, success: ok + bad ? share(ok, ok + bad) : null, cancel: share(bad, l.length), aov: l.length ? sum(l, (o) => o.revenue) / l.length : 0 };
    });

    // Postage already spent on parcels that were cancelled or came back.
    const postage = sum(counted, (o) => o.deliveryCost);
    const avgPost = counted.length ? postage / counted.length : 0;
    const wasted = (l) => l.filter((o) => isLostStatus(st(o)) && tracked(o));
    const costOf = (o) => o.deliveryCost || avgPost;
    const back = wasted(all);
    const months = {};
    wasted(orders.filter((o) => String(o["Order ID"] || "").trim())).forEach((o) => {
      const dt = lib.getOrderDate(o);
      if (!dt) return;
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const m = (months[k] = months[k] || { k, label: dt.toLocaleDateString("en-IN", { month: "short", year: "numeric" }), n: 0, postage: 0, value: 0 });
      m.n += 1;
      m.postage += costOf(o);
      m.value += o.revenue || 0;
    });

    const slabs = SLABS.map(([label, max, rate]) => ({ label, max, rate, n: 0, cost: 0 }));
    let grams = 0;
    counted.forEach((o) => {
      const s = slabs.find((x) => (o.weight || 0) <= x.max);
      s.n += 1;
      s.cost += o.deliveryCost || 0;
      grams += o.weight || 0;
    });

    const pins = {};
    const states = {};
    counted.forEach((o) => {
      const pin = String(o["Pincode"] || "").trim();
      const { city, state } = lib.placeOf(o);
      if (pin) (pins[pin] = pins[pin] || { pin, city, n: 0 }).n += 1;
      if (state) states[state] = (states[state] || 0) + 1;
    });
    const top = (o) => Object.values(o).sort((a, b) => b.n - a.n).slice(0, 6);
    return {
      statuses,
      placed: placed.length,
      shipped: shipped.length,
      delivered: delivered.length,
      lost: lost.length,
      pay,
      postage,
      avgPost,
      grams,
      back,
      backCost: sum(back, costOf),
      backValue: sum(back, (o) => o.revenue),
      months: Object.values(months).sort((a, b) => (a.k < b.k ? 1 : -1)).slice(0, 6),
      slabs: slabs.filter((s) => s.n),
      pins: top(pins),
      states: Object.entries(states).map(([s, n]) => ({ s, n })).sort((a, b) => b.n - a.n).slice(0, 6),
    };
  }, [all, counted, orders, lib]);

  const [cod, upi] = d.pay;
  const gap = cod.success != null && upi.success != null ? upi.success - cod.success : 0;
  const finished = overview.delivered + overview.cancelled;
  return (
    <>
      <TabHero
        kicker="Fulfilment and delivery"
        range={range}
        items={[
          { label: "Delivered", value: finished ? `${overview.successRate}%` : "–", sub: finished ? `${num(overview.delivered)} of ${num(finished)} finished orders` : "nothing finished yet", delta: finished ? delta(overview.successRate, prevOverview?.successRate, false, true) : null },
          { label: "Open", value: num(overview.openN), unit: overview.openN === 1 ? "order" : "orders", sub: `${share(overview.openN, overview.n)}% of this period still open` },
          { label: "Cancelled", value: `${overview.cancelRate}%`, sub: `${num(overview.cancelled)} cancelled or returned`, delta: delta(overview.cancelRate, prevOverview?.cancelRate, true, true) },
          { label: "Prepaid", value: `${overview.prepaidRate}%`, sub: "paid online or ₹99 upfront", delta: delta(overview.prepaidRate, prevOverview?.prepaidRate, false, true) },
        ]}
      />
      <Card title="Where every order is" note={`${plural(all.length, "order")} came in. Tap a status to see them.`}>
        {d.statuses.length ? (
          <>
            <div className="hm-mix" role="img" aria-label={d.statuses.map((s) => `${s.label} ${s.n}`).join(", ")}>
              {d.statuses.map((s) => (
                <i key={s.k} className={s.cls} style={{ flexGrow: s.n }} data-tip={`${s.label}: ${plural(s.n, "order")}`} />
              ))}
            </div>
            <ul className="hm-status">
              {d.statuses.map((s) => (
                <li key={s.k}>
                  <button type="button" onClick={() => onOpenStatus([...s.raws])}>
                    <i className={s.cls} aria-hidden="true" />
                    <span>
                      <b>{s.label}</b>
                      <small>
                        {s.cod} COD · {s.n - s.cod} online
                      </small>
                    </span>
                    <span className="hm-r">
                      <b>{num(s.n)}</b>
                      <small>{inr(s.value)}</small>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <Empty>No orders in this period.</Empty>
        )}
      </Card>
      {d.placed > 0 && (
        <div className="hm-two">
          <Card title="Confirmed to delivered" note={`${num(d.lost)} of ${num(d.placed)} were cancelled or came back`}>
            <Bars
              rows={[
                ["Confirmed", d.placed],
                ["Shipped", d.shipped],
                ["Delivered", d.delivered],
              ].map(([label, n]) => ({ label, value: n, display: num(n), extra: `${share(n, d.placed)}%` }))}
            />
          </Card>
          <Card
            title="Cash on delivery or paid online"
            note={gap > 0 ? `Paid orders reach the reader ${gap} points more often` : gap < 0 ? `Cash orders reach the reader ${-gap} points more often` : "How each kind of order does"}
          >
            <table className="hm-table">
              <thead>
                <tr>
                  <th />
                  <th>Orders</th>
                  <th>Delivered</th>
                  <th>Cancelled</th>
                  <th>Avg order</th>
                </tr>
              </thead>
              <tbody>
                {d.pay.map((p) => (
                  <tr key={p.label}>
                    <th scope="row">{p.label}</th>
                    <td>{num(p.n)}</td>
                    <td>{p.success == null ? "–" : `${p.success}%`}</td>
                    <td>{p.n ? `${p.cancel}%` : "–"}</td>
                    <td>{p.n ? inr(p.aov) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hm-foot">Delivered is out of finished orders, so parcels still on the way don’t pull it down.</p>
          </Card>
          <Card title="Postage" note={`${(d.grams / 1000).toFixed(1)} kg sent · about ${inr(d.avgPost)} an order`} right={<b className="hm-big">{inr(d.postage)}</b>}>
            {d.slabs.length ? (
              <Bars rows={d.slabs.map((s) => ({ label: s.label, sub: `₹${s.rate} each`, value: s.n, display: num(s.n), extra: inr(s.cost) }))} />
            ) : (
              <Empty>No parcels in this period.</Empty>
            )}
          </Card>
          <Card
            title="Postage lost on cancelled parcels"
            note={d.back.length ? `${plural(d.back.length, "parcel")} cancelled after posting, worth ${inr(d.backValue)}` : "No parcels cancelled after posting in this period"}
            right={<b className={`hm-big${d.backCost ? " bad" : ""}`}>{inr(d.backCost)}</b>}
          >
            {d.months.length ? (
              <table className="hm-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Parcels</th>
                    <th>Postage</th>
                    <th>Order value</th>
                  </tr>
                </thead>
                <tbody>
                  {d.months.map((m) => (
                    <tr key={m.k}>
                      <th scope="row">{m.label}</th>
                      <td>{num(m.n)}</td>
                      <td>{inr(m.postage)}</td>
                      <td>{inr(m.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <Empty>None so far.</Empty>
            )}
          </Card>
          <Card title="Top pincodes" note="Tap one to see its orders">
            {d.pins.length ? (
              <Bars rows={d.pins.map((p) => ({ label: p.pin, sub: p.city, value: p.n, display: num(p.n), extra: `${share(p.n, counted.length)}%`, onClick: () => onSearch(p.pin), hint: `Orders to ${p.pin}` }))} />
            ) : (
              <Empty>No pincodes yet.</Empty>
            )}
          </Card>
          <Card title="Top states" note="Tap one to see its orders">
            {d.states.length ? (
              <Bars rows={d.states.map((s) => ({ label: s.s, value: s.n, display: num(s.n), extra: `${share(s.n, counted.length)}%`, onClick: () => onSearch(s.s), hint: `Orders to ${s.s}` }))} />
            ) : (
              <Empty>No states on these orders.</Empty>
            )}
          </Card>
        </div>
      )}
    </>
  );
}

/* ───────────── Products ───────────── */

// Next 7 days per book, from the last 7 and 30 days of sales. ₹1 books are left
// out: they follow offers, not demand.
function forecastBooks(orders, lib) {
  const now = Date.now();
  const map = new Map();
  orders.forEach((o) => {
    if (!String(o["Order ID"] || "").trim() || !lib.isCountedStatus(o["Order Status"])) return;
    const d = lib.getOrderDate(o);
    if (!d) return;
    const age = (now - d.getTime()) / DAY;
    if (age > 30) return;
    (o.parsedBooks || []).forEach((b) => {
      const name = String(b.name || "").replace(/\s+/g, " ").trim();
      if (!name || Number(b.price) <= 1) return;
      const q = Number(b.quantity) || 1;
      const r = map.get(name.toLowerCase()) || { name, d7: 0, p7: 0, d30: 0, last: 0, rev: 0, days: Array(14).fill(0) };
      if (age >= 0 && age < 14) r.days[13 - Math.floor(age)] += q; // 13 = today
      if (age <= 7) r.d7 += q;
      else if (age <= 14) r.p7 += q;
      r.d30 += q;
      r.rev += Number(b.total) || (Number(b.price) || 0) * q;
      r.last = Math.max(r.last, d.getTime());
      map.set(name.toLowerCase(), r);
    });
  });
  return [...map.values()]
    .map((r) => {
      const next7 = 0.65 * r.d7 + (0.35 * 7 * r.d30) / 30;
      const trend = r.p7 ? (r.d7 - r.p7) / r.p7 : r.d7 ? 1 : 0;
      const idle = Math.floor((now - r.last) / DAY);
      const pct = Math.round(Math.abs(trend) * 100);
      const tone = !r.p7 && r.d7 ? "new" : trend > 0.25 ? "up" : trend < -0.25 || idle >= 4 ? "down" : "flat";
      const why =
        tone === "new" ? "New this week"
        : trend > 0.25 ? `Up ${pct}% on last week`
        : trend < -0.25 ? `Down ${pct}% on last week`
        : idle >= 4 ? `Quiet for ${idle} days`
        : "Steady";
      return { ...r, next7, tone, why, rev7: r.d30 ? (r.rev / r.d30) * next7 : 0 };
    })
    .filter((r) => r.next7 >= 0.5)
    .sort((a, b) => b.next7 - a.next7)
    .slice(0, 12);
}

export function ProductsTab({ orders, counted, insights, overview, prevOverview, delta, range, lib, toast }) {
  const [sort, setSort] = useState("qty");
  const [showAll, setShowAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const { books, basket, avgBasket, pairs } = useMemo(() => {
    const map = {};
    const pairMap = {};
    const bk = [1, 2, 3, 4].map((k) => ({ label: k === 4 ? "4 or more" : plural(k, "book"), n: 0, rev: 0 }));
    let units = 0;
    let withBooks = 0;
    counted.forEach((o) => {
      let inOrder = 0;
      const names = new Set();
      (o.parsedBooks || []).forEach((line) => {
        const name = String(line.name || "").trim();
        if (!name) return;
        const qty = Number(line.quantity) || 1;
        const cat = lib.BOOK_BY_NAME[name.toLowerCase()];
        const r = (map[name] = map[name] || { name, qty: 0, revenue: 0, unit: cat ? Number(lib.getBookCost(cat.id)) || 0 : 0, known: !!cat });
        r.qty += qty;
        r.revenue += Number(line.total) || (Number(line.price) || 0) * qty;
        inOrder += qty;
        names.add(name);
      });
      if (!inOrder) return;
      units += inOrder;
      withBooks += 1;
      const b = bk[Math.min(4, inOrder) - 1];
      b.n += 1;
      b.rev += o.revenue || 0;
      const l = [...names].sort();
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const k = `${l[i]}\n${l[j]}`;
        pairMap[k] = (pairMap[k] || 0) + 1;
      }
    });
    return {
      books: Object.values(map).map((r) => ({ ...r, cost: r.unit * r.qty, profit: r.revenue - r.unit * r.qty })),
      basket: bk,
      avgBasket: withBooks ? units / withBooks : 0,
      pairs: Object.entries(pairMap).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => ({ k, two: k.split("\n"), n })),
    };
  }, [counted, lib]);
  const next = useMemo(() => forecastBooks(orders, lib), [orders, lib]);

  const rows = [...books].sort((a, b) => b[sort] - a[sort] || b.qty - a.qty);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r[sort])));
  const nextN = sum(next, (b) => b.next7);
  const peak = Math.max(1, ...next.flatMap((b) => b.days));
  const basketN = sum(basket, (b) => b.n);
  const single = share(basket[0].n, basketN);
  const top = insights.topBooks[0];
  const cat = insights.topCats[0];
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(next.map((b) => `${b.name} - ${Math.ceil(b.next7)}`).join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast?.("Couldn’t copy the list");
    }
  };
  return (
    <>
      <TabHero
        kicker="Books"
        range={range}
        items={[
          { label: "Sold", value: num(overview.units), unit: "books", sub: `${overview.unitsPerOrder} per order`, delta: delta(overview.units, prevOverview?.units) },
          top && { label: "Top book", value: top.name, text: true, sub: `${plural(top.units, "copy", "copies")} this period` },
          cat && { label: "Category", value: titleCase(cat.c), text: true, sub: `${inr(cat.rev)} revenue` },
          next.length > 0 && { label: "Next 7 days", value: `~${num(nextN)}`, unit: "copies", sub: `Most: ${next[0].name}` },
        ]}
      />
      <Card
        title="Your books"
        note={`${plural(books.length, "title")} · ${inr(sum(books, (b) => b.revenue))} sold · ${inr(sum(books, (b) => b.profit))} left after the books’ cost`}
        right={<Seg label="Sort by" value={sort} onChange={setSort} options={[["qty", "Copies"], ["revenue", "Revenue"], ["profit", "Profit"]]} />}
      >
        {rows.length ? (
          <>
            <ol className="hm-books">
              {(showAll ? rows : rows.slice(0, 10)).map((r) => (
                <li key={r.name}>
                  <Cover name={r.name} lib={lib} />
                  <span className="hm-book">
                    <b>{r.name}</b>
                    <small>
                      {plural(r.qty, "copy", "copies")} · {inr(r.revenue)}
                      {r.known ? null : <em title="This title has no cost in the catalogue, so its profit is too high"> · no cost set</em>}
                    </small>
                    <span className="hm-bar-t" aria-hidden="true">
                      <i style={{ width: `${(Math.abs(r[sort]) / max) * 100}%` }} />
                    </span>
                  </span>
                  <span className="hm-r">
                    <b className={r.profit < 0 ? "bad" : ""}>{inr(r.profit)}</b>
                    <small>{r.revenue ? `${share(r.profit, r.revenue)}% kept` : "profit"}</small>
                  </span>
                </li>
              ))}
            </ol>
            {rows.length > 10 && (
              <button type="button" className="hm-btn" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show top 10" : `Show ${rows.length - 10} more`}
              </button>
            )}
          </>
        ) : (
          <Empty>No books sold in this period.</Empty>
        )}
      </Card>
      <Card
        title="What to stock for the next 7 days"
        note={next.length ? `About ${num(nextN)} copies, ${inr(sum(next, (b) => b.rev7))}. A guess from the last 30 days, without ₹1 books.` : "A guess from the last 30 days"}
        right={
          next.length ? (
            <button type="button" className="hm-btn sm" onClick={copyList}>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy list"}
            </button>
          ) : null
        }
      >
        {next.length ? (
          <ol className="hm-next">
            {next.map((b) => (
              <li key={b.name}>
                <Cover name={b.name} lib={lib} />
                <span className="hm-book">
                  <b>{b.name}</b>
                  <small className={b.tone}>
                    {b.why} · {b.d7} sold this week
                  </small>
                  <span className="hm-spark" role="img" aria-label={`Copies a day, last 14 days: ${b.days.join(", ")}`}>
                    {b.days.map((n, k) => (
                      <i key={k} className={k >= 7 ? "wk" : ""} style={{ height: n ? `${Math.max(18, (n / peak) * 100)}%` : undefined }} />
                    ))}
                  </span>
                </span>
                <span className="hm-r">
                  <b>{Math.ceil(b.next7)}</b>
                  <small>copies</small>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>Not enough recent sales to guess yet.</Empty>
        )}
      </Card>
      <div className="hm-two">
        <Card title="Bought together" note="Pairs to sell as a set">
          {pairs.length ? (
            <ul className="hm-pairs">
              {pairs.map((p) => (
                <li key={p.k}>
                  <span className="hm-duo">
                    <Cover name={p.two[0]} lib={lib} />
                    <Plus size={13} aria-hidden="true" />
                    <Cover name={p.two[1]} lib={lib} />
                  </span>
                  <span className="hm-book">
                    <b>{p.two[0]}</b>
                    <b>{p.two[1]}</b>
                  </span>
                  <span className="hm-r">
                    <b>{num(p.n)}</b>
                    <small>orders</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Not enough orders with two or more books yet.</Empty>
          )}
        </Card>
        <div className="hm-stackcol">
          <Card title="Books per order" note={basketN ? `${avgBasket.toFixed(1)} on average · ${single}% buy just one` : "No orders in this period"}>
            {basketN > 0 && <Bars rows={basket.map((b) => ({ label: b.label, value: b.n, display: num(b.n), extra: b.n ? `${inr(b.rev / b.n)} avg` : "–" }))} />}
          </Card>
          <Card title="Revenue by category">
            {insights.topCats.length ? (
              <Bars rows={insights.topCats.map((c) => ({ label: titleCase(c.c), value: c.rev, display: inr(c.rev), extra: `${share(c.rev, sum(books, (b) => b.revenue))}%` }))} />
            ) : (
              <Empty>No books sold in this period.</Empty>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

/* ───────────── Customers ───────────── */

export function CustomersTab({ orders, counted, leads, leadsLoading, period, range, lib, onOpenCustomer }) {
  const [today] = useState(() => Date.now());
  const c = useMemo(() => {
    // Everyone who has ever bought. Cancelled and refunded orders don't count.
    const map = new Map();
    orders.forEach((o) => {
      if (!String(o["Order ID"] || "").trim() || !lib.isCountedStatus(o["Order Status"])) return;
      const ph = phone10(o);
      if (ph.length !== 10) return;
      const t = lib.getOrderDate(o)?.getTime() || 0;
      const r = map.get(ph) || { ph, name: "", n: 0, spend: 0, first: Infinity, last: 0 };
      r.n += 1;
      r.spend += o.revenue || 0;
      if (t) r.first = Math.min(r.first, t);
      if (t >= r.last) {
        r.last = t;
        r.name = String(o["Customer Name"] || o["Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || r.name;
      }
      map.set(ph, r);
    });
    const everyone = [...map.values()];
    const repeat = everyone.filter((r) => r.n > 1);

    // This period: people whose first order came earlier are "returning".
    const start = period.kind === "all" || !period.window.start ? -Infinity : period.window.start.getTime();
    const here = new Map();
    counted.forEach((o) => {
      const ph = phone10(o);
      if (ph.length !== 10) return;
      const r = here.get(ph) || { n: 0, rev: 0, back: false };
      r.n += 1;
      r.rev += o.revenue || 0;
      r.back = r.n > 1 || (map.get(ph)?.first ?? Infinity) < start;
      here.set(ph, r);
    });
    const people = [...here.values()];
    const back = people.filter((p) => p.back);
    const cut = today - 60 * DAY;
    return {
      total: everyone.length,
      repeatN: repeat.length,
      repeatRev: share(sum(repeat, (r) => r.spend), sum(everyone, (r) => r.spend)),
      top: [...everyone].sort((a, b) => b.spend - a.spend).slice(0, 8),
      quiet: repeat.filter((r) => r.last && r.last < cut).sort((a, b) => b.spend - a.spend),
      people: people.length,
      back: back.length,
      backRev: sum(back, (p) => p.rev),
      rev: sum(people, (p) => p.rev),
    };
  }, [orders, counted, period, lib, today]);

  const lead = useMemo(() => {
    const bought = new Set(orders.filter((o) => o["Order ID"]).map(phone10).filter((p) => p.length === 10));
    const seen = new Map();
    leads.forEach((l) => {
      if (!l.hasPhone || l.phone10.length !== 10 || (l.type && l.type !== "submit") || seen.has(l.phone10)) return;
      seen.set(l.phone10, l.source || "Direct");
    });
    const src = {};
    let ordered = 0;
    seen.forEach((s, ph) => {
      const r = (src[s] = src[s] || { s, n: 0, ok: 0 });
      r.n += 1;
      if (bought.has(ph)) {
        r.ok += 1;
        ordered += 1;
      }
    });
    return { n: seen.size, ordered, rows: Object.values(src).sort((a, b) => b.n - a.n) };
  }, [orders, leads]);

  const fresh = c.people - c.back;
  const Person = ({ r, note }) => (
    <li>
      <button type="button" onClick={() => onOpenCustomer(r.ph)}>
        <span className="hm-face" aria-hidden="true">{(r.name || "?").slice(0, 1).toUpperCase()}</span>
        <span className="hm-book">
          <b>{r.name || "Customer"}</b>
          <small>
            {plural(r.n, "order")} · {note}
          </small>
        </span>
        <span className="hm-r">
          <b>{inr(r.spend)}</b>
        </span>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </li>
  );
  const lastDay = (r) => (r.last ? new Date(r.last).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(new Date(r.last).getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }) : "–");
  return (
    <>
      <TabHero
        kicker="Customers"
        range={range}
        items={[
          { label: "Customers", value: num(c.people), unit: c.people === 1 ? "person" : "people", sub: `${num(fresh)} new to the store` },
          { label: "Came back", value: `${share(c.back, c.people)}%`, sub: `${num(c.back)} had bought before` },
          { label: "Repeat share", value: `${c.repeatRev}%`, sub: `of all revenue, ${num(c.repeatN)} people` },
          { label: "All time", value: num(c.total), unit: "people", sub: "have ordered so far" },
        ]}
      />
      {c.people > 0 && period.kind !== "all" && (
        <Card title="New and returning" note={`Who bought in this period, and what they spent`}>
          <div className="hm-mix" aria-hidden="true">
            {fresh > 0 && <i className="c-main" style={{ flexGrow: fresh }} />}
            {c.back > 0 && <i className="c-cost" style={{ flexGrow: c.back }} />}
          </div>
          <Key
            items={[
              ["c-main", "New", `${plural(fresh, "person", "people")} · ${inr(c.rev - c.backRev)}`],
              ["c-cost", "Returning", `${plural(c.back, "person", "people")} · ${inr(c.backRev)}`],
            ]}
          />
        </Card>
      )}
      <div className="hm-two">
        <Card title="Best customers" note="By what they have spent, all time">
          {c.top.length ? <ul className="hm-people">{c.top.map((r) => <Person key={r.ph} r={r} note={`last on ${lastDay(r)}`} />)}</ul> : <Empty>No customers yet.</Empty>}
        </Card>
        <Card
          title="Worth a message"
          note={c.quiet.length ? `${plural(c.quiet.length, "repeat buyer")} with no order for 60 days or more` : "Repeat buyers with no order for 60 days"}
        >
          {c.quiet.length ? (
            <ul className="hm-people">{c.quiet.slice(0, 8).map((r) => <Person key={r.ph} r={r} note={`quiet for ${Math.floor((today - r.last) / DAY)} days`} />)}</ul>
          ) : (
            <Empty>Nobody. Every repeat buyer has ordered in the last 60 days.</Empty>
          )}
        </Card>
        <Card title="First-visit numbers" note={lead.n ? `${num(lead.ordered)} of ${num(lead.n)} people who left a number have ordered (${share(lead.ordered, lead.n)}%)` : "People who left a number on their first visit"}>
          {leadsLoading ? (
            <Empty>Loading…</Empty>
          ) : lead.n ? (
            <Bars rows={lead.rows.slice(0, 8).map((s) => ({ label: s.s, value: s.n, display: `${num(s.ok)} of ${num(s.n)}`, extra: `${share(s.ok, s.n)}%` }))} />
          ) : (
            <Empty>No numbers found. Check that the leads sheet is published.</Empty>
          )}
        </Card>
        <Card title="Age groups" note="From birthdays added at checkout">
          <AgeGroupsCard orders={counted} />
        </Card>
      </div>
    </>
  );
}

/* ───────────── Overview: what needs doing now ───────────── */

export function TodoNow({ steps, onOpen }) {
  const open = steps.filter((s) => s.n > 0);
  return (
    <section className="hm-todo" aria-label="To do now">
      <h2>
        To do now
        {open.length ? null : (
          <span>
            <Check size={16} aria-hidden="true" /> All caught up
          </span>
        )}
      </h2>
      {open.length > 0 && (
        <ul>
          {open.map((s) => (
            <li key={s.k}>
              <button type="button" onClick={() => onOpen(s.k)}>
                <b>{num(s.n)}</b>
                <span>{s.label}</span>
                <small>{s.hint}</small>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
