"use client";
// Abandoned carts: who left what in the bag, with a WhatsApp nudge. A nudge
// is remembered on this device so nobody gets two by accident.
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { cartWhatsApp } from "@/utils/cartRecovery";
import { cachedText, invalidateCache } from "@/utils/moCache";
import { shopperCarts } from "./cartMerge";
import { Totals } from "./FileReview";
import "./FileReview.css";
import "./Pages.css";

const KEY = "mo_cart_nudged";
const PAGE = 40;
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const ago = (ms, now) => {
  const m = Math.floor((now - ms) / 60000);
  if (!ms || m < 0) return "";
  if (m < 60) return m < 2 ? "just now" : `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  const d = Math.floor(m / 1440);
  return `${d} day${d === 1 ? "" : "s"} ago`;
};
const readNudged = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
};

export default function CartsPanel({ showToast }) {
  const [carts, setCarts] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [show, setShow] = useState("todo");
  const [sort, setSort] = useState("recent");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(PAGE);
  const [nudged, setNudged] = useState(readNudged);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async (fresh) => {
    setBusy(true);
    try {
      if (fresh) invalidateCache("carts");
      const j = JSON.parse((await cachedText("carts", "/api/abandoned-cart", { init: { cache: "no-store" } })).text);
      setCarts(shopperCarts(Array.isArray(j.carts) ? j.carts : []).map((c) => ({ ...c, ms: c.upd })));
      setFailed(false);
      setNow(Date.now());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const { groups, sum } = useMemo(() => {
    const all = (carts || []).filter((c) => c.done || c.itemCount > 0);
    const open = all.filter((c) => !c.done);
    const at = (c) => nudged[c.phone] || 0;
    const g = {
      todo: open.filter((c) => c.phone && at(c) < c.ms),
      sent: open.filter((c) => c.phone && at(c) >= c.ms && at(c) > 0),
      nophone: open.filter((c) => !c.phone),
      done: all.filter((c) => c.done),
    };
    const val = (l) => l.reduce((s, c) => s + (Number(c.cartValue) || 0), 0);
    return { groups: g, sum: { open: val(open), openN: open.length, todo: val(g.todo), done: g.done.length, rate: all.length ? Math.round((g.done.length / all.length) * 100) : 0 } };
  }, [carts, nudged]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return groups[show]
      .filter((c) => !t || `${c.name} ${c.phone} ${c.books} ${c.orderId}`.toLowerCase().includes(t))
      .sort((a, b) => (sort === "value" ? b.cartValue - a.cartValue : b.ms - a.ms));
  }, [groups, show, q, sort]);

  const nudge = (c) => {
    const wa = cartWhatsApp(c);
    if (!wa) return showToast("No phone number for this cart yet.", "error");
    window.open(wa.url, "_blank", "noopener,noreferrer");
    if (c.done) return undefined;
    const next = { ...readNudged(), [c.phone]: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    setNow(Date.now());
    setNudged(next);
    return undefined;
  };
  const pick = (k) => {
    setShow(k);
    setMax(PAGE);
  };
  const tabs = [["todo", "To message"], ["sent", "Messaged"], ["nophone", "No number"], ["done", "Ordered"]];

  return (
    <div className="fr">
      <Totals items={[
        { l: "Open carts", v: sum.openN },
        { l: "Left in them", v: inr(sum.open) },
        { l: "You can still message", v: `${groups.todo.length} · ${inr(sum.todo)}` },
        { l: "Became orders", v: `${sum.done} · ${sum.rate}%` },
      ]} />
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Which carts">
          {tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => pick(k)}>{l} <span>{groups[k].length}</span></button>)}
        </div>
        <label className="pg-find"><Search size={16} /><input type="search" aria-label="Search carts" placeholder="Name, phone or book" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <select aria-label="Sort carts" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="recent">Newest first</option>
          <option value="value">Highest value</option>
        </select>
        <button type="button" className="fr-btn" disabled={busy} onClick={() => load(true)}><RefreshCw size={16} className={busy ? "mo-spin" : ""} /> Refresh</button>
      </div>
      {failed && <p className="pg-empty is-bad">Couldn&apos;t load the carts. {carts ? "Showing the last ones." : "Tap Refresh to try again."}</p>}
      {carts === null && !failed ? (
        <div className="fr-sec pg-skel" aria-label="Loading carts">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div>
      ) : list.length === 0 ? (
        !failed && <p className="pg-empty">{q ? `Nothing matches “${q}”.` : show === "todo" ? "Everyone with a number has been messaged." : "Nothing here yet."}</p>
      ) : (
        <ul className="fr-sec pg-list">
          {list.slice(0, max).map((c, i) => (
            <li key={`${c.cartKey}-${i}`} className="ct">
              <div className="ct-who"><b>{c.name || "Guest"}</b><small>{c.phone ? <a href={`tel:+91${c.phone}`}>{c.phone}</a> : "No number yet"} · {ago(c.ms, now)}</small></div>
              <div className="ct-books"><span>{c.books || "Bag emptied"}</span>
                <small>{[c.done && c.orderId && `Order #${c.orderId.slice(-6)}`, c.viewBillClicks > 0 && `opened the bill ${c.viewBillClicks}×`, c.suggestClicks > 0 && `asked for suggestions ${c.suggestClicks}×`, c.handlingInfoClicks > 0 && `checked the handling fee ${c.handlingInfoClicks}×`].filter(Boolean).join(", ")}</small>
              </div>
              <div className="ct-val"><b>{inr(c.cartValue)}</b><small>{c.itemCount} book{c.itemCount === 1 ? "" : "s"}</small></div>
              <div className="ct-act">
                {c.phone && <button type="button" className={`fr-btn${show === "todo" ? " is-main" : ""}`} onClick={() => nudge(c)}><FaWhatsapp size={16} /> {show === "sent" ? "Message again" : "Message"}</button>}
                {show === "sent" && <small>Sent {ago(nudged[c.phone], now)}</small>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {list.length > max && <button type="button" className="fr-btn pg-more" onClick={() => setMax(max + PAGE)}>Show {Math.min(PAGE, list.length - max)} more of {list.length - max}</button>}
    </div>
  );
}
