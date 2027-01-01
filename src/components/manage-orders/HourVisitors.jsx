"use client";

// Home → By hour → Visitors: who landed and which bags were started, hour by
// hour. Both charts share one sideways scroller, so they always move together,
// and one line marks the same hour in both.
import { useEffect, useState } from "react";
import { Gift, MessageCircle, Phone, X } from "lucide-react";
import { hourSlots, useCenterNow } from "@/components/manage-orders/centerNow";

const visitsCache = new Map(); // days → { at, data }
const hl = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;

// Hour names under the bars, with the day named where it changes.
export function HourAxis({ slots, focus, isToday, className = "" }) {
  const n = slots.length;
  const from = slots[0];
  return (
    <div className={`td-hours-x sx-hours-x${isToday ? " days" : ""} ${className}`} aria-hidden="true">
      {slots.map((h, i) => (
        <span key={h} style={{ left: `${((i + 0.5) / n) * 100}%` }} className={`${h === focus ? "on" : ""}${(h - focus) % 2 ? " skip" : ""}`}>
          {hl((h + 24) % 24).replace(" ", "")}
        </span>
      ))}
      {isToday &&
        [["Yesterday", from <= -2 ? from : null], ["Today", 0], ["Tomorrow", n + from > 25 ? 24 : null]].map(([t, h]) =>
          h == null ? null : (
            <em key={t} style={{ left: `${((h - from) / n) * 100}%` }}>
              {t}
            </em>
          ),
        )}
    </div>
  );
}

export default function VisitorsByHour({ days = 1 }) {
  const [pick, setPick] = useState(null); // hour slot under the line; null = now
  const [st, setSt] = useState({ days: 0, data: null, err: false });
  useEffect(() => {
    let stop = false;
    const hit = visitsCache.get(days);
    if (hit && Date.now() - hit.at < 120000) return;
    let code = "";
    try {
      code = sessionStorage.getItem("admin_code") || localStorage.getItem("admin_code") || "";
    } catch {}
    fetch(`/api/admin/visits?days=${days}`, { headers: { "x-admin-code": code }, cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (stop) return;
        if (!j?.ok) return setSt({ days, data: null, err: true });
        visitsCache.set(days, { at: Date.now(), data: j });
        setSt({ days, data: j, err: false });
      })
      .catch(() => !stop && setSt({ days, data: null, err: true }));
    return () => {
      stop = true;
    };
  }, [days]);
  const mine = st.days === days;
  const data = (mine && st.data) || visitsCache.get(days)?.data || null;
  const err = mine && st.err && !data;

  if (err || !data) {
    return (
      <div className="vh">
        <div className="td-card-h td-hh vh-h">
          <span>Visitors by hour{days === 1 ? " today" : ` · last ${days} days`}</span>
        </div>
        {err ? (
          <div className="vh-empty">Couldn’t load visitors from the Timers tab.</div>
        ) : (
          <div className="sx-skel-bars" role="status" aria-label="Loading visitors">
            {Array.from({ length: 24 }, (_, i) => (
              <i key={i} style={{ height: `${22 + ((i * 37) % 60)}%`, animationDelay: `${i * 40}ms` }} />
            ))}
          </div>
        )}
      </div>
    );
  }
  return <HourCharts data={data} days={days} pick={pick} setPick={setPick} />;
}

const NONE = { visits: 0, carts: 0, converted: 0 };
const peakOf = (list, k) => list.reduce((bi, x, i) => (x[k] > (list[bi]?.[k] || 0) ? i : bi), 0);
const pctOf = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

