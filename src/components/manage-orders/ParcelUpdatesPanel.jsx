"use client";

// Settings → Parcel updates (?view=parcel-updates).
// Attach the India Post booking report (exported_data….xlsx): each parcel is
// matched to its order, placed on the map, and can be sent to the customer on
// WhatsApp with a tracking link that shows that place. Order statuses can be
// brought in line with the file in one go. Nothing is written until you press
// Update, and nothing is sent until you press Send in WhatsApp.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, FileSpreadsheet, MapPin, MessageCircle, Share2, UploadCloud } from "lucide-react";
import { idbGet, idbSet } from "@/lib/idbCache";
import { km } from "@/lib/trackRoute";
import {
  eventKind,
  isComingBack,
  isSortingOffice,
  knownPlace,
  nextStatus,
  onTheWay,
  parcelMessage,
  placeLabel,
  cleanOffice,
  roughDest,
  saidKind,
  trackingLink,
} from "@/lib/parcelPlace";
import { parseBookingReportFile } from "@/utils/indiaPostBulk";
import "./ParcelUpdatesPanel.css";

const FILE_KEY = "parcel-updates";
const SENT_KEY = "mo_parcel_sent";
const PLACE_KEY = "mo_parcel_places";
const PAGE = 24;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const load = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "{}") || {};
  } catch {
    return {};
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const up = (s) => String(s || "").trim().toUpperCase();
const when = (ms) =>
  ms ? new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }) : "";

// OpenStreetMap asks for at most one search a second, so they go one by one.
let last = 0;
async function geocode(q) {
  const gap = last + 1100 - Date.now();
  if (gap > 0) await wait(gap);
  last = Date.now();
  try {
    const { result } = await (await fetch(`/api/geocode?q=${encodeURIComponent(q)}`)).json();
    if (!result || !Number.isFinite(result.lat)) return null;
    const parts = String(result.label || "").split(",").map((s) => s.trim()).filter((s) => s && !/^\d+$/.test(s) && s !== "India");
    return { lat: result.lat, lng: result.lng, state: parts[parts.length - 1] || "" };
  } catch {
    return null;
  }
}
async function findPlace(row, order) {
  const k = knownPlace(row, order);
  if (Number.isFinite(k.lat)) return k;
  const home = k.near ? await geocode(k.near) : null;
  for (const q of k.search) {
    const pt = await geocode(q);
    if (!pt) continue;
    if (home ? km(pt, home) < 80 : onTheWay(pt, roughDest(order))) return { name: k.name, ...pt };
  }
  // A delivery office we can't find by name is in the customer's own area.
  if (home && !isSortingOffice(row.office)) return { name: k.name, ...home, rough: true };
  return { name: k.name, missing: true };
}

const TABS = [
  ["way", "On the way"],
  ["look", "Needs a look"],
  ["done", "Delivered"],
];

