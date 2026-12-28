"use client";
// Team notes, saved to the Notes sheet. Links, order numbers and tracking IDs
// typed into a note become buttons.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Package, Plus, RefreshCw, Search, ShoppingBag, Truck } from "lucide-react";
import "./FileReview.css";
import "./Pages.css";

const CATS = ["General", "Reminder", "Order", "Supplier", "Finance", "Follow-up"];
const KINDS = { tracking: "Tracking IDs", dispatch: "Dispatch lists", order: "Orders", link: "Links" };
const MAX_IDS = 12;
const isDone = (n) => /done/i.test(n.status);
const catOf = (n) => String(n.category || "").trim() || "General";
const EMPTY = { title: "", body: "", cat: "General", oid: "" };

// Dispatch-list links, order links, tracking IDs, other links, and the text left.
function parse(n) {
  let rest = String(n.note || "");
  const dispatch = [], orderLinks = [], links = [];
  for (const u of rest.match(/https?:\/\/\S+/g) || []) {
    let url = null;
    try {
      url = new URL(u);
    } catch {}
    const ids = url?.searchParams.get("dispatch");
    const om = u.match(/\/orders\/(ORD\d+)/i);
    if (ids) {
      const list = ids.split(",").map((s) => s.trim()).filter(Boolean);
      dispatch.push({ href: `/manage-orders?dispatch=${encodeURIComponent(list.join(","))}`, n: list.length });
    } else if (om) orderLinks.push({ id: om[1].toUpperCase(), href: u });
    else links.push(u);
    if (ids || om) rest = rest.replace(u, " ");
  }
  const tids = [...new Set(rest.match(/\b[A-Z]{2}\d{9}IN\b/g) || [])];
  if (tids.length >= 2) for (const id of tids) rest = rest.split(id).join(" ");
  rest = rest.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const kinds = [tids.length && "tracking", dispatch.length && "dispatch", (orderLinks.length || n.orderId) && "order", links.length && "link"].filter(Boolean);
  return { rest, dispatch, orderLinks, tids, kinds };
}
const shortUrl = (u) => {
  let s = u;
  try {
    const x = new URL(u);
    s = x.host.replace(/^www\./, "") + x.pathname.replace(/\/$/, "");
  } catch {}
  return s.length > 48 ? `${s.slice(0, 46)}…` : s;
};
const withLinks = (text) =>
  String(text).split(/(https?:\/\/\S+)/g).map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} title={p} target="_blank" rel="noopener noreferrer">{shortUrl(p)}</a> : p));
// "28/12/2026 12:24:00" → "28 Dec, 12:24 pm"
const when = (s) => {
  const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]+(\d{1,2}):(\d{2})/);
  if (!m) return s || "";
  const d = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]);
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), hour: "numeric", minute: "2-digit" });
};
const post = async (body) => {
  const r = await fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error(j.error || "failed");
};

