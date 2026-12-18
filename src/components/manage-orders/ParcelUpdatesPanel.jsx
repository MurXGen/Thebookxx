"use client";

// Settings → Parcel updates (?view=parcel-updates).
// Attach the India Post booking report (exported_data….xlsx): each parcel is
// matched to its order, placed on the map, and can be sent to the customer on
// WhatsApp with a tracking link that shows that place. Order statuses can be
// brought in line with the file in one go. Nothing is written until you press
// Update, and nothing is sent until you press Send in WhatsApp.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ExternalLink, FileSpreadsheet, MapPin, MessageCircle, MoreHorizontal, Search, Share2, Truck, Undo2, UploadCloud, X } from "lucide-react";
import { idbGet, idbSet } from "@/lib/idbCache";
import { km } from "@/lib/trackRoute";
import {
  eventKind,
  excelStatus,
  fillOffice,
  lacksScans,
  placeUnknown,
  isClosedStatus,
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
  tripShare,
} from "@/lib/parcelPlace";
import { trackingUrl } from "@/utils/trackingLink";
import { RefundStrip } from "./RefundSheet";
import { isRefundDone, isRefundInProcess, isRefundStatus } from "@/lib/refundStatus";
import BookCoverImg from "@/components/BookCoverImg";
import ParcelInsights, { ParcelFigures, codOf } from "./ParcelInsights";
import { parseBookingReportFile } from "@/utils/indiaPostBulk";
import "./ParcelUpdatesPanel.css";

const FILE_KEY = "parcel-updates";
const SENT_KEY = "mo_parcel_sent";
const PLACE_KEY = "mo_parcel_places";
const STAGED_KEY = "mo_parcel_staged"; // statuses picked here, not pushed yet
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

// Order IDs hold the time they were made (ORD + ms), for rows with no date.
const idDate = (oid) => {
  const ms = Number(/^\D+(\d{13})$/.exec(oid)?.[1]);
  return ms > Date.UTC(2024, 0, 1) && ms <= Date.now() ? new Date(ms) : null;
};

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
  ["odd", "Mismatch"],
  ["push", "To push"],
  ["nums", "Numbers"],
];

const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

