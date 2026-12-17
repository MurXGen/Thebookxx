"use client";

// Numbers for the parcels in the uploaded India Post file: what's still to
// arrive, the COD cash coming in, how fast parcels get there.
import { useMemo } from "react";
import { CountUp } from "./adminMotion";
import { isClosedStatus } from "@/lib/parcelPlace";

const DAY = 864e5;
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

// Cash the postman collects: the same amount as the order card and label.
export function codOf(o) {
  const cod = /cash|cod/i.test(String(o["Payment Type"] || ""));
  const paid = /^\s*yes/i.test(String(o["Advance Paid"] || ""));
  if (!cod) return { cod: false, due: 0, advance: 0 };
  const advance = paid ? num(o["Advance Amount"]) || 99 : 0;
  return { cod: true, due: num(o["COD Collectible"]) || Math.max(0, num(o["Total Amount"]) - advance), advance };
}

function useNumbers(items) {
  return useMemo(() => {
    const n = {
      coming: 0, out: 0, waiting: 0, back: 0, delivered: 0,
      codWay: 0, codWayN: 0, codHeld: 0, codHeldN: 0, codRisk: 0, codRiskN: 0, codDone: 0, codDoneN: 0,
      adv: 0, advN: 0,
      pay: { online: [0, 0], part: [0, 0], cod: [0, 0] },
      days: new Map(), speed: new Map(), states: new Map(),
    };
    items.forEach(({ order: o, row, kind, back }) => {
      const st = String(o["Order Status"] || "");
      const received = /money received/i.test(st);
      if (isClosedStatus(st) && !received) return;
      const { cod, due, advance } = codOf(o);
      const p = n.pay[!cod ? "online" : advance ? "part" : "cod"];
      p[0] += 1;
      p[1] += num(o["Total Amount"]);
      if (kind === "delivered") {
        n.delivered += 1;
        if (cod) {
          n[received ? "codDone" : "codHeld"] += due;
          n[received ? "codDoneN" : "codHeldN"] += 1;
        }
        if (row.at) {
          const d = new Date(row.at).setHours(0, 0, 0, 0);
          n.days.set(d, (n.days.get(d) || 0) + 1);
          if (row.bookedAt && row.at > row.bookedAt) {
            const k = /^SP|speed/i.test(row.service || "") ? "Speed Post" : "Business Parcel";
            const s = n.speed.get(k) || [0, 0];
            n.speed.set(k, [s[0] + (row.at - row.bookedAt) / DAY, s[1] + 1]);
          }
        }
        return;
      }
      if (back) n.back += 1;
      else {
        n.coming += 1;
        if (kind === "out") n.out += 1;
        if (kind === "hold") n.waiting += 1;
        const s = String(o["State"] || "Other").trim() || "Other";
        const v = n.states.get(s) || [0, 0];
        n.states.set(s, [v[0] + 1, v[1] + due]);
      }
      if (cod) {
        if (back) {
          n.codRisk += due;
          n.codRiskN += 1;
        } else {
          n.codWay += due;
          n.codWayN += 1;
          if (advance) {
            n.adv += advance;
            n.advN += 1;
          }
        }
      }
    });
    const all = [...n.speed.values()].reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
    n.avg = all[1] ? all[0] / all[1] : 0;
    return n;
  }, [items]);
}

// Four headline figures, above the cards.
export function ParcelFigures({ items, onOpen }) {
  const n = useNumbers(items);
  const figs = [
    { k: "Still to arrive", v: n.coming, sub: [n.out && `${n.out} out for delivery`, n.waiting && `${n.waiting} on hold`].filter(Boolean).join(" · ") || "All on the way" },
    { k: "COD to come", v: n.codWay, money: true, sub: n.advN ? `${inr(n.adv)} advance already taken off` : plural(n.codWayN, "order") },
    { k: "COD with India Post", v: n.codHeld, money: true, sub: n.codHeldN ? `${plural(n.codHeldN, "order")} not marked received` : "Nothing waiting" },
    { k: "Delivered", v: n.delivered, sub: n.avg ? `${n.avg.toFixed(1)} days on average` : `of ${plural(items.length, "parcel")}` },
  ];
  return (
    <div className="pi-figs">
      {figs.map((f) => (
        <button key={f.k} type="button" onClick={onOpen} title="See the numbers">
          <span>{f.k}</span>
          <b>
            <CountUp value={f.v} format={f.money ? inr : (x) => String(Math.round(x))} />
          </b>
          <small>{f.sub}</small>
        </button>
      ))}
    </div>
  );
}