export default function TeamNotes({ orders, onOpenOrder, trackUrl, showToast }) {
  const [notes, setNotes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState("open");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState(""); // "" | "cat:<name>" | "kind:<key>"
  const [wide, setWide] = useState({});
  const [draft, setDraft] = useState(null); // null = closed
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/notes", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const j = await r.json();
      setNotes((Array.isArray(j.notes) ? j.notes : []).map((n) => ({ ...n, p: parse(n) })));
      setFailed(false);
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

  const byId = useMemo(() => new Map(orders.map((o) => [String(o["Order ID"] || "").toUpperCase(), o])), [orders]);
  const all = notes || [];
  const inTab = all.filter((n) => show === "all" || (show === "done") === isDone(n));
  const count = { open: all.filter((n) => !isDone(n)).length, done: all.filter(isDone).length, all: all.length };
  const tags = {};
  inTab.forEach((n) => [`cat:${catOf(n)}`, ...n.p.kinds.map((k) => `kind:${k}`)].forEach((t) => (tags[t] = (tags[t] || 0) + 1)));
  const allCats = [...new Set([...CATS, ...all.map(catOf)])];
  const t = q.trim().toLowerCase();
  const list = inTab.filter(
    (n) =>
      (!tag || (tag.startsWith("cat:") ? catOf(n) === tag.slice(4) : n.p.kinds.includes(tag.slice(5)))) &&
      (!t || [n.title, n.note, n.category, n.orderId].join(" ").toLowerCase().includes(t)),
  );

  const save = async () => {
    if (saving || (!draft.title.trim() && !draft.body.trim())) return;
    setSaving(true);
    try {
      await post({ action: "create", title: draft.title.trim(), note: draft.body.trim(), category: draft.cat.trim() || "General", orderId: draft.oid.trim() });
      setDraft(null);
      setShow("open");
      setTag("");
      showToast("Note saved.", "success");
      load();
    } catch {
      showToast("Couldn't save the note. Your text is still here, try again.", "error");
    } finally {
      setSaving(false);
    }
  };
  const toggle = async (n) => {
    const set = (status) => setNotes((l) => l.map((x) => (x.id === n.id ? { ...x, status } : x)));
    const next = isDone(n) ? "Open" : "Done";
    set(next);
    try {
      await post({ action: "status", id: n.id, status: next });
      showToast(next === "Done" ? "Marked done" : "Back in Open", "success");
    } catch {
      set(n.status);
      showToast("Couldn't save that, so the note is back as it was.", "error");
    }
  };
  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`, "success");
    } catch {
      showToast("Couldn't copy.", "error");
    }
  };
  const orderChip = (id, href) => {
    const o = byId.get(String(id).trim().toUpperCase());
    if (o) return <button key={id} type="button" onClick={() => onOpenOrder(o)}><ShoppingBag size={15} /> {o["Customer Name"] || "Order"} #{String(id).slice(-6)}</button>;
    return href ? <a key={id} href={href} target="_blank" rel="noopener noreferrer"><ShoppingBag size={15} /> {id} <ExternalLink size={13} /></a> : <span key={id}>{id}</span>;
  };

  return (
    <div className="fr">
      {draft ? (
        <form
          className="fr-sec pg-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && save()}
        >
          <label className="pg-field"><span>Title</span><input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
          <label className="pg-field"><span>Note</span><textarea rows={4} placeholder="Details, links, tracking IDs" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></label>
          <fieldset className="pg-field">
            <legend>Label</legend>
            <div className="pg-chips">
              {allCats.map((c) => <button key={c} type="button" aria-pressed={draft.cat === c} onClick={() => setDraft({ ...draft, cat: c })}>{c}</button>)}
              <input aria-label="Your own label" placeholder="Your own" maxLength={24} value={allCats.includes(draft.cat) ? "" : draft.cat} onChange={(e) => setDraft({ ...draft, cat: e.target.value || "General" })} />
            </div>
          </fieldset>
          <label className="pg-field"><span>Order ID <em>optional</em></span><input value={draft.oid} onChange={(e) => setDraft({ ...draft, oid: e.target.value })} /></label>
          <div className="fr-acts">
            <button type="submit" className="fr-btn is-main" disabled={saving || (!draft.title.trim() && !draft.body.trim())}><Check size={16} /> {saving ? "Saving…" : "Save note"}</button>
            <button type="button" className="fr-btn is-quiet" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      ) : null}
      <div className="pg-bar">
        <div className="pg-seg" role="group" aria-label="Which notes">
          {[["open", "Open"], ["done", "Done"], ["all", "All"]].map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setTag(""); }}>{l} <span>{count[k]}</span></button>)}
        </div>
        <label className="pg-find"><Search size={16} /><input type="search" aria-label="Search notes" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {Object.keys(tags).length > 1 && (
          <select aria-label="Filter by label" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Every label</option>
            {Object.keys(tags).sort().map((k) => <option key={k} value={k}>{k.startsWith("cat:") ? k.slice(4) : `Has ${KINDS[k.slice(5)].toLowerCase()}`} ({tags[k]})</option>)}
          </select>
        )}
        <button type="button" className="fr-btn" disabled={busy} onClick={load}><RefreshCw size={16} className={busy ? "mo-spin" : ""} /> Refresh</button>
        {!draft && <button type="button" className="fr-btn is-main" onClick={() => setDraft(EMPTY)}><Plus size={17} /> New note</button>}
      </div>
      {failed && <p className="pg-empty is-bad">Couldn&apos;t load the notes. {notes ? "Showing the last ones." : "Tap Refresh to try again."}</p>}
      {notes === null && !failed ? (
        <div className="fr-sec pg-skel" aria-label="Loading notes">{[0, 1, 2].map((i) => <i key={i} />)}</div>
      ) : list.length === 0 ? (
        !failed && <p className="pg-empty">{t || tag ? "No notes match." : show === "done" ? "Nothing marked done yet." : all.length ? "All caught up. Every note is done." : "No notes yet. Everyone with the console sees what you add here."}</p>
      ) : (
        <ul className="fr-sec pg-list">
          {list.map((n, i) => {
            const key = n.id || `${n.timestamp}${i}`;
            const long = n.p.rest.length > 260;
            const open = !!wide[key];
            const ids = open ? n.p.tids : n.p.tids.slice(0, MAX_IDS);
            return (
              <li key={key} className={`tn${isDone(n) ? " is-done" : ""}`}>
                <input type="checkbox" checked={isDone(n)} aria-label={`Done: ${n.title || "note"}`} onChange={() => toggle(n)} />
                <div className="tn-body">
                  {n.title && <b>{n.title}</b>}
                  {n.p.rest && <p className={long && !open ? "is-cut" : ""}>{withLinks(n.p.rest)}</p>}
                  {(n.p.dispatch.length > 0 || n.p.orderLinks.length > 0 || n.orderId) && (
                    <div className="tn-links">
                      {n.p.dispatch.map((d, j) => <a key={j} href={d.href} target="_blank" rel="noopener noreferrer"><Package size={15} /> Dispatch list, {d.n} order{d.n === 1 ? "" : "s"}</a>)}
                      {n.p.orderLinks.map((o) => orderChip(o.id, o.href))}
                      {n.orderId && !n.p.orderLinks.some((o) => o.id === n.orderId.toUpperCase()) && orderChip(n.orderId)}
                    </div>
                  )}
                  {ids.length > 0 && (
                    <div className="tn-ids">
                      {ids.map((id) => <a key={id} href={trackUrl(id)} target="_blank" rel="noopener noreferrer">{id}</a>)}
                      <button type="button" onClick={() => copy(n.p.tids.join("\n"), `${n.p.tids.length} tracking ID${n.p.tids.length === 1 ? "" : "s"}`)}><Truck size={14} /> Copy {n.p.tids.length === 1 ? "ID" : `all ${n.p.tids.length}`}</button>
                    </div>
                  )}
                  {(long || n.p.tids.length > MAX_IDS) && <button type="button" className="tn-more" onClick={() => setWide({ ...wide, [key]: !open })}>{open ? "Show less" : "Show all of it"}</button>}
                  <small>{[catOf(n), when(n.timestamp), n.author].filter(Boolean).join(" · ")}</small>
                </div>
                <button type="button" className="fr-btn is-quiet tn-copy" aria-label="Copy note" title="Copy note" onClick={() => copy([n.title, n.note].filter(Boolean).join("\n"), "Note")}><Copy size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
