"use client";
// Users: every customer with orders and wallet, a few numbers about them, and
// the review rewards waiting for a decision.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Copy, ExternalLink, History, Pencil, RefreshCw, Search, Trash2, Wallet } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { GO_PROFILE, GO_STORE } from "@/lib/goLinks";
import { cachedText, invalidateCache } from "@/utils/moCache";
import { computeWalletLedger, walletVoidRef } from "@/utils/walletLedger";
import { Totals } from "./FileReview";
import "./FileReview.css";
import "./Pages.css";

const DAY = 864e5;
const PAGE = 30;
const REMIND_KEY = "mo_wallet_reminded";
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const signed = (n) => `${n < 0 ? "−" : "+"}${inr(Math.abs(n))}`;
const many = (n, w) => `${n.toLocaleString("en-IN")} ${w}${n === 1 ? "" : "s"}`;
const p2 = (n) => String(n).padStart(2, "0");
const stamp = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
const forInput = (d) => (isNaN(d) ? "" : `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`);
const agoText = (t, now) => {
  const m = Math.max(0, Math.floor((now - t) / 60000));
  return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : many(Math.floor(m / 1440), "day") + " ago";
};
const readReminded = () => {
  try {
    return JSON.parse(localStorage.getItem(REMIND_KEY) || "{}") || {};
  } catch {
    return {};
  }
};
const copyText = async (text, msg, showToast) => {
  try {
    await navigator.clipboard.writeText(text);
    showToast(msg, "success");
  } catch {
    showToast("Couldn't copy.", "error");
  }
};

// One record per phone. Orders and money count only orders that went ahead.
function buildUsers(orders, walletMap, { getOrderDate, counts }, now) {
  const map = new Map();
  for (const o of orders) {
    const phone = String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    if (phone.length !== 10) continue;
    let u = map.get(phone);
    if (!u) map.set(phone, (u = { phone, name: "", city: "", orders: 0, off: 0, spent: 0, last: 0, old: 0, oldFrom: Infinity }));
    const t = getOrderDate(o)?.getTime() || 0;
    if (t >= u.last) {
      u.last = t;
      u.name = String(o["Customer Name"] || "").trim() || u.name;
      u.city = String(o["City"] || "").trim() || u.city;
    }
    if (String(o["Order ID"] || "").trim()) {
      if (counts(o["Order Status"])) {
        u.orders += 1;
        u.spent += o.revenue || 0;
      } else u.off += 1;
    }
    const w = parseFloat(o["Wallet"] ?? o["wallet"]); // old wallet column
    if (!isNaN(w)) {
      u.old += w;
      if (w > 0 && t > 0) u.oldFrom = Math.min(u.oldFrom, t);
    }
  }
  return [...map.values()].map((u) => {
    const wm = walletMap[u.phone];
    const wallet = Math.max(0, Math.round(wm ? wm.balance : u.old));
    const from = wm ? wm.firstCreditT : u.oldFrom;
    return { ...u, wallet, avg: u.orders ? Math.round(u.spent / u.orders) : 0, held: wallet > 0 && isFinite(from) ? Math.max(0, Math.floor((now - from) / DAY)) : null };
  });
}

function templates(u) {
  const hi = `Hi${u.name ? ` ${u.name.split(/\s+/)[0]}` : ""}!`;
  if (!u.wallet)
    return [
      { k: "thanks", label: "Thank you", text: `${hi} Thanks for shopping with TheBookX. View your orders & wallet here: ${GO_PROFILE}` },
      { k: "back", label: "Come back", text: `${hi} It's been a while. New titles are in at TheBookX, take a look: ${GO_STORE}` },
    ];
  const bal = inr(u.wallet);
  return [
    { k: "balance", label: "Balance", text: `${hi} You have ${bal} in your TheBookX wallet. Use it on your next order. See your balance & orders here: ${GO_PROFILE}` },
    ...(u.held >= 15 ? [{ k: "nudge", label: "Still unused", text: `${hi} A gentle reminder: your ${bal} TheBookX wallet credit has been waiting for ${u.held} days. Pick your next read and use it at checkout: ${GO_PROFILE}` }] : []),
    { k: "new", label: "New arrivals", text: `${hi} New books just landed on TheBookX. Your ${bal} wallet credit works on any of them: ${GO_STORE}` },
  ];
}

