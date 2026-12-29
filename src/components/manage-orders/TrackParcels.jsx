"use client";
// Track orders: the parcels pasted on this device. New ones on top with their
// full card; the ones already dealt with (message sent or status saved) sit in
// their own short list below, with what was done and when.
import { useMemo, useRef, useState } from "react";
import {
  Check, CheckSquare, ChevronDown, Copy, ExternalLink, Mail, RefreshCw, RotateCcw, Search, Star, Trash2, Wallet, X,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import BookCoverImg from "@/components/BookCoverImg";
import "./Track.css";

const up = (v) => String(v || "").trim().toUpperCase();
const isCod = (r) => /cash|cod/i.test(r["Payment Type"] || "");
const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const timeOf = (t) => new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const dayOf = (t) => {
  if (!t) return "Earlier";
  const d = new Date(t);
  const y = new Date();
  if (d.toDateString() === y.toDateString()) return "Today";
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};

// The same inside a sentence: "added today", "added Sat, 26 Dec".
const midDay = (t) => dayOf(t).replace(/^(Today|Yesterday|Earlier)$/, (w) => w.toLowerCase());

// The message that fits the parcel's status, so nobody has to pick it.
const fits = (status) =>
  /deliver/i.test(status) && !/out\s*for/i.test(status) ? "delivered"
  : /money received/i.test(status) ? "delivered"
  : /out\s*for/i.test(status) ? "ofd"
  : /hold/i.test(status) ? "collect"
  : /transit/i.test(status) ? "transit"
  : /shipped/i.test(status) && !/getting/i.test(status) ? "shipped"
  : /getting|process/i.test(status) ? "about"
  : "ofd";

const atDoor = (r) => {
  const adv = /^\s*yes/i.test(String(r["Advance Paid"] || "")) ? num(r["Advance Amount"]) || 99 : 0;
  if (!isCod(r) && !adv) return { due: 0, adv };
  return { due: num(r["COD Collectible"]) || Math.max(0, (num(r["Total Amount"]) || num(r.amount)) - adv), adv };
};

function byDay(rows, at) {
  const out = [];
  rows.forEach((r) => {
    const label = dayOf(r[at]);
    const last = out[out.length - 1];
    if (last?.label === label) last.rows.push(r);
    else out.push({ label, rows: [r] });
  });
  return out;
}

function Parcel({ r, status, staged, live, api, checked, selecting, flash, open, children }) {
  const key = String(r["Shipping ID"]);
  const oid = r["Order ID"] || "";
  const phone = String(r["Phone Number"] || "").replace(/\D/g, "").slice(-10);
  const [waPick, setWaPick] = useState("");
  const [mailPick, setMailPick] = useState("");
  const wa = waPick || fits(status);
  const mails = r["Email"] ? api.emailTemplates(r) : [];
  const mail = mails.some((t) => t.key === mailPick) ? mailPick : mails.some((t) => t.key === fits(status)) ? fits(status) : mails[0]?.key;
  const mailedAt = mail ? api.emailSentAt(r, mail) : 0;
  const money = atDoor(r);
  const books = Array.isArray(r.parsedBooks) ? r.parsedBooks : [];
  const now = { ...r, "Order Status": status };

  return (
    <article id={open ? undefined : `trk-${up(key)}`} className={`tk-card${checked ? " is-picked" : ""}${flash ? " is-flash" : ""}${open ? " is-inner" : ""}`}>
      {!open && (
        <header className="tk-head">
          {selecting && (
            <button type="button" className={`odc-check${checked ? " on" : ""}`} aria-pressed={checked} aria-label={`Select ${r["Customer Name"] || key}`} onClick={() => api.toggle(key)}>
              {checked && <Check size={15} strokeWidth={3} />}
            </button>
          )}
          <div className="tk-who">
            <b>{r["Customer Name"] || "No name"}</b>
            <span>{[r.city, r.dateLabel && `ordered ${r.dateLabel.replace(` ${new Date().getFullYear()}`, "")}`].filter(Boolean).join(" · ")}</span>
          </div>
          <button type="button" className="tk-x" aria-label={`Remove ${key} from this list`} title="Remove from this list" onClick={() => api.remove(key)}>
            <X size={17} />
          </button>
        </header>
      )}

      <div className="tk-ids">
        <button type="button" onClick={() => api.track(key)} title="Copy the ID and open India Post tracking">
          <Copy size={14} /> {key} <ExternalLink size={13} />
        </button>
        {oid && phone ? (
          <a href={`${window.location.origin}/profile/${phone}/orders/${encodeURIComponent(oid)}`} target="_blank" rel="noopener noreferrer" title="Open the customer's order page">
            #{oid.slice(-6)} <ExternalLink size={13} />
          </a>
        ) : null}
      </div>

      {books.length > 0 ? (
        <div className="tk-books">
          <span className="tk-covers">
            {books.slice(0, 4).map((b, i) => (
              <button key={i} type="button" aria-label={`See the cover of ${b.name}`} onClick={() => api.view(b.name)}>
                <BookCoverImg src={api.bookImage(b.name)} name={b.name} thumb />
              </button>
            ))}
          </span>
          <span className="tk-titles">
            {books.slice(0, 2).map((b) => b.name).join(", ")}
            {books.length > 2 ? ` +${books.length - 2} more` : ""}
          </span>
        </div>
      ) : r.booksList ? (
        <p className="tk-titles">{r.booksList}</p>
      ) : null}

      <div className={`tk-pay${money.due ? " is-due" : ""}`}>
        {money.due ? <><b>{inr(money.due)}</b> to collect at the door{money.adv ? `, ${inr(money.adv)} advance paid` : ""}</> : <><Check size={15} /> Paid online, nothing to collect</>}
      </div>
      {live && <p className="tk-live">India Post: {live}</p>}
      {api.reviewRow(now)}

      <div className="tk-do">
        <label className="tk-f">
          <span>Status{staged ? <em>not saved yet</em> : null}</span>
          <span className="odc-status tk-status" style={{ "--st": api.statusColor(status) }}>
            <i aria-hidden="true" />
            <select value={status} onChange={(e) => api.setStatus(key, e.target.value)}>
              {!api.statuses.includes(status) && <option value={status}>{status}</option>}
              {api.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <ChevronDown size={14} />
          </span>
        </label>
        <div className="tk-f">
          <span>WhatsApp</span>
          <div className="tk-send">
            <select aria-label="WhatsApp message" value={wa} onChange={(e) => setWaPick(e.target.value)}>
              {api.waTemplates.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
            <button type="button" className="is-wa" onClick={() => api.sendWa(now, wa)}>
              <FaWhatsapp size={17} /> Send
            </button>
          </div>
        </div>
        {r["Email"] ? (
          <div className="tk-f">
            <span title={r["Email"]}>Email {r["Email"]}</span>
            <div className="tk-send">
              <select aria-label="Email" value={mail} onChange={(e) => setMailPick(e.target.value)}>
                {mails.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
              <button type="button" disabled={!!mailedAt || api.emailing} onClick={() => api.sendEmail(r, mail)}>
                {mailedAt ? <><Check size={16} /> Sent</> : <><Mail size={16} /> Send</>}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <footer className="tk-foot">
        {books.length > 0 && (
          <button type="button" onClick={() => api.refund(r)}><Wallet size={15} /> Refund missing books</button>
        )}
        {children}
      </footer>
    </article>
  );
}

function DoneRow({ r, status, staged, live, api, checked, selecting, flash, reviews }) {
  const [open, setOpen] = useState(false);
  const key = String(r["Shipping ID"]);
  const acts = [...(r.acts || [])].reverse();
  const now = { ...r, "Order Status": status };
  // Delivered and saved: the review link is one tap away.
  const ask = staged ? null : api.review(now);
  return (
    <li id={`trk-${up(key)}`} className={`tk-row${open ? " is-open" : ""}${checked ? " is-picked" : ""}${flash ? " is-flash" : ""}`}>
      <div className="tk-row-top">
        {selecting && (
          <button type="button" className={`odc-check${checked ? " on" : ""}`} aria-pressed={checked} aria-label={`Select ${r["Customer Name"] || key}`} onClick={() => api.toggle(key)}>
            {checked && <Check size={15} strokeWidth={3} />}
          </button>
        )}
        <button type="button" className="tk-row-main" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="tk-row-who">
            <b>{r["Customer Name"] || "No name"}</b>
            <small>{key}{r.city ? ` · ${r.city}` : ""}</small>
          </span>
          <span className="tk-row-did">
            {acts.length ? (
              <>
                <span>{acts[0].l}</span>
                <small>{timeOf(acts[0].at)}{acts.length > 1 ? ` · ${acts.length - 1} more` : ""}</small>
              </>
            ) : (
              <small>{r.addedAt ? `Added ${midDay(r.addedAt)}` : "From before"}</small>
            )}
          </span>
          <span className="tk-pill" style={{ "--st": api.statusColor(status) }}><i />{status}</span>
          <ChevronDown size={17} className="tk-caret" />
        </button>
        {ask && !open && (
          ask.at ? (
            <span className="tk-asked"><Check size={15} /> Asked {new Date(ask.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
          ) : ask.ready ? (
            <button type="button" className="tk-ask" title="Send the Trustpilot review link on WhatsApp" onClick={() => api.sendWa(now, "trustpilot")}>
              <Star size={16} /> Ask for review
            </button>
          ) : (
            <span className="tk-asked">{ask.why}</span>
          )
        )}
        {reviews && (!ask || open) && <span className="tk-asked" />}
      </div>
      {open && (
        <>
          {acts.length > 1 && (
            <ul className="tk-log">{acts.map((a, i) => <li key={i}><Check size={14} /> {a.l} <small>{dayOf(a.at)}, {timeOf(a.at)}</small></li>)}</ul>
          )}
          <Parcel r={r} status={status} staged={staged} live={live} api={api} open>
            <button type="button" onClick={() => api.reopen(key)}><RotateCcw size={15} /> Move back to New</button>
            <button type="button" onClick={() => api.remove(key)}><Trash2 size={15} /> Remove</button>
          </Parcel>
        </>
      )}
    </li>
  );
}

// What the last paste did, with the IDs that matched no order ready to copy.
export function PasteResult({ summary, failed, onCopy }) {
  if (!summary) return null;
  const bits = [
    summary.attached > 0 && `${summary.attached} linked to an order and saved`,
    summary.dup > 0 && `${summary.dup} already on the list`,
    summary.cancelled?.length > 0 && `${summary.cancelled.length} left out, order cancelled or refunded (${summary.cancelled.slice(0, 3).join(", ")}${summary.cancelled.length > 3 ? "…" : ""})`,
  ].filter(Boolean);
  return (
    <div className="tk-result" role="status">
      <p><Check size={17} /> <b>{summary.added} added</b>{bits.length ? ` · ${bits.join(" · ")}` : ""}</p>
      {failed.length > 0 && (
        <details className="tk-miss" open={failed.length <= 12}>
          <summary>{failed.length === 1 ? "1 ID has" : `${failed.length} IDs have`} no order</summary>
          <p>{failed.map((id) => <span key={id}>{id}</span>)}</p>
          <button type="button" className="tk-btn" onClick={() => onCopy(failed)}><Copy size={15} /> Copy {failed.length === 1 ? "it" : "them"}</button>
        </details>
      )}
    </div>
  );
}

export default function TrackParcels({ rows, orders, drafts, flash, selecting, picked, pushing, mailing, emailKey, onEmailKey, api }) {
  const doneRef = useRef(null);
  const [q, setQ] = useState("");
  const [doneOpen, setDoneOpen] = useState(true);
  const [more, setMore] = useState({ fresh: 24, done: 20 });

  const byId = useMemo(() => {
    const want = new Set(rows.map((r) => String(r["Order ID"])));
    const m = new Map();
    orders.forEach((o) => {
      const id = String(o["Order ID"]);
      if (want.has(id)) m.set(id, o);
    });
    return m;
  }, [rows, orders]);

  const { fresh, done } = useMemo(() => {
    const t = q.trim().toLowerCase();
    const hit = t
      ? rows.filter((r) => [r["Customer Name"], r["Shipping ID"], r["Order ID"], r["Phone Number"], r.city].some((v) => String(v || "").toLowerCase().includes(t)))
      : rows;
    return {
      fresh: hit.filter((r) => !r.doneAt).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)),
      done: hit.filter((r) => r.doneAt).sort((a, b) => b.doneAt - a.doneAt),
    };
  }, [rows, q]);

  const staged = Object.keys(drafts).length;
  const flashed = (r) => flash.includes(up(r["Shipping ID"]));
  const showAll = flash.length > 0;
  const keyOf = (r) => String(r["Shipping ID"]);
  const draftOf = (r) => drafts[keyOf(r)];
  // The sheet writes some statuses with other capitals than the list has.
  const canon = (v) => api.statuses.find((x) => x.toLowerCase() === String(v).trim().toLowerCase()) || v;
  const props = (r) => {
    const o = byId.get(String(r["Order ID"]));
    return {
      r,
      api,
      selecting,
      staged: !!draftOf(r),
      status: canon(draftOf(r) || o?.["Order Status"] || r.status || "Processing"),
      live: String(o?.["Tracking detail"] || "").split("||")[0].trim(),
      checked: picked.some((k) => up(k) === up(keyOf(r))),
      flash: flashed(r),
    };
  };
  const freshShown = showAll ? fresh : fresh.slice(0, more.fresh);
  const doneShown = showAll ? done : done.slice(0, more.done);
  const isOpen = doneOpen || done.some(flashed) || !!q;
  const mailable = fresh.filter((r) => String(r["Email"] || "").trim() && !api.emailSentAt(r, emailKey));
  const sets = [
    ["New", fresh], ["Out for delivery", fresh.filter((r) => /out\s*for\s*deliver/i.test(props(r).status))], ["COD", fresh.filter(isCod)], ["Prepaid", fresh.filter((r) => !isCod(r))], ["Actioned", done],
  ].map(([l, list]) => ({ l, ids: list.map(keyOf) }));
  // Delivered and not asked for a Trustpilot review yet, one per customer.
  const reviewKeys = (() => {
    const seen = new Set();
    return done.filter((r) => {
      const p = props(r);
      const a = p.staged ? null : api.review({ ...r, "Order Status": p.status });
      if (!a?.ready || seen.has(a.phone)) return false;
      seen.add(a.phone);
      return true;
    }).map(keyOf);
  })();
  // Keeps the columns of the list in line when some rows have the button.
  const anyDelivered = done.some((r) => api.review({ ...r, "Order Status": props(r).status }));
  const same = (ids) => ids.length > 0 && ids.length === picked.length && ids.every((id) => picked.includes(id));

  return (
    <div className="tk">
      <div className="tk-bar">
        {rows.length > 6 && (
          <label className="tk-search">
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID, city" aria-label="Search these parcels" />
          </label>
        )}
        <button type="button" className={`tk-btn${selecting ? " on" : ""}`} onClick={api.toggleSelecting}>
          <CheckSquare size={16} /> {selecting ? "Done" : "Select"}
        </button>
        <button type="button" className="tk-btn is-quiet" aria-label="Clear all" onClick={api.clearAll}><Trash2 size={16} /> <span>Clear all</span></button>
      </div>
      {selecting && (
        <div className="tk-sets" role="group" aria-label="Quick select">
          {sets.map((s) => (
            <button key={s.l} type="button" className={same(s.ids) ? "on" : ""} disabled={!s.ids.length} onClick={() => api.pick(same(s.ids) ? [] : s.ids)}>
              {s.l} <b>{s.ids.length}</b>
            </button>
          ))}
        </div>
      )}

      {staged > 0 && (
        <div className="tk-save" role="status">
          <span><RefreshCw size={17} /> <b>{plural(staged, "status change")}</b> not saved yet</span>
          <button type="button" className="tk-btn is-quiet" disabled={pushing} onClick={api.discard}>Discard</button>
          <button type="button" className="tk-btn is-main" disabled={pushing} onClick={api.push}>{pushing ? "Saving…" : `Save ${staged}`}</button>
        </div>
      )}

      <section className="tk-sec">
        <header className="tk-sec-h">
          <h2>New <b>{fresh.length}</b></h2>
          {fresh.length > 3 && done.length > 0 && (
            <button type="button" className="tk-jump" onClick={() => doneRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              {done.length} actioned <ChevronDown size={16} />
            </button>
          )}
          <p>{fresh.length ? "Send an update or save a status and it moves to Already actioned." : q ? "No new parcel matches." : "All caught up. Paste more tracking IDs to add parcels here."}</p>
        </header>
        {fresh.length > 1 && !selecting && (
          <div className="tk-all">
            <button type="button" className="tk-btn" onClick={() => api.messageAll(fresh.map(keyOf))}><FaWhatsapp size={17} /> WhatsApp all {fresh.length}</button>
            {(mailable.length > 0 || mailing) && (
              <div className="tk-send">
                <select aria-label="Email to send to all new parcels" value={emailKey} onChange={(e) => onEmailKey(e.target.value)}>
                  {api.emailTemplates({}).map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
                <button type="button" disabled={!!mailing} onClick={() => api.emailAll(mailable)}>
                  <Mail size={16} /> {mailing ? `Sending ${mailing.done}/${mailing.total}` : `Email ${mailable.length}`}
                </button>
              </div>
            )}
          </div>
        )}
        {byDay(freshShown, "addedAt").map((g) => (
          <div key={g.label} className="tk-day">
            <h3>Added {/day$|^Earlier$/.test(g.label) ? g.label.toLowerCase() : g.label}</h3>
            <div className="tk-grid">{g.rows.map((r) => <Parcel {...props(r)} key={keyOf(r)} />)}</div>
          </div>
        ))}
        {fresh.length > freshShown.length && (
          <button type="button" className="tk-more" onClick={() => setMore((m) => ({ ...m, fresh: m.fresh + 24 }))}>Show {Math.min(24, fresh.length - freshShown.length)} more</button>
        )}
      </section>

      {done.length > 0 && (
        <section className="tk-sec tk-done" ref={doneRef}>
          <header className="tk-sec-h is-done">
            <button type="button" aria-expanded={isOpen} onClick={() => setDoneOpen((v) => !v)}>
              <h2>Already actioned <b>{done.length}</b></h2>
              <ChevronDown size={18} className="tk-caret" />
            </button>
            <button type="button" className="tk-btn is-quiet" onClick={() => api.clearDone(done.map(keyOf))}>Clear these</button>
          </header>
          {isOpen && (
            <>
              {reviewKeys.length > 0 && (
                <div className="tk-review">
                  <Star size={20} />
                  <p><b>{plural(reviewKeys.length, "delivered customer")} not asked for a review yet</b><span>Sends your Trustpilot link on WhatsApp, one chat at a time.</span></p>
                  <button type="button" className="tk-btn is-main" onClick={() => api.askReviews(reviewKeys)}>
                    <FaWhatsapp size={17} /> {reviewKeys.length === 1 ? "Ask" : `Ask all ${reviewKeys.length}`}
                  </button>
                </div>
              )}
              {byDay(doneShown, "doneAt").map((g, i) => (
                <div key={g.label + i} className="tk-day">
                  <h3>{g.label}</h3>
                  <ul className="tk-rows">{g.rows.map((r) => <DoneRow {...props(r)} reviews={anyDelivered} key={keyOf(r)} />)}</ul>
                </div>
              ))}
              {done.length > doneShown.length && (
                <button type="button" className="tk-more" onClick={() => setMore((m) => ({ ...m, done: m.done + 40 }))}>Show {Math.min(40, done.length - doneShown.length)} more</button>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