export default function ParcelUpdatesPanel({ orders, holdStatus, statusOptions, statusColor, bookImage, orderDate, onRefund, showToast, openWhatsApp, onApply }) {
  const [file, setFile] = useState(null); // { name, at, rows }
  const [busy, setBusy] = useState("");
  const [drag, setDrag] = useState(false);
  const [places, setPlaces] = useState(() => load(PLACE_KEY));
  const [sent, setSent] = useState(() => load(SENT_KEY));
  const [staged, setStaged] = useState(() => load(STAGED_KEY)); // order ID → picked status
  const [q, setQ] = useState("");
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

  const stage = useCallback((fn) => {
    setStaged((prev) => {
      const next = fn(prev);
      save(STAGED_KEY, next);
      return next;
    });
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
        stage(() => ({}));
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
    [showToast, stage],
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
    const rows = file?.rows || [];
    const bare = lacksScans(rows);
    rows.forEach((raw) => {
      const row = bare ? fillOffice(raw) : raw;
      const order = byId.get(row.orderId) || byShip.get(up(row.article));
      if (!order) return miss.push(row.orderId || row.article);
      const oid = String(order["Order ID"]);
      const was = best.get(oid);
      if (was && (was.row.at || was.row.bookedAt || 0) >= (row.at || row.bookedAt || 0)) return undefined;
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
        says: excelStatus(kind, holdStatus),
        to: nextStatus(kind, back, order["Order Status"], holdStatus),
        tab: back || kind === "hold" ? "look" : kind === "delivered" ? "done" : "way",
      });
      return undefined;
    });
    return { items: [...best.values()].sort((a, b) => (b.row.at || b.row.bookedAt || 0) - (a.row.at || a.row.bookedAt || 0)), unmatched: miss };
  }, [file, orders, holdStatus]);

  const placeOf = (it) => {
    if (it.kind === "delivered") return { name: String(it.order["City"] || "").trim() || "your address", state: String(it.order["State"] || "").trim() };
    if (placeUnknown(it.row, it.kind)) return places[it.placeKey] || { unknown: true };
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

  // What each order will be: your pick, else what the file says, else no change.
  const sheetOf = (it) => String(it.order["Order Status"] || "").trim();
  // A waiting "in process" pick is spent once the refund is saved as done.
  const pickOf = (it) => (isRefundDone(sheetOf(it)) && isRefundInProcess(staged[it.oid]) ? "" : staged[it.oid]);
  const statusOf = (it) => pickOf(it) || it.to || sheetOf(it);
  // Differs from the file. "Money received" already means it was delivered.
  const differs = (it) => !!it.says && !same(statusOf(it), it.says) && !(it.says === "Delivered" && same(statusOf(it), "Money received"));
  const odd = items.filter(differs);
  // Cancelled / refunded orders are matched one by one, never in bulk.
  const oddOpen = odd.filter((it) => !isClosedStatus(statusOf(it)));
  const changes = items.filter((it) => !same(statusOf(it), sheetOf(it)));
  const summary = Object.entries(
    changes.reduce((m, it) => {
      m[statusOf(it)] = (m[statusOf(it)] || 0) + 1;
      return m;
    }, {}),
  );
  const apply = async () => {
    setBusy("apply");
    try {
      const failed = await onApply(
        // India Post's own wording goes along only when the status agrees with it.
        changes.map((it) => ({ oid: it.oid, status: statusOf(it), event: same(statusOf(it), it.says) ? it.row.status : "" })),
      );
      const bad = new Set(failed);
      const done = changes.filter((it) => !bad.has(it.oid)).map((it) => it.oid);
      stage((p) => Object.fromEntries(Object.entries(p).filter(([oid]) => !done.includes(oid))));
      showToast(
        bad.size ? `${done.length} pushed · ${bad.size} failed, try again` : `${done.length} order${done.length === 1 ? "" : "s"} pushed to the sheet`,
        bad.size ? "error" : "success",
      );
      if (tab === "push" && !bad.size) setTab("way");
    } finally {
      setBusy("");
      setAsking(false);
    }
  };

  const inTab = (k) => (k === "push" ? changes : k === "odd" ? odd : items.filter((it) => it.tab === k));
  const find = q.trim().toLowerCase();
  const hit = (it) =>
    [it.oid, it.row.article, it.order["Customer Name"], it.order["Phone Number"], it.order["City"], ...(it.order.parsedBooks || []).map((b) => b.name)]
      .join(" ")
      .toLowerCase()
      .includes(find);
  // A search looks through every parcel, whichever tab is open.
  const list = (find ? items.filter(hit) : [...inTab(tab)]).sort((a, b) => (sent[a.key] ? 1 : 0) - (sent[b.key] ? 1 : 0) || b.row.at - a.row.at);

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

      {file && (
        <>
          <ParcelFigures
            items={items}
            onOpen={() => {
              setQ("");
              setTab("nums");
            }}
          />
          {lacksScans(file.rows) && (
            <p className="pu-note">
              This India Post report has no scan place or time. For the exact place, export the report that has the event-office-name column.
            </p>
          )}
          <div className="pu-bar">
          <label className="pu-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search name, order, tracking ID or book"
              aria-label="Search parcels"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setShown(PAGE);
              }}
            />
          </label>
          <div className="pu-tabs" role="tablist" aria-label="Parcels">
            {TABS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={!find && tab === k}
                onClick={() => {
                  setQ("");
                  setTab(k);
                  setShown(PAGE);
                }}
              >
                {l} {k !== "nums" && <small>{inTab(k).length}</small>}
              </button>
            ))}
          </div>
          </div>
          {odd.length > 0 && (
            <div className="pu-odd">
              <p>
                <b>
                  {odd.length} order{odd.length === 1 ? " doesn't" : "s don't"} match the Excel.
                </b>{" "}
                {oddOpen.length < odd.length && `${odd.length - oddOpen.length} cancelled or refunded, so check ${odd.length - oddOpen.length === 1 ? "it" : "them"} one by one.`}
              </p>
              {(tab !== "odd" || find) && (
                <button
                  type="button"
                  className="pu-btn"
                  onClick={() => {
                    setQ("");
                    setTab("odd");
                    setShown(PAGE);
                  }}
                >
                  Show
                </button>
              )}
              {oddOpen.length > 0 && (
                <button type="button" className="pu-btn" onClick={() => stage((p) => ({ ...p, ...Object.fromEntries(oddOpen.map((it) => [it.oid, it.says])) }))}>
                  Match {oddOpen.length === odd.length ? "all" : oddOpen.length}
                </button>
              )}
            </div>
          )}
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
          {tab === "nums" && !find ? (
            <ParcelInsights items={items} />
          ) : list.length ? (
            <ul className="pu-list">
              {list.slice(0, shown).map((it) => (
                <ParcelCard
                  key={it.oid}
                  it={it}
                  place={placeOf(it)}
                  sentAt={sent[it.key]}
                  sheet={sheetOf(it)}
                  status={statusOf(it)}
                  excel={differs(it) ? it.says : ""}
                  bookImage={bookImage}
                  onRefund={onRefund}
                  ordered={orderDate(it.order) || idDate(it.oid)}
                  options={statusOptions}
                  color={statusColor}
                  onStatus={(v) => stage((p) => ({ ...p, [it.oid]: v }))}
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
            <p className="pu-empty">{find ? "No parcels match that search." : tab === "odd" ? "Every status matches the Excel." : tab === "push" ? "Nothing to push. Every status matches the sheet." : "No parcels here."}</p>
          )}
          {list.length > shown && (
            <button type="button" className="pu-btn pu-more" onClick={() => setShown((n) => n + PAGE)}>
              Show more ({list.length - shown} left)
            </button>
          )}
          {changes.length > 0 && (
            <div className="pu-push" role="region" aria-label="Status changes">
              <div>
                <b>
                  {asking ? `Push ${changes.length} to the sheet?` : `${changes.length} status change${changes.length === 1 ? "" : "s"} not pushed`}
                </b>
                <small>{summary.map(([st, n]) => `${n} to ${st}`).join(" · ")}</small>
              </div>
              {asking ? (
                <>
                  <button type="button" className="pu-btn" disabled={busy === "apply"} onClick={() => setAsking(false)}>
                    Cancel
                  </button>
                  <button type="button" className="pu-btn is-main" disabled={busy === "apply"} onClick={apply}>
                    {busy === "apply" ? "Pushing…" : "Yes, push"}
                  </button>
                </>
              ) : (
                <>
                  {tab !== "push" && (
                    <button
                      type="button"
                      className="pu-btn"
                      onClick={() => {
                        setQ("");
                        setTab("push");
                        setShown(PAGE);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Review
                    </button>
                  )}
                  <button type="button" className="pu-btn is-main" onClick={() => setAsking(true)}>
                    Push all
                  </button>
                </>
              )}
            </div>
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

// Mumbai → customer's city, filling up to where the parcel is once on screen.
function TripBar({ share, finding, bad, warn, done, from, to }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const pct = Math.round(share * 100);
  return (
    <div
      ref={ref}
      className={`pu-trip${finding ? " finding" : ""}${bad ? " bad" : warn ? " warn" : done ? " done" : ""}`}
      style={{ "--go": `${seen ? pct : 0}%` }}
    >
      <div className="pu-line" role="img" aria-label={finding ? "Finding the place" : `About ${pct}% of the way from ${from} to ${to}`}>
        <i className="pu-fill" />
        <i className="pu-end" />
        <span className="pu-go">
          <em>{done ? <Check size={14} strokeWidth={3} /> : bad ? <Undo2 size={14} /> : <Truck size={14} />}</em>
        </span>
      </div>
      <div className="pu-ends">
        <span>{from}</span>
        <span>{to}</span>
      </div>
    </div>
  );
}

function Books({ list, image }) {
  const [open, setOpen] = useState(false);
  if (!list?.length) return null;
  const cover = (b, i) => (
    <i key={i} aria-hidden="true">
      <BookCoverImg thumb src={image(b.name)} name={b.name} />
    </i>
  );
  const qty = (b) => (b.quantity > 1 ? ` ×${b.quantity}` : "");
  if (open)
    return (
      <div className="pu-books is-open">
        <ul>
          {list.map((b, i) => (
            <li key={i}>
              {cover(b, i)}
              <span>
                {b.name}
                {qty(b)}
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="pu-link" onClick={() => setOpen(false)}>
          Show less
        </button>
      </div>
    );
  return (
    <button type="button" className="pu-books" onClick={() => setOpen(true)} aria-expanded={false} title="Show all books">
      <span className="pu-covers">{list.slice(0, 3).map(cover)}</span>
      <span className="pu-names">{list.map((b) => b.name + qty(b)).join(", ")}</span>
      <ChevronDown size={15} aria-hidden="true" />
    </button>
  );
}

function ParcelCard({ it, place, sentAt, sheet, status, excel, bookImage, ordered, onRefund, options, color, onStatus, onFix, onSend, onShare }) {
  const { order, row, kind, back, oid } = it;
  const [draft, setDraft] = useState(null); // edited message
  const [open, setOpen] = useState(false); // message editor
  const [fixing, setFixing] = useState(false);
  const [name, setName] = useState("");
  const [finding, setFinding] = useState(false);
  const ready = back || (!!place && !place.missing);
  const said = saidKind(kind, row, place);
  // Coming back: the plain tracking page, no place to pin.
  const lost = !!place?.unknown; // the report doesn't say where it is
  const link = trackingLink(oid, { kind: back || lost ? "" : said, place: back || lost ? null : place, at: row.at });
  const auto = parcelMessage({ order, row, kind, back, place, link });
  const text = draft ?? auto;
  const money = codOf(order);
  const payKind = !money.cod ? "paid" : money.advance ? "part" : "cod";
  const dirty = !same(status, sheet);
  const choices = options.some((o) => o === status) ? options : [status, ...options].filter(Boolean);
  const city = [order["City"], order["State"]].map((x) => String(x || "").trim()).filter(Boolean).join(", ") || "Customer";

  const startFix = () => {
    setName(place?.name || "");
    setFixing(true);
  };
  const statusRow = (note, label, to) => (
    <div className="pu-diff">
      <span>{note}</span>
      <button type="button" className="pu-link" onClick={() => onStatus(to)}>
        {label}
      </button>
    </div>
  );

  return (
    <li className={`pu-card is-${payKind}`}>
      <div className="pu-top">
        <b>{String(order["Customer Name"] || "Customer").replace(/\s*\(unconfirmed\)\s*/i, "")}</b>
        <label style={{ "--st": color(status) }} className={`pu-stat${dirty ? " dirty" : ""}`}>
          <i aria-hidden="true" />
          <span aria-hidden="true">{status || "No status"}</span>
          <select aria-label="Order status" value={status} onChange={(e) => onStatus(e.target.value)}>
            {choices.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
      </div>
      {dirty && statusRow(`Was ${sheet || "empty"}, not pushed yet`, "Undo", sheet)}
      {excel && !(dirty && same(sheet, excel)) && statusRow(`Excel says ${excel}`, "Match", excel)}

      <div className="pu-trek">
        <p className="pu-now">
          <b>{back ? (kind === "returned" ? "Returned to us" : "Likely coming back to us") : lost ? "On the way" : place ? HEAD[said](placeLabel(place)) : "Finding the place…"}</b>
          <small>{[row.at ? when(row.at) : row.bookedAt && kind !== "delivered" ? `Booked ${when(row.bookedAt)}` : "", row.status, kind !== "delivered" && row.reason].filter(Boolean).join(" · ")}</small>
        </p>
        {!(lost && !back) && (
          <TripBar
            share={back ? 0.93 : place ? tripShare(said, place, order) : 0}
            finding={!back && !place}
            bad={back}
            warn={kind === "hold"}
            done={said === "delivered"}
            from="Mumbai"
            to={city}
          />
        )}
        {(lost || place?.missing) && !back && kind !== "delivered" && !fixing && (
          <p className="pu-place">
            {lost ? `Going to ${city}. Place not in this report.` : "Not found on the map."}{" "}
            <button type="button" className="pu-link" onClick={startFix}>
              {lost ? "Add place" : "Type the town"}
            </button>
          </p>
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

      <dl className="pu-cells">
        <div>
          <dt>{money.cod ? "To collect" : "Payment"}</dt>
          <dd>
            {money.cod ? `₹${Math.round(money.due).toLocaleString("en-IN")}` : <span className="paid">Fully paid</span>}
            {money.cod && <span className={payKind}>{money.advance ? `₹${money.advance} paid` : "COD"}</span>}
          </dd>
        </div>
        <div>
          <dt>Ordered</dt>
          <dd>{ordered ? when(ordered.getTime()) : "No date"}</dd>
        </div>
        <div>
          <dt>Order ID</dt>
          <dd>{oid}</dd>
        </div>
        <div>
          <dt>Tracking ID</dt>
          <dd>{row.article || "None"}</dd>
        </div>
      </dl>

      <Books list={order.parsedBooks} image={bookImage} />

      {isRefundStatus(status) && <RefundStrip order={order} onOpen={onRefund} />}

      {open && (
        <div className="pu-msg">
          <textarea aria-label="WhatsApp message" rows={6} value={text} disabled={!ready} onChange={(e) => setDraft(e.target.value)} />
          <div className="pu-links">
            {draft != null && (
              <button type="button" onClick={() => setDraft(null)}>
                Reset
              </button>
            )}
            <button type="button" disabled={!ready} onClick={() => onShare(text)}>
              <Share2 size={14} aria-hidden="true" /> Share
            </button>
            <a href={link} target="_blank" rel="noopener noreferrer" title="The page the customer opens">
              <ExternalLink size={14} aria-hidden="true" /> Customer page
            </a>
            {!back && kind !== "delivered" && place && (
              <button type="button" onClick={startFix}>
                <MapPin size={14} aria-hidden="true" /> Change place
              </button>
            )}
          </div>
        </div>
      )}

      <div className="pu-acts">
        <button type="button" className="is-wa" disabled={!ready} title={sentAt ? `Sent ${when(sentAt)}` : undefined} onClick={() => onSend(text)}>
          {sentAt ? <Check size={16} aria-hidden="true" /> : <MessageCircle size={16} aria-hidden="true" />} {sentAt ? "Send again" : "WhatsApp"}
        </button>
        {row.article && (
          <a href={trackingUrl(row.article)} target="_blank" rel="noopener noreferrer" title={`India Post tracking for ${row.article}`}>
            <Truck size={16} aria-hidden="true" /> India Post
          </a>
        )}
        <button type="button" className="is-more" aria-label="Message and more" title="Edit message, share, customer page" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <X size={17} aria-hidden="true" /> : <MoreHorizontal size={18} aria-hidden="true" />}
        </button>
      </div>
    </li>
  );
}
