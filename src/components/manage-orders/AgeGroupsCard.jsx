"use client";

// Analytics → Customers: which age groups are ordering. Uses the optional
// birthday shoppers add at checkout ("Person Age", else worked out from
// "Date of Birth"). Counts each customer (phone) once, at their latest age.
import { useMemo } from "react";

export const AGE_GROUPS = [
  { k: "u18", label: "Under 18", min: 0, max: 17 },
  { k: "18", label: "18–24", min: 18, max: 24 },
  { k: "25", label: "25–34", min: 25, max: 34 },
  { k: "35", label: "35–44", min: 35, max: 44 },
  { k: "45", label: "45–54", min: 45, max: 54 },
  { k: "55", label: "55+", min: 55, max: 200 },
];

// Age on the order: the "Person Age" column, else from "Date of Birth".
export function personAgeOf(o) {
  const n = Number(String((o && o["Person Age"]) || "").replace(/[^\d]/g, ""));
  if (n >= 5 && n <= 100) return n;
  const m = String((o && o["Date of Birth"]) || "").match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return 0;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age -= 1;
  return age >= 5 && age <= 100 ? age : 0;
}

const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

export default function AgeGroupsCard({ orders = [] }) {
  const data = useMemo(() => {
    const byPhone = new Map(); // phone → { age, orders, spend }
    let withAge = 0;
    for (const o of orders) {
      const age = personAgeOf(o);
      if (!age) continue;
      withAge += 1;
      const ph = String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10) || String(o["Order ID"]);
      const amt = Number(String(o["Total Amount"] || "").replace(/[^\d.]/g, "")) || 0;
      const cur = byPhone.get(ph) || { age, orders: 0, spend: 0 };
      cur.age = Math.max(cur.age, age);
      cur.orders += 1;
      cur.spend += amt;
      byPhone.set(ph, cur);
    }
    const rows = AGE_GROUPS.map((g) => ({ ...g, customers: 0, orders: 0, spend: 0 }));
    let ageSum = 0;
    for (const c of byPhone.values()) {
      ageSum += c.age;
      const r = rows.find((g) => c.age >= g.min && c.age <= g.max);
      if (!r) continue;
      r.customers += 1;
      r.orders += c.orders;
      r.spend += c.spend;
    }
    const customers = byPhone.size;
    const top = rows.reduce((a, b) => (b.orders > a.orders ? b : a), rows[0]);
    return {
      rows,
      customers,
      withAge,
      total: orders.length,
      avgAge: customers ? Math.round(ageSum / customers) : 0,
      top: top && top.orders ? top : null,
      max: Math.max(1, ...rows.map((r) => r.orders)),
    };
  }, [orders]);

  if (!data.withAge) {
    return (
      <p className="agc-empty">
        No ages yet. Shoppers can add their birthday at checkout (optional) — age groups appear here
        once orders carry it.
      </p>
    );
  }
  return (
    <div className="agc">
      <div className="agc-sum">
        <span>
          <b>{data.top ? data.top.label : "—"}</b> orders most
        </span>
        <span>
          Avg age <b>{data.avgAge}</b>
        </span>
        <span>
          <b>{data.withAge}</b> of {data.total} orders shared a birthday
        </span>
      </div>
      <ul className="agc-rows">
        {data.rows.map((r) => (
          <li key={r.k} className={data.top && r.k === data.top.k ? "is-top" : ""}>
            <span className="agc-lbl">{r.label}</span>
            <span className="agc-track" aria-hidden="true">
              <span className="agc-fill" style={{ width: `${(r.orders / data.max) * 100}%` }} />
            </span>
            <span className="agc-val">
              {r.orders} <small>· {r.customers} cust · {inr(r.spend)}</small>
            </span>
          </li>
        ))}
      </ul>
      <style>{`
        .agc-empty{margin:0;font-size:12.5px;color:var(--mo-muted,#6b7280)}
        .agc-sum{display:flex;flex-wrap:wrap;gap:6px 16px;margin-bottom:12px;font-size:12.5px;color:var(--mo-muted,#6b7280)}
        .agc-sum b{color:var(--mo-text,#111827);font-weight:800}
        .agc-rows{list-style:none;margin:0;padding:0;display:grid;gap:8px}
        .agc-rows li{display:grid;grid-template-columns:64px 1fr auto;align-items:center;gap:10px;font-size:12.5px}
        .agc-lbl{font-weight:700;color:var(--mo-text,#111827)}
        .agc-track{height:10px;border-radius:99px;background:var(--mo-track,rgba(127,127,127,.15));overflow:hidden}
        .agc-fill{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#fb8500,#ec4899);min-width:2px}
        .agc-rows li.is-top .agc-lbl{color:#fb8500}
        .agc-val{font-weight:800;color:var(--mo-text,#111827);white-space:nowrap}
        .agc-val small{font-weight:500;color:var(--mo-muted,#6b7280)}
      `}</style>
    </div>
  );
}