function HourCharts({ data, days, pick, setPick }) {
  const today = days === 1;
  const nowH = new Date().getHours();
  const { carts } = data;
  const slots = hourSlots(today, nowH);
  const peak = peakOf(data.hours, "visits");
  const focus = today ? nowH : peak;
  const scRef = useCenterNow(`${days}|${focus}`);
  const at = pick != null && slots.includes(pick) ? pick : focus;
  const when = today ? " today" : ` · last ${days} days`;

  // The hour's numbers: yesterday's for slots before midnight, none yet ahead.
  const cell = (src, h) => (h < 0 ? src?.prev?.[h + 24] : h > 23 ? null : src?.hours?.[h]) || NONE;
  const open = carts ? carts.total - carts.converted : 0;
  const v = cell(data, at);
  const c = cell(carts, at);
  const ahead = today && at > nowH;
  const name = `${at < 0 ? "Yesterday, " : at > 23 ? "Tomorrow, " : ""}${hl((at + 24) % 24)} – ${hl((at + 25) % 24)}`;

  const bars = (src, k, other) => {
    const top = Math.max(1, ...slots.map((h) => cell(src, h)[k]));
    return slots.map((h, i) => {
      const x = cell(src, h);
      const not = x[k] - x.converted;
      return (
        <span
          key={h}
          style={{ "--i": i }}
          className={`vh-col${today && h > nowH ? " later" : ""}${h < 0 ? " prev" : ""}${today && h === nowH ? " now" : ""}${h === at ? " at" : ""}`}
          data-mid={k === "visits" && h === focus ? "" : undefined}
          onPointerEnter={(e) => e.pointerType === "mouse" && setPick(h)}
          onClick={() => setPick(h)}
        >
          <span className="vh-stack" style={{ height: `${x[k] ? Math.max(6, (x[k] / top) * 100) : 0}%` }}>
            {not > 0 && <i className={other} style={{ flexGrow: not }} />}
            {x.converted > 0 && <i className="conv" style={{ flexGrow: x.converted }} />}
          </span>
        </span>
      );
    });
  };

  return (
    <div className="vh">
      <div className={`sx-hscroll vh-sync${today ? " mid" : ""}`} ref={scRef}>
        <div className="sx-hscroll-in" style={{ "--n": slots.length }}>
          <span className="vh-line" style={{ left: `${((slots.indexOf(at) + 0.5) / slots.length) * 100}%` }} aria-hidden="true" />
          <div className="vh-pin">
            <div className="td-card-h td-hh vh-h">
              <span>Visitors by hour{when}</span>
              <span className="td-hh-stats">
                <b>{data.visits}</b> landed · <b>{pctOf(data.converted, data.visits)}%</b> ordered
              </span>
            </div>
            <div className="vh-legend">
              <span><i className="vh-dot conv" /> Ordered <b>{data.converted}</b></span>
              <span><i className="vh-dot not" /> Didn’t order <b>{data.visits - data.converted}</b></span>
              {data.visits > 0 && <span className="vh-peak">Peak <b>{hl(peak)}</b></span>}
            </div>
          </div>
          <div className="vh-bars sx-grow-in" role="img" aria-label={`${data.visits} visitors, ${data.converted} ordered`}>
            {bars(data, "visits", "not")}
          </div>
          <HourAxis slots={slots} focus={focus} isToday={today} className="vh-x" />
          {carts && (
            <>
              <div className="vh-pin vh-pin-2">
                <div className="td-card-h td-hh vh-h">
                  <span>Carts by hour{when}</span>
                  <span className="td-hh-stats">
                    <b>{carts.total}</b> started · <b>{pctOf(carts.converted, carts.total)}%</b> ordered
                  </span>
                </div>
                <div className="vh-legend">
                  <span><i className="vh-dot conv" /> Ordered <b>{carts.converted}</b></span>
                  <span>
                    <i className="vh-dot ab" /> Abandoned <b>{open}</b>
                    {carts.openValue > 0 && <> · ₹{carts.openValue.toLocaleString("en-IN")}</>}
                  </span>
                  {carts.total > 0 && <span className="vh-peak">Peak <b>{hl(peakOf(carts.hours, "carts"))}</b></span>}
                </div>
              </div>
              <div className="vh-bars sx-grow-in" role="img" aria-label={`${carts.total} carts, ${carts.converted} ordered, ${open} abandoned`}>
                {bars(carts, "carts", "ab")}
              </div>
              <HourAxis slots={slots} focus={focus} isToday={today} className="vh-x" />
            </>
          )}
        </div>
      </div>
      <div className="vh-read" aria-live="polite">
        <b>{name}</b>
        {ahead ? (
          <p>Not yet</p>
        ) : (
          <p>
            <b>{v.visits}</b> landed, <b>{v.converted}</b> ordered
            {carts && (
              <>
                <br />
                <b>{c.carts}</b> cart{c.carts === 1 ? "" : "s"}, <b>{c.converted}</b> ordered, <b>{c.carts - c.converted}</b> abandoned
              </>
            )}
          </p>
        )}
      </div>
      {pick != null && at >= 0 && at < 24 && c.carts > 0 && carts.list ? (
        <CartHourList carts={carts} h={at} days={days} onClose={() => setPick(null)} />
      ) : carts?.total > 0 && carts.list ? (
        <div className="vc-hint">Tap an hour to move the line and see its carts</div>
      ) : null}
    </div>
  );
}