function Bars({ rows, label }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <ul className="pi-bars" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.k} title={`${r.k}: ${r.text}`}>
          <span>{r.k}</span>
          <i>
            <em style={{ width: `${Math.max(2, (r.v / max) * 100)}%`, animationDelay: `${i * 50}ms` }} />
          </i>
          <b>{r.text}</b>
        </li>
      ))}
    </ul>
  );
}

export default function ParcelInsights({ items }) {
  const n = useNumbers(items);
  const cod = [
    { k: "Delivered, with India Post", v: n.codHeld, c: n.codHeldN, tone: "good" },
    { k: "Still on the way", v: n.codWay, c: n.codWayN, tone: "way" },
    { k: "Likely coming back", v: n.codRisk, c: n.codRiskN, tone: "bad" },
  ].filter((x) => x.c);
  const total = cod.reduce((t, x) => t + x.v, 0);
  const pay = [
    ["Paid online", n.pay.online],
    ["COD, ₹99 paid", n.pay.part],
    ["Full COD", n.pay.cod],
  ].filter(([, v]) => v[0]);
  const days = [...n.days].sort((a, b) => a[0] - b[0]).slice(-10);
  const states = [...n.states].sort((a, b) => b[1][0] - a[1][0]);
  return (
    <div className="pi">
      <section className="pi-wide">
        <h3>COD money</h3>
        {total ? (
          <>
            <p className="pi-big">
              {inr(n.codHeld + n.codWay)} <span>expected{n.codRisk ? `, ${inr(n.codRisk)} more at risk` : ""}</span>
            </p>
            <div className="pi-stack" aria-hidden="true">
              {cod.map((x) => (
                <i key={x.k} className={x.tone} style={{ flexGrow: x.v || 1 }} title={`${x.k}: ${inr(x.v)}`} />
              ))}
            </div>
            <ul className="pi-legend">
              {cod.map((x) => (
                <li key={x.k}>
                  <i className={x.tone} aria-hidden="true" />
                  <span>
                    {x.k} <small>{plural(x.c, "order")}</small>
                  </span>
                  <b>{inr(x.v)}</b>
                </li>
              ))}
            </ul>
            <p className="pi-note">
              {n.advN ? `${inr(n.adv)} paid in advance by ${plural(n.advN, "customer")} on the way is already taken off. ` : ""}
              {n.codDoneN ? `${inr(n.codDone)} from ${plural(n.codDoneN, "order")} is already marked received. ` : ""}
            </p>
          </>
        ) : (
          <p className="pi-note">No COD money pending in this file.</p>
        )}
      </section>
      {days.length > 0 && (
        <section>
          <h3>Delivered by day</h3>
          <Bars
            label="Parcels delivered by day"
            rows={days.map(([d, v]) => ({ k: new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }), v, text: String(v) }))}
          />
        </section>
      )}
      <section>
        <h3>How they paid</h3>
        <Bars label="Parcels by payment" rows={pay.map(([k, v]) => ({ k, v: v[0], text: `${v[0]} · ${inr(v[1])}` }))} />
      </section>
      {states.length > 0 && (
        <section>
          <h3>Where the rest are going</h3>
          <Bars label="Parcels still to arrive by state" rows={states.slice(0, 7).map(([k, v]) => ({ k, v: v[0], text: v[1] ? `${v[0]} · ${inr(v[1])} COD` : String(v[0]) }))} />
          {states.length > 7 && <p className="pi-note">and {plural(states.length - 7, "more state")}</p>}
        </section>
      )}
      <section>
        <h3>Days to deliver</h3>
        {n.speed.size ? (
          <Bars label="Average days to deliver" rows={[...n.speed].map(([k, [d, c]]) => ({ k, v: d / c, text: `${(d / c).toFixed(1)} days · ${c}` }))} />
        ) : (
          <p className="pi-note">Add the Excel again to see this.</p>
        )}
      </section>
    </div>
  );
}
