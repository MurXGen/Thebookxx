"use client";

// Home → Overview: what the extra charges bring in, each on its own, for a
// timeframe of its own. Same orders as the numbers above (cancelled, refunded,
// returned, on hold and unconfirmed ones are left out).
import { useMemo, useState } from "react";
import { safePackOf } from "@/utils/orderPhones";
import { splitDelivery } from "@/lib/orderBill";
import "./Home.css";

const KEY = "mo_fees_range";
const RANGES = [["day", "Today"], ["week", "Week"], ["month", "Month"], ["custom", "Custom"]];
const num = (v) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
const inr = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayOf = (s) => new Date(`${s}T00:00:00`);
const plural = (n, w) => `${n.toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;

// [from, to) for a choice; weeks start on Monday like the rest of Home.
const spanOf = ({ k, from, to }) => {
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = new Date(a);
  if (k === "custom") {
    const x = dayOf(from);
    const y = dayOf(to);
    if (Number.isNaN(+x) || Number.isNaN(+y)) return null;
    y.setDate(y.getDate() + 1);
    return [x, y];
  }
  b.setDate(b.getDate() + 1);
  if (k === "week") a.setDate(a.getDate() - ((a.getDay() + 6) % 7));
  if (k === "month") a.setDate(1);
  return [a, b];
};

export default function FeesCard({ orders, dateOf, counted, loading }) {
  const [r, setR] = useState(() => {
    const now = new Date();
    const back = new Date(now);
    back.setDate(back.getDate() - 29);
    const base = { k: "month", from: ymd(back), to: ymd(now) };
    try {
      const k = localStorage.getItem(KEY);
      if (RANGES.some(([x]) => x === k)) base.k = k;
    } catch {}
    return base;
  });
  const choose = (k) => {
    setR((x) => ({ ...x, k }));
    try {
      localStorage.setItem(KEY, k);
    } catch {}
  };

  const span = spanOf(r);
  const [a, b] = span ? [+span[0], +span[1]] : [0, 0];
  const t = useMemo(() => {
    const now = +new Date();
    const out = { n: 0, care: 0, careN: 0, pack: 0, packN: 0, packFree: 0, cod: 0, codN: 0 };
    orders.forEach((o) => {
      if (!String(o["Order ID"] || "").trim() || !counted(o["Order Status"])) return;
      const d = dateOf(o);
      if (!d || d < a || d >= b || d > now) return;
      out.n += 1;
      const books = o.parsedBooks || [];
      // Only the handling part: Express and Thunder charges stay out.
      const { care } = splitDelivery(o, num(o["Subtotal"]), books.some((x) => Number(x.price) === 1 || Number(x.total) === 1));
      if (care > 0) {
        out.care += care;
        out.careN += 1;
      }
      const pack = safePackOf(o);
      if (pack.fee > 0) {
        out.pack += pack.fee;
        out.packN += 1;
      } else if (pack.on) out.packFree += 1;
      const cod = num(o["COD Fee"]);
      if (cod > 0) {
        out.cod += cod;
        out.codN += 1;
      }
    });
    return out;
  }, [orders, dateOf, counted, a, b]);

  const total = t.care + t.pack + t.cod;
  const rows = [
    { k: "Handling & Care", v: t.care, sub: plural(t.careN, "order") },
    { k: "Safe packing", v: t.pack, sub: `${plural(t.packN, "order")}${t.packFree ? `, ${t.packFree} more free` : ""}` },
    { k: "COD handling fee", v: t.cod, sub: plural(t.codN, "order") },
  ];
  const fmt = (x) => new Date(x).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const last = b - 1;
  const dates = !span ? "Pick both dates" : fmt(a) === fmt(last) ? fmt(a) : `${fmt(a)} – ${fmt(last)}`;

  return (
    <section className="hm-card hm-fees">
      <header className="hm-head">
        <div>
          <h2>Handling and packing</h2>
          <p>{dates}</p>
        </div>
        <div className="hm-seg" role="group" aria-label="Timeframe">
          {RANGES.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={r.k === k} onClick={() => choose(k)}>
              {label}
            </button>
          ))}
        </div>
      </header>
      {r.k === "custom" && (
        <div className="hm-dates">
          <label>
            From
            <input type="date" value={r.from} max={r.to || undefined} onChange={(e) => setR({ ...r, from: e.target.value })} />
          </label>
          <label>
            To
            <input type="date" value={r.to} min={r.from || undefined} max={ymd(new Date())} onChange={(e) => setR({ ...r, to: e.target.value })} />
          </label>
        </div>
      )}
      {loading ? (
        <p className="hm-empty">Loading orders…</p>
      ) : (
        <>
          <p className="hm-fees-t">
            <b>{inr(total)}</b> charged on {plural(t.n, "order")}
          </p>
          <ul className="hm-bars">
            {rows.map((x) => {
              const pct = total ? Math.round((x.v / total) * 100) : 0;
              return (
                <li key={x.k}>
                  <div>
                    <span className="hm-bar-l">
                      {x.k}
                      <small>{x.sub}</small>
                    </span>
                    <span className="hm-bar-v">
                      {inr(x.v)}
                      <small>{pct}%</small>
                    </span>
                    <span className="hm-bar-t" aria-hidden="true">
                      <i style={{ width: `${x.v ? Math.max(1.5, pct) : 0}%` }} />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