// The carts started in one hour: who (name / phone), the books in the bag,
// offers claimed, bag value, and whether it turned into an order.
function CartHourList({ carts, h, days, onClose }) {
  const list = (carts.list || []).filter((c) => c.h === h);
  // Abandoned first (they need a nudge), newest first inside each group.
  const rows = [...list].sort((a, b) => Number(a.ordered) - Number(b.ordered) || b.at - a.at);
  const open = list.filter((c) => !c.ordered);
  const openVal = open.reduce((s, c) => s + (c.value || 0), 0);
  const ordVal = list.filter((c) => c.ordered).reduce((s, c) => s + (c.value || 0), 0);
  const rs = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
  const when = (t) => {
    const d = new Date(t);
    const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    return days === 1 ? time : `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${time}`;
  };
  return (
    <div className="vc-panel">
      <div className="vc-head">
        <div>
          <b>{hl(h)} – {hl((h + 1) % 24)}</b>
          <span>
            {list.length} cart{list.length === 1 ? "" : "s"} · {list.length - open.length} ordered · {open.length} abandoned
          </span>
        </div>
        <button type="button" className="vc-x" onClick={onClose} aria-label="Close cart list">
          <X size={15} />
        </button>
      </div>
      <div className="vc-sum">
        <span className="vc-sum-ab">Abandoned <b>{rs(openVal)}</b></span>
        <span className="vc-sum-ok">Ordered <b>{rs(ordVal)}</b></span>
      </div>
      {!rows.length ? (
        <div className="vc-empty">No cart details for this hour.</div>
      ) : (
        <ul className="vc-list">
          {rows.map((c, i) => {
            const books = c.books ? c.books.split(/,\s+/).filter(Boolean) : [];
            const offers = c.offers ? c.offers.split(/,\s*/).filter(Boolean) : [];
            return (
              <li key={`${c.at}-${i}`} className={`vc-row ${c.ordered ? "ok" : "ab"}`}>
                <div className="vc-top">
                  <div className="vc-who">
                    <b>{c.name || (c.phone ? "Shopper" : "Unknown shopper")}</b>
                    {c.phone ? (
                      <span className="vc-phone">
                        <a href={`tel:+91${c.phone}`}><Phone size={11} /> {c.phone}</a>
                        <a
                          className="vc-wa"
                          href={`https://wa.me/91${c.phone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle size={11} /> WhatsApp
                        </a>
                      </span>
                    ) : (
                      <span className="vc-nophone">No number{c.device ? ` · device …${c.device}` : ""}</span>
                    )}
                  </div>
                  <div className="vc-val">
                    <b>{rs(c.value)}</b>
                    <span className={`vc-badge ${c.ordered ? "ok" : "ab"}`}>
                      {c.ordered ? (c.orderId ? `Ordered · ${c.orderId}` : "Ordered") : "Abandoned"}
                    </span>
                  </div>
                </div>
                {books.length > 0 && (
                  <div className="vc-books">
                    <span className="vc-lbl">{c.items || books.length} book{(c.items || books.length) === 1 ? "" : "s"}</span>
                    {books.join(" · ")}
                  </div>
                )}
                <div className="vc-meta">
                  <span>{when(c.at)}</span>
                  {offers.length ? (
                    offers.map((o) => (
                      <span key={o} className="vc-offer"><Gift size={11} /> {o}</span>
                    ))
                  ) : (
                    <span className="vc-nooffer">No offer claimed</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