function Message({ u, quiet, remindedAt, now, onSend }) {
  const list = templates(u);
  const [k, setK] = useState(u.held >= 15 ? "nudge" : !u.wallet && quiet ? "back" : list[0].k);
  const pick = list.find((t) => t.k === k) || list[0];
  return (
    <div className="cu-more">
      <div className="pg-chips" role="group" aria-label="Message">
        {list.map((t) => <button key={t.k} type="button" aria-pressed={pick.k === t.k} onClick={() => setK(t.k)}>{t.label}</button>)}
      </div>
      <p className="cu-text">{pick.text}</p>
      <div className="fr-acts">
        <button type="button" className="fr-btn is-main" onClick={() => onSend(pick.text)}><FaWhatsapp size={17} /> Open WhatsApp</button>
        {remindedAt ? <small>Last messaged {agoText(remindedAt, now)}</small> : null}
      </div>
    </div>
  );
}

const write = async (data) => {
  const r = await fetch("/api/order-write", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "append", target: "wallet", data }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(j.error || "write failed");
};

// Wallet entries. A change is written as a "Void" row plus a new row, so the
// sheet keeps the whole record.
function WalletHistory({ u, showToast, onAdjust, onSaved }) {
  const [state, setState] = useState({ s: "loading", list: [] });
  const [edit, setEdit] = useState(null); // { i, mode, amount, reason, date, busy }
  const load = useCallback(async () => {
    setState((x) => ({ ...x, s: "loading" }));
    try {
      const r = await fetch(`/api/wallet?phone=${encodeURIComponent(u.phone)}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      const j = await r.json();
      setState({ s: "ok", list: (Array.isArray(j.entries) ? j.entries : []).map((e) => ({ ...e, date: new Date(e.date) })).sort((a, b) => b.date - a.date) });
      setEdit(null);
    } catch {
      setState((x) => ({ ...x, s: "err" }));
    }
  }, [u.phone]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const save = async (e) => {
    if (edit.busy) return;
    const orig = { ms: +e.date, amount: Number(e.amount) || 0, reason: String(e.reason || "").trim() };
    let fresh = null;
    if (edit.mode === "edit") {
      const amt = Math.round(Number(edit.amount) * 100) / 100;
      const at = edit.date ? new Date(edit.date) : e.date;
      const reason = String(edit.reason || "").trim();
      if (!Number.isFinite(amt) || !amt) return showToast("Enter an amount. Use a minus sign to take money off.", "error");
      if (isNaN(at)) return showToast("Pick a valid date.", "error");
      if (amt === orig.amount && reason === orig.reason && Math.abs(+at - orig.ms) < 60000) return setEdit(null);
      const type = amt > 0 ? "Credit" : "Debit";
      fresh = { Timestamp: stamp(at), "Phone Number": u.phone, Amount: String(amt), Type: type, Reason: reason || type, "Order ID": String(e.orderId || "") };
    }
    setEdit({ ...edit, busy: true });
    const what = `${orig.amount >= 0 ? "+" : "−"}₹${Math.abs(orig.amount)} on ${e.date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;
    let voided = false;
    try {
      await write({ Timestamp: stamp(new Date()), "Phone Number": u.phone, Amount: "0", Type: "Void", Reason: `${fresh ? "Edited" : "Removed"} entry ${what}${orig.reason ? ` (${orig.reason})` : ""}`, "Order ID": walletVoidRef(orig) });
      voided = true;
      if (fresh) await write(fresh);
      setState((x) => {
        const list = x.list.filter((y) => y !== e);
        if (fresh) list.push({ date: new Date(edit.date || e.date), amount: Number(fresh.Amount), type: fresh.Type.toLowerCase(), reason: fresh.Reason, orderId: fresh["Order ID"] });
        return { ...x, list: list.sort((a, b) => b.date - a.date) };
      });
      setEdit(null);
      showToast(fresh ? "Wallet entry updated" : "Wallet entry removed", "success");
      setTimeout(() => {
        load();
        onSaved();
      }, 2500);
    } catch {
      // The old entry is already cancelled: retrying would cancel it twice.
      if (voided) {
        showToast(`The old entry was removed, but the new one (${inr(fresh.Amount)}) wasn't saved. Add it with Add or deduct.`, "error");
        load();
        onSaved();
      } else {
        setEdit((x) => x && { ...x, busy: false });
        showToast("Couldn't save to the Wallet sheet. Try again.", "error");
      }
    }
    return undefined;
  };
  const led = state.s === "ok" ? computeWalletLedger(state.list) : null;
  return (
    <div className="cu-more">
      <div className="cu-bal">
        <span>{led ? <>Can use now <b>{inr(led.balance)}</b>{led.expiredTotal > 0 && ` · ${inr(led.expiredTotal)} expired`}</> : state.s === "err" ? "Couldn't read the wallet." : "Reading the wallet…"}</span>
        <button type="button" className="fr-btn" onClick={onAdjust}><Wallet size={16} /> Add or deduct</button>
        <button type="button" className="fr-btn is-quiet" disabled={state.s === "loading"} onClick={load}><RefreshCw size={16} className={state.s === "loading" ? "mo-spin" : ""} /> Refresh</button>
      </div>
      {state.s === "ok" && !state.list.length && <p className="pg-hint">No wallet entries yet.</p>}
      <ul className="cu-hist">
        {state.list.map((e, i) => (
          <li key={`${+e.date}|${e.amount}|${i}`}>
            <div className="cu-entry">
              <b className={e.amount < 0 ? "is-minus" : "is-plus"}>{e.amount ? signed(e.amount) : "₹0"}</b>
              <span>{e.reason || e.type || "Entry"}
                <small>{[isNaN(e.date) ? "No date" : e.date.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }), e.orderId, e.locked ? "Locked" : e.pending ? "Pending" : ""].filter(Boolean).join(" · ")}</small>
              </span>
              <button type="button" aria-label="Edit this entry" title="Edit" onClick={() => setEdit({ i, mode: "edit", amount: String(e.amount), reason: e.reason || "", date: forInput(e.date) })}><Pencil size={16} /></button>
              <button type="button" aria-label="Remove this entry" title="Remove" onClick={() => setEdit({ i, mode: "delete" })}><Trash2 size={16} /></button>
            </div>
            {edit?.i === i && (
              <div className="cu-edit">
                {edit.mode === "delete" ? (
                  <p>Remove this entry? The balance changes, and the sheet keeps a record.</p>
                ) : (
                  <>
                    <label className="pg-field"><span>Amount, minus to deduct</span><input type="number" inputMode="decimal" value={edit.amount} onChange={(x) => setEdit({ ...edit, amount: x.target.value })} /></label>
                    <label className="pg-field"><span>Date and time</span><input type="datetime-local" value={edit.date} onChange={(x) => setEdit({ ...edit, date: x.target.value })} /></label>
                    <label className="pg-field"><span>Reason</span><input value={edit.reason} onChange={(x) => setEdit({ ...edit, reason: x.target.value })} /></label>
                  </>
                )}
                <div className="fr-acts">
                  <button type="button" className={`fr-btn ${edit.mode === "delete" ? "is-bad" : "is-main"}`} disabled={edit.busy} onClick={() => save(e)}>{edit.busy ? "Saving…" : edit.mode === "delete" ? "Remove entry" : "Save entry"}</button>
                  <button type="button" className="fr-btn is-quiet" disabled={edit.busy} onClick={() => setEdit(null)}>Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const WHO = [["all", "Everyone"], ["repeat", "Repeat"], ["wallet", "With wallet"], ["quiet", "Not back in 60 days"]];
const WALLET = [["0", "Any balance"], ["m50", "Over ₹50"], ["h15", "Unused 15+ days"], ["h30", "Unused 30+ days"], ["h45", "Unused 45+ days"]];

function People({ users, now, openWallet, openWhatsApp, onWalletSaved, showToast }) {
  const [q, setQ] = useState("");
  const [who, setWho] = useState("all");
  const [wal, setWal] = useState("0");
  const [sort, setSort] = useState("recent");
  const [max, setMax] = useState(PAGE);
  const [open, setOpen] = useState(null); // "msg:phone" | "hist:phone"
  const [reminded, setReminded] = useState(readReminded);
  const term = useDeferredValue(q);
  const quiet = useCallback((u) => u.orders > 0 && u.last > 0 && now - u.last > 60 * DAY, [now]);
  const count = useMemo(() => ({ all: users.length, repeat: users.filter((u) => u.orders > 1).length, wallet: users.filter((u) => u.wallet > 0).length, quiet: users.filter(quiet).length }), [users, quiet]);
  const list = useMemo(() => {
    const t = term.trim().toLowerCase();
    const digits = t.replace(/\D/g, "").slice(-10);
    const n = Number(wal.slice(1));
    return users
      .filter((u) => who === "all" || (who === "repeat" ? u.orders > 1 : who === "quiet" ? quiet(u) : u.wallet > 0 && (wal[0] === "m" ? u.wallet > n : wal[0] === "h" ? (u.held || 0) >= n : true)))
      .filter((u) => !t || `${u.name} ${u.city}`.toLowerCase().includes(t) || (digits && u.phone.includes(digits)))
      .sort((a, b) => (sort === "spent" ? b.spent - a.spent : sort === "walletDesc" ? b.wallet - a.wallet : sort === "walletAsc" ? a.wallet - b.wallet : b.last - a.last));
  }, [users, term, who, wal, sort, quiet]);
  const set = (f) => (v) => {
    f(v);
    setMax(PAGE);
    setOpen(null);
  };
  const flip = (k) => setOpen(open === k ? null : k);
  const send = (u, text) => {
    openWhatsApp(u.phone, text);
    const next = { ...readReminded(), [u.phone]: Date.now() };
    try {
      localStorage.setItem(REMIND_KEY, JSON.stringify(next));
    } catch {}
    setReminded(next);
    setOpen(null);
  };
  const newNum = q.replace(/\D/g, "").length >= 10 ? q.replace(/\D/g, "").slice(-10) : "";
  return (
    <>
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Which customers">
          {WHO.map(([k, l]) => <button key={k} type="button" aria-pressed={who === k} onClick={() => set(setWho)(k)}>{l} <span>{count[k].toLocaleString("en-IN")}</span></button>)}
        </div>
        <label className="pg-find"><Search size={16} /><input type="search" aria-label="Search customers" placeholder="Name, phone or city" value={q} onChange={(e) => set(setQ)(e.target.value)} /></label>
        {who === "wallet" && <select aria-label="Wallet filter" value={wal} onChange={(e) => set(setWal)(e.target.value)}>{WALLET.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        <select aria-label="Sort customers" value={sort} onChange={(e) => set(setSort)(e.target.value)}>
          <option value="recent">Latest order first</option>
          <option value="spent">Spent the most</option>
          <option value="walletDesc">Wallet, high to low</option>
          <option value="walletAsc">Wallet, low to high</option>
        </select>
        {list.length > 0 && (q || who !== "all") && <button type="button" className="fr-btn" onClick={() => copyText(list.map((u) => `+91${u.phone}`).join("\n"), `${many(list.length, "number")} copied`, showToast)}><Copy size={16} /> Copy {many(list.length, "number")}</button>}
      </div>
      {list.length === 0 ? (
        <div className="pg-empty">
          <p>{newNum ? `+91 ${newNum} hasn't ordered yet.` : "No customers match. Type a full 10-digit number to credit someone new."}</p>
          {newNum && <button type="button" className="fr-btn is-main" onClick={() => openWallet({ phone: newNum, name: "New customer", wallet: 0, isNew: true })}><Wallet size={16} /> Credit their wallet</button>}
        </div>
      ) : (
        <ul className="fr-sec pg-list">
          {list.slice(0, max).map((u) => (
            <li key={u.phone} className="cu">
              <div className="cu-row">
                <div className="cu-who"><b>{u.name || "No name"}</b><small>{[u.phone, u.city].filter(Boolean).join(" · ")}</small></div>
                <div className="cu-buy"><b>{many(u.orders, "order")}{u.orders > 0 && ` · ${inr(u.spent)}`}</b>
                  <small>{[u.last && `Last ${new Date(u.last).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(now - u.last > 300 * DAY ? { year: "numeric" } : {}) })}`, u.orders > 1 && `avg ${inr(u.avg)}`, u.off > 0 && `${u.off} cancelled`].filter(Boolean).join(" · ")}</small>
                </div>
                <div className="cu-wal">{u.wallet > 0 && <><b>{inr(u.wallet)} in wallet</b>{u.held != null && <small className={u.held >= 45 ? "is-late" : ""}>unused {many(u.held, "day")}</small>}</>}</div>
                <div className="cu-acts">
                  <button type="button" className="fr-btn" aria-expanded={open === `msg:${u.phone}`} onClick={() => flip(`msg:${u.phone}`)}><FaWhatsapp size={16} /> Message</button>
                  <button type="button" className="fr-btn" aria-label={`Wallet of ${u.name || u.phone}`} aria-expanded={open === `hist:${u.phone}`} onClick={() => flip(`hist:${u.phone}`)}><History size={16} /> Wallet</button>
                </div>
              </div>
              {open === `msg:${u.phone}` && <Message u={u} quiet={quiet(u)} remindedAt={reminded[u.phone]} now={now} onSend={(t) => send(u, t)} />}
              {open === `hist:${u.phone}` && <WalletHistory u={u} showToast={showToast} onAdjust={() => openWallet(u)} onSaved={onWalletSaved} />}
            </li>
          ))}
        </ul>
      )}
      {list.length > max && <button type="button" className="fr-btn pg-more" onClick={() => setMax(max + PAGE)}>Show {Math.min(PAGE, list.length - max)} more of {(list.length - max).toLocaleString("en-IN")}</button>}
    </>
  );
}

function Stats({ users }) {
  const s = useMemo(() => {
    const buy = users.filter((u) => u.orders > 0);
    const sum = (l, k) => l.reduce((t, u) => t + u[k], 0);
    const rep = buy.filter((u) => u.orders > 1);
    const steps = [["1 order", (n) => n === 1], ["2 orders", (n) => n === 2], ["3 orders", (n) => n === 3], ["4 or more", (n) => n > 3]].map(([label, f]) => {
      const l = buy.filter((u) => f(u.orders));
      return { label, n: l.length, spent: sum(l, "spent") };
    });
    const hold = users.filter((u) => u.wallet > 0);
    return { buy, rep, steps, hold, walletTotal: sum(hold, "wallet"), spent: sum(buy, "spent"), avg: sum(buy, "orders") ? sum(buy, "spent") / sum(buy, "orders") : 0, repAvg: sum(rep, "orders") ? sum(rep, "spent") / sum(rep, "orders") : 0, repSpent: sum(rep, "spent"), top: [...buy].sort((a, b) => b.spent - a.spent).slice(0, 10) };
  }, [users]);
  const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const big = Math.max(1, ...s.steps.map((x) => x.n));
  return (
    <>
      <Totals items={[
        { l: "Customers", v: s.buy.length.toLocaleString("en-IN") },
        { l: "Bought again", v: `${s.rep.length} · ${pc(s.rep.length, s.buy.length)}%` },
        { l: "Average order, repeat", v: inr(s.repAvg) },
        { l: "Average order, everyone", v: inr(s.avg) },
        { l: `Wallet money you owe ${many(s.hold.length, "person").replace("persons", "people")}`, v: inr(s.walletTotal) },
      ]} />
      <div className="pg-two is-even">
        <section className="fr-sec pg-card">
          <h2>How often they buy</h2>
          <p>Repeat customers brought in {pc(s.repSpent, s.spent)}% of your sales.</p>
          <ul className="pg-bars">{s.steps.map((x) => <li key={x.label}><span>{x.label}</span><i><u style={{ width: `${(x.n / big) * 100}%` }} /></i><b>{x.n.toLocaleString("en-IN")}</b><small>{inr(x.spent)}</small></li>)}</ul>
        </section>
        <section className="fr-sec pg-card">
          <h2>Spent the most</h2>
          <ol className="cu-top">{s.top.map((u) => <li key={u.phone}><span><b>{u.name || u.phone}</b><small>{many(u.orders, "order")}{u.city && ` · ${u.city}`}</small></span><b>{inr(u.spent)}</b></li>)}</ol>
        </section>
      </div>
    </>
  );
}

const AMOUNTS = [50, 100, 150, 200];
const REVIEW_TABS = [["pending", "Waiting"], ["approved", "Approved"], ["rejected", "Rejected"]];
function Reviews({ reasons, showToast, onWalletSaved }) {
  const [subs, setSubs] = useState(null);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [tab, setTab] = useState("pending");
  const load = useCallback(async (fresh) => {
    try {
      if (fresh) invalidateCache("reviews");
      const j = JSON.parse((await cachedText("reviews", "/api/reviews?all=1", { force: fresh === true })).text);
      setSubs(Array.isArray(j.submissions) ? j.submissions : []);
      setDrafts({});
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);
  const st = (s) => (["approved", "rejected"].includes(String(s.status).toLowerCase()) ? String(s.status).toLowerCase() : "pending");
  const save = async (s, d, status) => {
    setBusy(s.subId);
    try {
      const r = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "update", subId: s.subId, phone: s.phone, status, amount: d.amount, note: d.note }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.success === false) throw new Error();
      showToast(j.credited ? `${inr(d.amount)} credited to ${s.phone}` : "Review saved", "success");
      load(true);
      if (j.credited) onWalletSaved();
    } catch {
      showToast("Couldn't save the review. Try again.", "error");
    } finally {
      setBusy("");
    }
  };
  const list = (subs || []).filter((s) => st(s) === tab);
  return (
    <>
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Which reviews">
          {REVIEW_TABS.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{l} <span>{(subs || []).filter((s) => st(s) === k).length}</span></button>)}
        </div>
        <button type="button" className="fr-btn" onClick={() => load(true)}><RefreshCw size={16} /> Refresh</button>
      </div>
      {failed && <p className="pg-empty is-bad">Couldn&apos;t load the reviews. Tap Refresh to try again.</p>}
      {!subs && !failed && <div className="fr-sec pg-skel" aria-label="Loading reviews">{[0, 1, 2].map((i) => <i key={i} />)}</div>}
      {subs && !list.length && !failed && <p className="pg-empty">{tab === "pending" ? "No reviews waiting for you." : "Nothing here yet."}</p>}
      {list.length > 0 && (
        <ul className="fr-sec pg-list">
          {list.map((s) => {
            const d = { amount: s.amount || "", note: s.note || "", ...drafts[s.subId] };
            const set = (x) => setDrafts({ ...drafts, [s.subId]: { ...drafts[s.subId], ...x } });
            const wait = busy === s.subId;
            return (
              <li key={s.subId} className="rv">
                <div className="rv-who"><b>{s.phone}</b><small>{s.platform || "Review"}</small>
                  <a className="fr-btn" href={s.link} target="_blank" rel="noopener noreferrer">See the post <ExternalLink size={15} /></a>
                </div>
                <div className="rv-set">
                  <fieldset className="pg-field"><legend>Reward</legend>
                    <div className="pg-chips">
                      {AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={Number(d.amount) === a} onClick={() => set({ amount: a })}>₹{a}</button>)}
                      <input inputMode="numeric" aria-label="Another amount" placeholder="Other ₹" value={AMOUNTS.includes(Number(d.amount)) ? "" : d.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d]/g, "") })} />
                    </div>
                  </fieldset>
                  <label className="pg-field"><span>Note the customer sees <em>optional</em></span><input list="rv-reasons" value={d.note} onChange={(e) => set({ note: e.target.value })} /></label>
                  <div className="fr-acts">
                    {tab === "approved" ? (
                      <button type="button" className="fr-btn is-main" disabled={wait} onClick={() => save(s, d, "approved")}>{wait ? "Saving…" : "Save changes"}</button>
                    ) : (
                      <button type="button" className="fr-btn is-main" disabled={wait || !(Number(d.amount) > 0)} onClick={() => save(s, d, "approved")}>{wait ? "Saving…" : Number(d.amount) > 0 ? `Approve and credit ${inr(d.amount)}` : "Pick a reward to approve"}</button>
                    )}
                    {tab !== "rejected" && <button type="button" className="fr-btn is-bad" disabled={wait} onClick={() => save(s, d, "rejected")}>Reject</button>}
                    {tab !== "pending" && <button type="button" className="fr-btn is-quiet" disabled={wait} onClick={() => save(s, d, "pending")}>Back to Waiting</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <datalist id="rv-reasons">{reasons.map((r) => <option key={r} value={r} />)}</datalist>
    </>
  );
}

export default function CustomersPanel({ orders, walletMap, sub, onSub, reviewReasons, getOrderDate, counts, ...rest }) {
  const [now] = useState(() => Date.now());
  const users = useMemo(() => buildUsers(orders, walletMap, { getOrderDate, counts }, now), [orders, walletMap, getOrderDate, counts, now]);
  return (
    <div className="fr">
      <div className="pg-seg is-tabs" role="tablist" aria-label="Users">
        {[["customers", "Customers"], ["stats", "Numbers"], ["reviews", "Review rewards"]].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={sub === k} onClick={() => onSub(k)}>{l}</button>)}
      </div>
      {sub === "stats" ? <Stats users={users} /> : sub === "reviews" ? <Reviews reasons={reviewReasons} showToast={rest.showToast} onWalletSaved={rest.onWalletSaved} /> : <People users={users} now={now} {...rest} />}
    </div>
  );
}