export default function ParcelUpdatesPanel({ orders, holdStatus, showToast, openWhatsApp, onApply }) {
  const [file, setFile] = useState(null); // { name, at, rows }
  const [busy, setBusy] = useState("");
  const [drag, setDrag] = useState(false);
  const [places, setPlaces] = useState(() => load(PLACE_KEY));
  const [sent, setSent] = useState(() => load(SENT_KEY));
  const [off, setOff] = useState(() => new Set()); // unticked status changes
  const [tab, setTab] = useState("way");
  const [shown, setShown] = useState(PAGE);
  const [asking, setAsking] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    let live = true;
    idbGet(FILE_KEY).then((hit) => live && hit?.data?.rows && setFile((f) => f || hit.data));
    return () => {
      live = false;
    };
  }, []);

  const read = useCallback(
    async (f) => {
      if (!f) return;
      setBusy("read");
      try {
        const rows = await parseBookingReportFile(f);
        if (!rows.length) throw new Error("No parcels found in that file.");
        const next = { name: f.name, at: Date.now(), rows };
        setFile(next);
        setOff(new Set());
        setShown(PAGE);
        setTab("way");
        setAsking(false);
        idbSet(FILE_KEY, next);
      } catch (e) {
        showToast(e.message || "Couldn't read that file.", "error");
      } finally {
        setBusy("");
        if (input.current) input.current.value = "";
      }
    },
    [showToast],
  );
  // Copy the file in Finder / Explorer, then paste it here.
  useEffect(() => {
    const onPaste = (e) => {
      const f = [...(e.clipboardData?.files || [])].find((x) => /\.(xlsx?|csv)$/i.test(x.name));
      if (f) {
        e.preventDefault();
        read(f);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [read]);

  const { items, unmatched } = useMemo(() => {
    const byId = new Map();
    const byShip = new Map();
    orders.forEach((o) => {
      if (o["Order ID"]) byId.set(String(o["Order ID"]).trim(), o);
      if (o["Shipping ID"]) byShip.set(up(o["Shipping ID"]), o);
    });
    const best = new Map();
    const miss = [];
    (file?.rows || []).forEach((row) => {
      const order = byId.get(row.orderId) || byShip.get(up(row.article));
      if (!order) return miss.push(row.orderId || row.article);
      const oid = String(order["Order ID"]);
      const was = best.get(oid);
      if (was && was.row.at >= row.at) return undefined;
      const kind = eventKind(row.status);
      const back = isComingBack(kind, row.reason);
      best.set(oid, {
        oid,
        order,
        row,
        kind,
        back,
        key: `${row.article}|${row.at}|${row.status}`,
        placeKey: isSortingOffice(row.office) ? `hub|${cleanOffice(row.office)}` : `${row.office}|${row.destPin}`,
        to: nextStatus(kind, back, order["Order Status"], holdStatus),
        tab: back || kind === "hold" ? "look" : kind === "delivered" ? "done" : "way",
      });
      return undefined;
    });
    return { items: [...best.values()].sort((a, b) => b.row.at - a.row.at), unmatched: miss };
  }, [file, orders, holdStatus]);

  const placeOf = (it) => {
    if (it.kind === "delivered") return { name: String(it.order["City"] || "").trim() || "your address", state: String(it.order["State"] || "").trim() };
    const k = knownPlace(it.row, it.order);
    return places[it.placeKey] || (Number.isFinite(k.lat) ? k : null);
  };

  // Look up the places we don't know yet, one at a time.
  const todo = items.filter((it) => !placeOf(it));
  const todoRef = useRef(todo);
  useEffect(() => {
    todoRef.current = todo;
  });
  const looking = todo.length > 0;
  useEffect(() => {
    if (!looking) return undefined;
    let live = true;
    (async () => {
      while (live && todoRef.current.length) {
        const it = todoRef.current[0];
        const p = await findPlace(it.row, it.order);
        if (!live) return;
        setPlaces((prev) => {
          const next = { ...prev, [it.placeKey]: p };
          // A failed search is tried again next time, so it isn't saved.
          save(PLACE_KEY, Object.fromEntries(Object.entries(next).filter(([, v]) => !v.missing).slice(-600)));
          return next;
        });
        await wait(50);
      }
    })();
    return () => {
      live = false;
    };
  }, [looking]);

  const fixPlace = async (it, text) => {
    const pt = (await geocode(`${text}, India`)) || null;
    if (!pt) {
      showToast(`Couldn't find "${text}" on the map. Try the town name.`, "error");
      return false;
    }
    setPlaces((prev) => {
      const next = { ...prev, [it.placeKey]: { name: text, ...pt } };
      save(PLACE_KEY, next);
      return next;
    });
    return true;
  };
  const markSent = (key) =>
    setSent((prev) => {
      const next = Object.fromEntries(Object.entries({ ...prev, [key]: Date.now() }).slice(-2000));
      save(SENT_KEY, next);
      return next;
    });

  const changes = items.filter((it) => it.to);
  const picked = changes.filter((it) => !off.has(it.oid));
  const summary = Object.entries(
    picked.reduce((m, it) => {
      m[it.to] = (m[it.to] || 0) + 1;
      return m;
    }, {}),
  );
  const apply = async () => {
    setBusy("apply");
    try {
      const failed = await onApply(picked.map((it) => ({ oid: it.oid, status: it.to, event: it.row.status })));
      showToast(
        failed ? `${picked.length - failed} updated · ${failed} failed, try again` : `${picked.length} order${picked.length === 1 ? "" : "s"} updated`,
        failed ? "error" : "success",
      );
    } finally {
      setBusy("");
      setAsking(false);
    }
  };

  const list = items.filter((it) => it.tab === tab).sort((a, b) => (sent[a.key] ? 1 : 0) - (sent[b.key] ? 1 : 0) || b.row.at - a.row.at);

  return (
    <section className="pu" aria-label="Parcel updates">
      <div
        className={`pu-drop${drag ? " over" : ""}${file ? " has" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          read(e.dataTransfer.files?.[0]);
        }}
      >
        <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => read(e.target.files?.[0])} />
        <FileSpreadsheet size={22} aria-hidden="true" />
        <div>
          <b>{file ? file.name : "Add the India Post booking report"}</b>
          <small>
            {file
              ? `${file.rows.length} parcels · added ${when(file.at)}`
              : "The exported_data Excel file. Choose it, drop it here, or copy and paste it."}
          </small>
        </div>
        <button type="button" className={`pu-btn${file ? "" : " is-main"}`} disabled={!!busy} onClick={() => input.current?.click()}>
          <UploadCloud size={16} aria-hidden="true" /> {busy === "read" ? "Reading…" : file ? "New file" : "Choose file"}
        </button>
      </div>

      {file && changes.length > 0 && (
        <div className="pu-status">
          <div>
            <b>
              {changes.length} order{changes.length === 1 ? " has" : "s have"} an old status
            </b>
            <small>{summary.length ? summary.map(([s, n]) => `${n} to ${s}`).join(" · ") : "None ticked"}</small>
            <small>Update these before messaging, so the tracking page says the same thing.</small>
          </div>
          {asking ? (
            <span className="pu-ask">
              <button type="button" className="pu-btn" disabled={busy === "apply"} onClick={() => setAsking(false)}>
                Cancel
              </button>
              <button type="button" className="pu-btn is-main" disabled={busy === "apply"} onClick={apply}>
                {busy === "apply" ? "Updating…" : `Yes, update ${picked.length}`}
              </button>
            </span>
          ) : (
            <button type="button" className="pu-btn is-main" disabled={!picked.length} onClick={() => setAsking(true)}>
              Update {picked.length} in the sheet
            </button>
          )}
        </div>
      )}

      {file && (
        <>
          <div className="pu-tabs" role="tablist" aria-label="Parcels">
            {TABS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => {
                  setTab(k);
                  setShown(PAGE);
                }}
              >
                {l} <small>{items.filter((it) => it.tab === k).length}</small>
              </button>
            ))}
          </div>
          {looking && (
            <p className="pu-note" role="status">
              Finding {todo.length} place{todo.length === 1 ? "" : "s"} on the map…
            </p>
          )}
          {unmatched.length > 0 && (
            <details className="pu-note">
              <summary>
                {unmatched.length} parcel{unmatched.length === 1 ? "" : "s"} in the file {unmatched.length === 1 ? "has" : "have"} no matching order
              </summary>
              {unmatched.join(", ")}
            </details>
          )}
          {list.length ? (
            <ul className="pu-list">
              {list.slice(0, shown).map((it) => (
                <ParcelCard
                  key={it.oid}
                  it={it}
                  place={placeOf(it)}
                  sentAt={sent[it.key]}
                  ticked={!off.has(it.oid)}
                  onTick={() =>
                    setOff((p) => {
                      const n = new Set(p);
                      if (!n.delete(it.oid)) n.add(it.oid);
                      return n;
                    })
                  }
                  onFix={(t) => fixPlace(it, t)}
                  onSend={(text) => {
                    openWhatsApp(it.order["Phone Number"], text);
                    markSent(it.key);
                  }}
                  onShare={async (text) => {
                    try {
                      if (navigator.share) await navigator.share({ text });
                      else {
                        await navigator.clipboard.writeText(text);
                        showToast("Message and link copied", "success");
                      }
                    } catch (e) {
                      if (e?.name !== "AbortError") showToast("Couldn't share that.", "error");
                    }
                  }}
                />
              ))}
            </ul>
          ) : (
            <p className="pu-empty">No parcels here.</p>
          )}
          {list.length > shown && (
            <button type="button" className="pu-btn pu-more" onClick={() => setShown((n) => n + PAGE)}>
              Show more ({list.length - shown} left)
            </button>
          )}
        </>
      )}
    </section>
  );
}

const HEAD = {
  booked: () => "Booked in Mumbai",
  left: (p) => `Left ${p}`,
  transit: (p) => `Reached ${p}`,
  out: (p) => `Out for delivery from ${p}`,
  hold: (p) => `Waiting at ${p}`,
  delivered: () => "Delivered",
  returned: () => "Returned to us",
};

function ParcelCard({ it, place, sentAt, ticked, onTick, onFix, onSend, onShare }) {
  const { order, row, kind, back, oid, to } = it;
  const [draft, setDraft] = useState(null); // edited message
  const [fixing, setFixing] = useState(false);
  const [name, setName] = useState("");
  const [finding, setFinding] = useState(false);
  const ready = !!place && !place.missing;
  // Delivered / coming back: the plain tracking page, no place to pin.
  const said = saidKind(kind, row, place);
  const link = trackingLink(oid, { kind: back ? "" : said, place: back ? null : place, at: row.at });
  const auto = parcelMessage({ order, row, kind, back, place, link });
  const text = draft ?? auto;
  const cur = String(order["Order Status"] || "").trim() || "No status";
  const books = (order.parsedBooks || []).reduce((t, b) => t + (Number(b.quantity) || 1), 0);

  return (
    <li className={`pu-card${back ? " is-bad" : kind === "hold" ? " is-warn" : ""}`}>
      <div className="pu-top">
        <div>
          <b>{String(order["Customer Name"] || "Customer").replace(/\s*\(unconfirmed\)\s*/i, "")}</b>
          <small>
            {oid} · {[order["City"], order["State"]].filter(Boolean).join(", ")}
            {books ? ` · ${books} book${books === 1 ? "" : "s"}` : ""}
          </small>
        </div>
        {sentAt && (
          <span className="pu-sent">
            <Check size={13} aria-hidden="true" /> Sent {when(sentAt)}
          </span>
        )}
      </div>

      <div className="pu-where">
        <MapPin size={17} aria-hidden="true" />
        <div>
          <b>{back ? "Couldn't be delivered, likely coming back" : place ? HEAD[said](placeLabel(place)) : "Finding the place…"}</b>
          <small>
            {[when(row.at), row.status, kind !== "delivered" && row.reason, row.office].filter(Boolean).join(" · ")}
          </small>
          {!back && place?.missing && <small className="pu-warn">Not found on the map. Type the town to fix it.</small>}
          {!back && place?.rough && <small>Pin shows the customer&apos;s area, as this office isn&apos;t on the map.</small>}
          {!back && kind !== "delivered" && place && !fixing && (
            <button
              type="button"
              className="pu-link"
              onClick={() => {
                setName(place.name);
                setFixing(true);
              }}
            >
              Change place
            </button>
          )}
          {fixing && (
            <form
              className="pu-fix"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!name.trim()) return;
                setFinding(true);
                if (await onFix(name.trim())) setFixing(false);
                setFinding(false);
              }}
            >
              <input aria-label="Place name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
              <button type="submit" className="pu-btn" disabled={finding}>
                {finding ? "Finding…" : "Find"}
              </button>
            </form>
          )}
        </div>
      </div>

      {to ? (
        <label className="pu-change">
          <input type="checkbox" checked={ticked} onChange={onTick} />
          <span>
            {cur} → <b>{to}</b>
          </span>
        </label>
      ) : (
        <p className="pu-change is-same">Sheet says {cur}</p>
      )}

      <details className="pu-msg">
        <summary>Message</summary>
        <textarea aria-label="WhatsApp message" rows={6} value={text} onChange={(e) => setDraft(e.target.value)} />
        {draft != null && (
          <button type="button" className="pu-link" onClick={() => setDraft(null)}>
            Reset message
          </button>
        )}
      </details>

      <div className="pu-acts">
        <button type="button" className="pu-btn is-wa" disabled={!ready && !back} onClick={() => onSend(text)}>
          <MessageCircle size={16} aria-hidden="true" /> {sentAt ? "Send again" : "Send on WhatsApp"}
        </button>
        <button type="button" className="pu-btn is-icon" disabled={!ready && !back} aria-label="Share message and link" title="Share in another app" onClick={() => onShare(text)}>
          <Share2 size={16} aria-hidden="true" />
        </button>
        <a className="pu-link" href={link} target="_blank" rel="noopener noreferrer">
          See the page
        </a>
      </div>
    </li>
  );
}
