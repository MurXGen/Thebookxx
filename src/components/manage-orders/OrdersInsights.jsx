"use client";

// Orders → Insights: compact progress-bar analytics for the orders in view.
//   Counts · Payment (Online / ₹99 advance / COD) · Timeline (order status
//   journey + age) · States · Maharashtra (by city).
// Tapping a state or a Maharashtra city filters the list (Place filter).

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Package, IndianRupee, BookOpen, Receipt, Wallet, Route, Clock, MapPin, Building2, X } from "lucide-react";
import "./OrdersInsights.css";

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
const DAY = 86400000;

// Order journey, earliest step first. Anything else goes after, by count.
const JOURNEY = [
  "Unconfirmed",
  "Pending",
  "Processing",
  "Packed",
  "Shipped",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Pre-cancellation",
  "Cancelled",
  "Refund in process",
  "Refund done",
];
const toneOf = (s) => {
  const v = s.toLowerCase();
  if (/deliver(ed)?$/.test(v) && !/out/.test(v)) return "good";
  if (/cancel|refund|return/.test(v)) return "bad";
  if (/transit|shipped|out for/.test(v)) return "blue";
  if (/unconfirmed|pending/.test(v)) return "warn";
  return "accent";
};

function Bar({ label, n, total, sub, tone = "accent", onClick, on, i = 0 }) {
  const w = total ? Math.max((n / total) * 100, n ? 2 : 0) : 0;
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      className={`oi-row${onClick ? " tap" : ""}${on ? " on" : ""}`}
      onClick={onClick}
      aria-pressed={onClick ? !!on : undefined}
    >
      <span className="oi-row-top">
        <span className="oi-row-l">{label}</span>
        <span className="oi-row-r">
          <b>{n.toLocaleString("en-IN")}</b>
          <em>{pct(n, total)}%</em>
          {sub && <small>{sub}</small>}
        </span>
      </span>
      <span className="oi-track" aria-hidden="true">
        <motion.i
          className={tone}
          initial={{ width: 0 }}
          animate={{ width: `${w}%` }}
          transition={{ duration: 0.5, delay: Math.min(i, 10) * 0.03, ease: [0.22, 1, 0.36, 1] }}
        />
      </span>
    </Tag>
  );
}

function Card({ icon: Ic, title, note, children, wide, k, on }) {
  return (
    <section className={`oi-card${wide ? " wide" : ""}${on ? " on" : ""}`} data-k={k}>
      <header className="oi-head">
        <span className="oi-ic">
          <Ic size={15} />
        </span>
        <b>{title}</b>
        {note && <span className="oi-note">{note}</span>}
      </header>
      {children}
    </section>
  );
}

