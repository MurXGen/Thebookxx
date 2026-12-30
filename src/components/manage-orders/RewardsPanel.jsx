"use client";
// Scratch and gifts: who scratched the wallet card, who skipped it, where they
// found us, and who claimed the 2 free gifts. Newest first, by day. Read-only.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Gift, RefreshCw, Search, SkipForward, Sparkles } from "lucide-react";
import { Totals } from "./FileReview";
import { odd, sideSlots, useCenterNow } from "./centerNow";
import "./FileReview.css";
import "./Pages.css";
import "./Rewards.css";

const DAY = 864e5;
const IST = 330 * 60000;
const PAGE = 50;
const RANGES = [["1", "Today"], ["7", "7 days"], ["30", "30 days"], ["all", "All time"]];
const BEFORE = { 1: "yesterday by now", 7: "the 7 days before", 30: "the 30 days before" };
const KINDS = [["all", "All"], ["scratch", "Scratched"], ["skip", "Skipped"], ["both", "2 gifts"]];
const ICON = { scratch: Sparkles, skip: SkipForward, gift: Gift };

const num = (n) => Math.round(n || 0).toLocaleString("en-IN");
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;
const dayOf = (t) => Math.floor((t + IST) / DAY);
const say = (t, o) => new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o });
const clock = (t) => say(t, { hour: "numeric", minute: "2-digit", hour12: true });
const hourName = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
const span = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m < 360 && m % 60 ? ` ${m % 60} min` : ""}`;
  return plural(Math.floor(m / 1440), "day");
};
const ago = (t, now) => (now - t < 60000 ? "just now" : `${span(now - t)} ago`);
const dayName = (d, today) =>
  d === today ? "Today" : d === today - 1 ? "Yesterday" : say(d * DAY, { weekday: "long", day: "numeric", month: "short", ...(today - d > 300 ? { year: "numeric" } : {}) });

// People type their own answer under "Others", so gather the usual ones.
const answer = (s) =>
  !s ? "" : /chat\s*gpt/i.test(s) ? "ChatGPT" : /google/i.test(s) ? "Google" : /insta/i.test(s) ? "Instagram" : /facebook|^fb$/i.test(s) ? "Facebook" : /you\s*tube/i.test(s) ? "YouTube" : /^ai$/i.test(s) ? "AI" : /whats\s*app/i.test(s) ? "WhatsApp" : "Something else";
const site = (h) =>
  !h ? "Not known" : /chatgpt|openai/.test(h) ? "ChatGPT" : /google/.test(h) ? "Google" : /instagram/.test(h) ? "Instagram" : /facebook/.test(h) ? "Facebook" : /youtu/.test(h) ? "YouTube" : /bing/.test(h) ? "Bing" : "Other sites";
const GIFT = { both: "Claimed the 2 free gifts", delivery: "Claimed free delivery", bookmark: "Claimed the free bookmark" };
const pageName = (p) => {
  const m = String(p || "").match(/^\/(?:books|author\/[^/]+)\/([^/?#]+)/);
  return m ? m[1].replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : p === "/" ? "Home page" : /^\/bag/.test(p || "") ? "Bag" : "";
};

const saved = new Map(); // range → last answer, so coming back is instant

export default function RewardsPanel({ orders, orderDate, onOpenOrder, onOpenCustomer }) {
  const [range, setRange] = useState("7");
  const [data, setData] = useState(() => saved.get("7") || null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [chart, setChart] = useState("scratch");
  const [bar, setBar] = useState(-1);
  const [kind, setKind] = useState("all");
  const [src, setSrc] = useState("");
  const [q, setQ] = useState("");
  const [max, setMax] = useState(PAGE);
  const ask = useRef(0);

  const load = useCallback(async (r, fresh) => {
    const id = ++ask.current;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/rewards?days=${r}${fresh ? "&fresh=1" : ""}`, { cache: "no-store" });
      const j = await res.json();
      if (!j?.ok) throw new Error();
      saved.set(r, j);
      if (id !== ask.current) return;
      setData(j);
      setFailed(false);
      setNow(Date.now());
    } catch {
      if (id === ask.current) setFailed(true);
    } finally {
      if (id === ask.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => load(range), 0);
    return () => clearTimeout(t);
  }, [load, range]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  // Real orders by phone: the name, and whether they ordered before or after.
  const people = useMemo(() => {
    const m = new Map();
    (orders || []).forEach((o) => {
      const p = String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10);
      const t = orderDate(o)?.getTime();
      if (p.length !== 10 || !t || /unconfirmed|cancel/i.test(o["Order Status"] || "")) return;
      if (!m.has(p)) m.set(p, []);
      m.get(p).push({ t, id: String(o["Order ID"] || ""), name: String(o["Customer Name"] || "").trim() });
    });
    m.forEach((l) => l.sort((a, b) => a.t - b.t));
    return m;
  }, [orders, orderDate]);

  const { list, before } = useMemo(() => {
    const rows = (data?.events || []).map((e) => {
      const mine = people.get(e.p) || [];
      const next = mine.find((o) => o.t > e.t - 60000);
      return {
        ...e,
        name: mine[mine.length - 1]?.name || e.name || "",
        order: e.order || next?.id || "",
        took: next && (!e.order || next.id === e.order) ? next.t - e.t : 0,
        old: mine.length > 0 && mine[0].t < e.t - 60000,
      };
    });
    const from = data?.from || 0;
    // The same stretch of time, one period earlier.
    const len = (data?.days || 0) * DAY;
    return { list: rows.filter((e) => e.t >= from), before: len ? rows.filter((e) => e.t >= from - len && e.t < from && e.t <= now - len) : null };
  }, [data, people, now]);

  const count = useCallback((rows) => {
    const s = rows.filter((e) => e.k === "scratch");
    const two = rows.filter((e) => e.gift === "both");
    const skip = rows.length - s.length - rows.filter((e) => e.k === "gift").length;
    return { s, two, skip, rate: pct(s.length, s.length + skip), won: s.reduce((t, e) => t + (e.won || 0), 0) };
  }, []);
  const c = useMemo(() => count(list), [list, count]);
  const b = useMemo(() => before && count(before), [before, count]);
  const last = (test) => (data?.events || []).find(test);

  const bars = useMemo(() => {
    const cells = [];
    const put = new Map();
    const add = (k, label, long) => {
      put.set(k, cells.length);
      cells.push({ label, long, scratch: 0, skip: 0, gift: 0 });
    };
    const today = dayOf(now);
    let keyOf;
    if (range === "1") {
      for (let h = 0; h < 24; h++) add(h, h % 6 ? "" : hourName(h), `${hourName(h)} to ${hourName((h + 1) % 24)}`);
      keyOf = (t) => new Date(t + IST).getUTCHours();
    } else if (range === "all") {
      keyOf = (t) => say(t, { month: "short", year: "numeric" });
      [...list].reverse().forEach((e) => !put.has(keyOf(e.t)) && add(keyOf(e.t), say(e.t, { month: "short" }), keyOf(e.t)));
    } else {
      const n = Number(range);
      for (let d = today - n + 1; d <= today; d++) {
        const t = d * DAY;
        add(d, n === 7 ? say(t, { weekday: "short" }) : (today - d) % 7 ? "" : say(t, { day: "numeric", month: "short" }), dayName(d, today));
      }
      keyOf = dayOf;
    }
    list.forEach((e) => {
      const cell = cells[put.get(keyOf(e.t))];
      if (!cell) return;
      if (e.k !== "gift") cell[e.k] += 1;
      else if (e.gift === "both") cell.gift += 1;
    });
    return cells;
  }, [list, range, now]);
  const size = (x) => (chart === "gift" ? x.gift : x.scratch + x.skip);
  const top = Math.max(1, ...bars.map(size));
  const best = bars.reduce((m, x, i) => (size(x) > size(bars[m] || x) ? i : m), 0);
  const shown = bars[bar] || bars[best];
  // The current hour, day or month sits in the middle of the chart.
  const cur = range === "1" ? new Date(now + IST).getUTCHours() : bars.length - 1;
  const view = range === "1" ? 25 : odd(Math.max(3, bars.length));
  const side = sideSlots(bars.length, Math.max(0, cur), view);
  const aheadLabel = (i) => {
    if (range === "1") return i % 6 ? "" : hourName(i % 24);
    const d = new Date(now + IST);
    if (range === "all") return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i + 1, 1)).toLocaleString("en-IN", { timeZone: "UTC", month: "short" });
    const t = now + (i + 1) * DAY;
    return range === "7" ? say(t, { weekday: "short" }) : (i + 1) % 7 ? "" : say(t, { day: "numeric", month: "short" });
  };
  const barsRef = useCenterNow(`${range}|${bars.length}|${cur}|${!!data}`);

  const table = (rows, of) => {
    const m = new Map();
    rows.forEach((e) => {
      const k = of(e);
      const x = m.get(k) || { k, n: 0, on: 0, ord: 0 };
      x.n += 1;
      if (e.k === "scratch") x.on += 1;
      if (e.order) x.ord += 1;
      m.set(k, x);
    });
    return [...m.values()].sort((x, y) => y.n - x.n);
  };
  const answered = c.s.filter((e) => e.src);
  const answers = table(answered, (e) => answer(e.src));
  const sites = table(list.filter((e) => e.k !== "gift"), (e) => site(e.ref));
  const orderedOf = (rows) => rows.filter((e) => e.order).length;

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return list.filter(
      (e) =>
        (!src || (src === "none" ? e.k === "scratch" && !e.src : answer(e.src) === src)) &&
        (!t || `${e.name} ${e.p || ""} ${e.src || ""} ${e.order} ${e.city || ""} ${pageName(e.page)}`.toLowerCase().includes(t)),
    );
  }, [list, src, q]);
  const isKind = (e, k) => k === "all" || (k === "both" ? e.gift === "both" : e.k === k);
  const log = useMemo(() => found.filter((e) => isKind(e, kind)), [found, kind]);
  const days = useMemo(() => {
    const m = new Map();
    log.forEach((e, i) => {
      const d = dayOf(e.t);
      if (!m.has(d)) m.set(d, { d, scratch: 0, skip: 0, gift: 0, rows: [] });
      const x = m.get(d);
      x[e.k] += 1;
      if (i < max) x.rows.push(e);
    });
    return [...m.values()].filter((x) => x.rows.length);
  }, [log, max]);

  // The next 50 come in as the end of the list gets near.
  const more = log.length > max;
  const end = useRef(null);
  useEffect(() => {
    const el = end.current;
    if (!more || !el) return undefined;
    const io = new IntersectionObserver((x) => x[0].isIntersecting && setMax((n) => n + PAGE), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, max]);
  const pick = (set) => (v) => {
    set(v);
    setMax(PAGE);
  };
  const pickRange = (r) => {
    if (r === range) return;
    setRange(r);
    setData(saved.get(r) || null);
    setFailed(false);
    setBar(-1);
    setMax(PAGE);
  };

  const vs = (a, z, sign = "") => {
    if (z == null) return null;
    const d = a - z;
    return <small className="rw-vs">{d ? `${sign}${num(Math.abs(d))} ${d > 0 ? "more" : "fewer"} than ${BEFORE[range]}` : `Same as ${BEFORE[range]}`}</small>;
  };
  const latest = [
    ["Last scratched", last((e) => e.k === "scratch")],
    ["Last skipped", last((e) => e.k === "skip")],
    ["Last claimed 2 gifts", last((e) => e.gift === "both")],
  ];
  const nameOf = (e) => e.name || people.get(e.p)?.at(-1)?.name || e.p || "Visitor";
  const tell = (e) => {
    if (e.k === "gift") return [GIFT[e.gift], [pageName(e.page) && `On ${pageName(e.page)}`, e.also && `Also ${e.also}`, e.items > 0 && `${plural(e.items, "book")} in the bag, ₹${num(e.value)}`]];
    const seen = [e.k === "scratch" && (e.src ? `Found us on ${e.src}` : "Didn't say where they found us"), e.ref && `Came from ${e.ref}`, e.dev, e.city];
    if (e.k === "skip") return ["Skipped the scratch card", seen];
    return [e.won ? `Scratched and won ₹${num(e.won)}` : "Added a number, no wallet cash", [...seen, e.tries > 1 && `Tried ${e.tries} times`]];
  };
  const gaps = { scratch: "scratch card", gift: "gift", wallet: "wallet cash" };

  return (
    <div className="fr rw">
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Which days">
          {RANGES.map(([k, l]) => <button key={k} type="button" aria-pressed={range === k} onClick={() => pickRange(k)}>{l}</button>)}
        </div>
        <span className="rw-at">{data ? `Updated ${ago(data.at, now)}` : ""}</span>
        <button type="button" className="fr-btn" disabled={busy} onClick={() => load(range, true)}><RefreshCw size={16} className={busy ? "mo-spin" : ""} /> Refresh</button>
      </div>
      {failed && <p className="pg-empty is-bad">Couldn&apos;t load this page&apos;s data. {data ? "Showing the last copy." : "Tap Refresh to try again."}</p>}
      {data?.missing?.length > 0 && <p className="pg-hint is-bad">Couldn&apos;t read the {data.missing.map((k) => gaps[k]).join(" and ")} data, so those numbers are too low. Tap Refresh to try again.</p>}
      {!data ? (
        !failed && <div className="fr-sec pg-skel" aria-label="Loading">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</div>
      ) : (
        <>
          <ul className="rw-last">
            {latest.map(([l, e]) => (
              <li key={l}>
                <span>{l}</span>
                <b>{e ? ago(e.t, now) : "Nobody yet"}</b>
                {e && <small>{[nameOf(e), e.won && `won ₹${num(e.won)}`, e.src && `from ${e.src}`, e.ref && !e.src && `from ${e.ref}`].filter(Boolean).join(" · ")}</small>}
              </li>
            ))}
          </ul>

          <Totals items={[
            { l: "Scratched", v: <>{num(c.s.length)}{vs(c.s.length, b?.s.length)}</> },
            { l: "Skipped", v: <>{num(c.skip)}{vs(c.skip, b?.skip)}</> },
            { l: "Scratch rate", v: <>{c.rate}%<small className="rw-vs">of {plural(c.s.length + c.skip, "answer")}</small></> },
            { l: "Wallet cash won", v: <>₹{num(c.won)}{vs(c.won, b?.won, "₹")}</> },
            { l: "Claimed 2 gifts", v: <>{num(c.two.length)}{vs(c.two.length, b?.two.length)}</> },
          ]} />

          <section className="fr-sec pg-card">
            <div className="rw-head">
              <h2>{range === "1" ? "By hour" : range === "all" ? "By month" : "By day"}</h2>
              <div className="pg-seg" role="group" aria-label="What the chart shows">
                {[["scratch", "Scratch card"], ["gift", "2 gifts"]].map(([k, l]) => <button key={k} type="button" aria-pressed={chart === k} onClick={() => setChart(k)}>{l}</button>)}
              </div>
            </div>
            <p aria-live="polite">
              {!shown || !size(shown) ? "Nothing in this time yet." : <>{bars[bar] ? "" : "Busiest: "}<b>{shown.long}</b>, {chart === "gift" ? `${num(shown.gift)} claimed` : `${num(shown.scratch)} scratched, ${num(shown.skip)} skipped`}</>}
            </p>
            <div className="rw-scroll" ref={barsRef}>
            <div style={{ "--n": bars.length + side.before + side.after, "--v": view, "--vs": Math.min(view, 15) }} className={`rw-bars is-${range === "1" || range === "30" ? "many" : "few"}`} onPointerLeave={() => setBar(-1)}>
              {Array.from({ length: side.before }, (_, i) => <div key={`b${i}`} />)}
              {bars.map((x, i) => (
                <button key={x.long} type="button" data-mid={i === cur ? "" : undefined} className={bar === i ? "on" : ""} aria-label={`${x.long}: ${chart === "gift" ? `${x.gift} claimed` : `${x.scratch} scratched, ${x.skip} skipped`}`} onPointerEnter={() => setBar(i)} onFocus={() => setBar(i)} onClick={() => setBar(i)}>
                  <i style={{ height: `${(size(x) / top) * 100}%` }}>
                    {chart === "gift" ? <u style={{ flexGrow: 1 }} /> : <>{x.skip > 0 && <s style={{ flexGrow: x.skip }} />}{x.scratch > 0 && <u style={{ flexGrow: x.scratch }} />}</>}
                  </i>
                  <span className={i === cur ? "now" : ""}>{i === cur && range !== "all" ? (range === "1" ? hourName(cur) : "Today") : range !== "7" && range !== "all" && Math.abs(i - cur) < 3 ? "" : x.label}</span>
                </button>
              ))}
              {Array.from({ length: side.after }, (_, i) => <div key={`a${i}`}><span>{range === "1" && i < 2 ? "" : aheadLabel(i)}</span></div>)}
            </div>
            </div>
            {chart === "scratch" && <div className="rw-key"><span><u /> Scratched</span><span><s /> Skipped</span></div>}
          </section>

          <div className="rw-cards">
            <section className="fr-sec pg-card">
              <h2>Where they found us</h2>
              <p>{answered.length} of {plural(c.s.length, "person").replace("persons", "people")} who scratched picked an answer</p>
              <ul className="pg-bars">
                {answers.map((x) => <li key={x.k}><span>{x.k}</span><i><u style={{ width: `${(x.n / answers[0].n) * 100}%` }} /></i><b>{num(x.n)}</b><small>{x.ord} ordered</small></li>)}
              </ul>
            </section>
            <section className="fr-sec pg-card">
              <h2>Site they came from</h2>
              <p>Scratched and skipped, read from the browser</p>
              <ul className="pg-bars">
                {sites.map((x) => <li key={x.k}><span>{x.k}</span><i><u style={{ width: `${(x.n / sites[0].n) * 100}%` }} /></i><b>{num(x.n)}</b><small>{pct(x.on, x.n)}% scratched</small></li>)}
              </ul>
            </section>
            <section className="fr-sec pg-card">
              <h2>Ordered afterwards</h2>
              <p>People who skip leave no number, so they can&apos;t be counted</p>
              <ul className="pg-bars">
                {[["Scratched", c.s], ["2 gifts", c.two]].map(([l, rows]) => (
                  <li key={l}><span>{l}</span><i>{orderedOf(rows) > 0 && <u style={{ width: `${pct(orderedOf(rows), rows.length)}%` }} />}</i><b>{pct(orderedOf(rows), rows.length)}%</b><small>{num(orderedOf(rows))} ordered</small></li>
                ))}
              </ul>
            </section>
          </div>

          <div className="pg-bar">
            <div className="pg-seg" role="group" aria-label="Which people">
              {KINDS.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => pick(setKind)(k)}>{l} <span>{num(found.reduce((n, e) => n + (isKind(e, k) ? 1 : 0), 0))}</span></button>)}
            </div>
            <label className="pg-find"><Search size={16} /><input type="search" aria-label="Search the log" placeholder="Name, phone or order" value={q} onChange={(e) => pick(setQ)(e.target.value)} /></label>
            <select aria-label="Where they found us" value={src} onChange={(e) => pick(setSrc)(e.target.value)}>
              <option value="">Any source</option>
              {answers.map((x) => <option key={x.k} value={x.k}>{x.k}</option>)}
              {src && src !== "none" && !answers.some((x) => x.k === src) && <option value={src}>{src}</option>}
              <option value="none">No answer</option>
            </select>
          </div>

          {!log.length && <p className="pg-empty">{q || src ? "Nobody matches. Clear the search or the source." : "Nobody in this time yet."}</p>}
          {days.map((x) => (
            <section key={x.d} className="fr-sec">
              <header>
                <h2>{dayName(x.d, dayOf(now))}</h2>
                <p>{[x.scratch && `${num(x.scratch)} scratched`, x.skip && `${num(x.skip)} skipped`, x.gift && plural(x.gift, "gift claim")].filter(Boolean).join(", ")}</p>
              </header>
              <ul className="pg-list">
                {x.rows.map((e, i) => {
                  const Icon = ICON[e.k];
                  const [what, extra] = tell(e);
                  return (
                    <li key={`${e.t}-${e.k}-${e.p || e.dv || i}`} className={`rw-row is-${e.k}`}>
                      <em><Icon size={18} aria-hidden="true" /></em>
                      <div className="rw-who">
                        {e.p ? <button type="button" title="Open in Customer lookup" onClick={() => onOpenCustomer(e.p)}><b>{e.name || e.p}</b><ChevronRight size={15} aria-hidden="true" /></button> : <b>{e.name || "Visitor"}</b>}
                        <small>{[e.name && e.p, e.old ? "Ordered before" : e.p ? "New customer" : e.dv ? `Device ${e.dv}` : "No number"].filter(Boolean).join(" · ")}</small>
                      </div>
                      <div className="rw-what"><b>{what}</b><small>{extra.filter(Boolean).join(" · ")}</small></div>
                      {e.order && <button type="button" className="fr-btn rw-order" onClick={() => onOpenOrder(e.order)}>Ordered{e.took > 60000 ? ` ${span(e.took)} later` : ""} <ChevronRight size={15} aria-hidden="true" /></button>}
                      <div className="rw-when">
                        <b>{e.about ? "About " : ""}{ago(e.t, now)}</b><small>{clock(e.t)}</small>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {more && <button ref={end} type="button" className="fr-btn pg-more" onClick={() => setMax(max + PAGE)}>Show {Math.min(PAGE, log.length - max)} more of {num(log.length - max)}</button>}
          <p className="pg-hint">Scratch answers reach this page a few minutes late, because Google refreshes that sheet on its own schedule. “About” means the gift was claimed around then.</p>
        </>
      )}
    </div>
  );
}