export default function OrdersInsights({ orders, placeOrders, getDate, placeOf, placeFilter, setPlaceFilter }) {
  const [allStates, setAllStates] = useState(false);
  const [allCities, setAllCities] = useState(false);
  // Phones show one section at a time under a tab row.
  const [sec, setSec] = useState("pay");

  const d = useMemo(() => {
    const list = orders.filter((o) => o["Order ID"]);
    let revenue = 0, books = 0, online = 0, adv = 0, cod = 0;
    let onlineV = 0, advV = 0, codV = 0;
    const status = new Map();
    const age = [0, 0, 0, 0, 0]; // today, 1–3, 4–7, 8–14, 15+
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    list.forEach((o) => {
      const v = Number(o.revenue) || Number(o["Total Amount"]) || 0;
      revenue += v;
      books += (o.parsedBooks || []).reduce((a, b) => a + (Number(b.quantity) || 1), 0);
      if (/cod|cash/i.test(o["Payment Type"] || "")) {
        if (/^\s*yes/i.test(String(o["Advance Paid"] || ""))) {
          adv++;
          advV += v;
        } else {
          cod++;
          codV += v;
        }
      } else {
        online++;
        onlineV += v;
      }
      const s = String(o["Order Status"] || "Processing").trim() || "Processing";
      status.set(s, (status.get(s) || 0) + 1);
      const dt = getDate?.(o);
      if (dt) {
        const x = new Date(dt);
        x.setHours(0, 0, 0, 0);
        const a = Math.round((t0 - x) / DAY);
        age[a <= 0 ? 0 : a <= 3 ? 1 : a <= 7 ? 2 : a <= 14 ? 3 : 4]++;
      }
    });
    const rank = (s) => {
      const i = JOURNEY.findIndex((j) => j.toLowerCase() === s.toLowerCase());
      return i < 0 ? 99 : i;
    };
    const statuses = [...status.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]);
    return { n: list.length, revenue, books, online, adv, cod, onlineV, advV, codV, statuses, age };
  }, [orders, getDate]);

  // States and cities count the list before the Place filter, so tapping one
  // doesn't make the others disappear.
  const geo = useMemo(() => {
    const st = new Map();
    const mh = new Map();
    let mhN = 0, mhV = 0, n = 0;
    (placeOrders || orders).forEach((o) => {
      if (!o["Order ID"]) return;
      n++;
      const { state, city } = placeOf(o);
      const s = state || "Unknown";
      st.set(s, (st.get(s) || 0) + 1);
      if (/^maharashtra$/i.test(s)) {
        mhN++;
        mhV += Number(o.revenue) || Number(o["Total Amount"]) || 0;
        const c = city || "Unknown";
        mh.set(c, (mh.get(c) || 0) + 1);
      }
    });
    const sort = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
    return { n, states: sort(st), mh: sort(mh), mhN, mhV };
  }, [placeOrders, orders, placeOf]);

  const ageLabels = ["Today", "1–3 days", "4–7 days", "8–14 days", "15+ days"];
  const ageTone = ["good", "accent", "warn", "bad", "bad"];
  const states = allStates ? geo.states : geo.states.slice(0, 8);
  const cities = allCities ? geo.mh : geo.mh.slice(0, 8);
  const pf = placeFilter || { state: "", city: "" };

  return (
    <div className="oi">
      {/* Counts */}
      <div className="oi-kpis">
        {[
          [Package, "Orders", d.n.toLocaleString("en-IN")],
          [IndianRupee, "Revenue", inr(d.revenue)],
          [BookOpen, "Books", d.books.toLocaleString("en-IN")],
          [Receipt, "Avg order", inr(d.n ? d.revenue / d.n : 0)],
        ].map(([Ic, l, v]) => (
          <div key={l} className="oi-kpi">
            <span>
              <Ic size={13} /> {l}
            </span>
            <b>{v}</b>
          </div>
        ))}
      </div>

      <div className="oi-tabs" role="tablist" aria-label="Insight sections">
        {[
          ["pay", "Payment"],
          ["time", "Timeline"],
          ["age", "Age"],
          ["states", "States"],
          ["mh", "Maharashtra"],
        ].map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={sec === k} className={sec === k ? "on" : ""} onClick={() => setSec(k)}>
            {l}
          </button>
        ))}
      </div>

      <div className="oi-grid">
        <Card k="pay" on={sec === "pay"} icon={Wallet} title="Payment" note={`${d.n} orders`}>
          <div className="oi-stack" aria-hidden="true">
            {[
              ["online", d.online],
              ["adv", d.adv],
              ["cod", d.cod],
            ].map(([k, v]) => (v ? <i key={k} className={k} style={{ flexGrow: v }} /> : null))}
          </div>
          <Bar label="Online paid" n={d.online} total={d.n} sub={inr(d.onlineV)} tone="good" i={0} />
          <Bar label="₹99 advance + COD" n={d.adv} total={d.n} sub={inr(d.advV)} tone="blue" i={1} />
          <Bar label="Full COD" n={d.cod} total={d.n} sub={inr(d.codV)} tone="grey" i={2} />
        </Card>

        <Card k="time" on={sec === "time"} icon={Route} title="Timeline" note="Where orders are">
          {d.statuses.map(([s, n], i) => (
            <Bar key={s} label={s} n={n} total={d.n} tone={toneOf(s)} i={i} />
          ))}
          {!d.statuses.length && <p className="oi-empty">No orders in view.</p>}
        </Card>

        <Card k="age" on={sec === "age"} icon={Clock} title="Age" note="Days since ordered">
          {d.age.map((n, i) => (
            <Bar key={i} label={ageLabels[i]} n={n} total={d.n} tone={ageTone[i]} i={i} />
          ))}
        </Card>

        <Card
          k="states"
          on={sec === "states"}
          icon={MapPin}
          title="States"
          note={`${geo.states.length} states`}
        >
          {pf.state && (
            <button type="button" className="oi-clear" onClick={() => setPlaceFilter({ state: "", city: "" })}>
              {pf.city || pf.state} <X size={12} />
            </button>
          )}
          {states.map(([s, n], i) => (
            <Bar
              key={s}
              label={s}
              n={n}
              total={geo.n}
              tone={/^maharashtra$/i.test(s) ? "accent" : "blue"}
              i={i}
              on={pf.state.toLowerCase() === s.toLowerCase() && !pf.city}
              onClick={s === "Unknown" ? undefined : () => setPlaceFilter(pf.state.toLowerCase() === s.toLowerCase() && !pf.city ? { state: "", city: "" } : { state: s, city: "" })}
            />
          ))}
          {geo.states.length > 8 && (
            <button type="button" className="oi-more" onClick={() => setAllStates((v) => !v)}>
              {allStates ? "Show top 8" : `Show all ${geo.states.length}`}
            </button>
          )}
        </Card>

        <Card k="mh" on={sec === "mh"} icon={Building2} title="Maharashtra" note={geo.mhN ? `${geo.mhN} orders · ${pct(geo.mhN, geo.n)}% · ${inr(geo.mhV)}` : "No orders"} wide>
          {geo.mhN > 0 && (
            <>
              <Bar
                label="All Maharashtra"
                n={geo.mhN}
                total={geo.n}
                tone="accent"
                on={/^maharashtra$/i.test(pf.state) && !pf.city}
                onClick={() => setPlaceFilter(/^maharashtra$/i.test(pf.state) && !pf.city ? { state: "", city: "" } : { state: "Maharashtra", city: "" })}
              />
              <div className="oi-cities">
                {cities.map(([c, n], i) => (
                  <Bar
                    key={c}
                    label={c}
                    n={n}
                    total={geo.mhN}
                    tone="accent"
                    i={i + 1}
                    on={pf.city.toLowerCase() === c.toLowerCase()}
                    onClick={c === "Unknown" ? undefined : () => setPlaceFilter(pf.city.toLowerCase() === c.toLowerCase() ? { state: "", city: "" } : { state: "Maharashtra", city: c })}
                  />
                ))}
              </div>
              {geo.mh.length > 8 && (
                <button type="button" className="oi-more" onClick={() => setAllCities((v) => !v)}>
                  {allCities ? "Show top 8" : `Show all ${geo.mh.length} cities`}
                </button>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
