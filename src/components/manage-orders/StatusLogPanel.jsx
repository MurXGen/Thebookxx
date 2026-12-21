"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Download, History, Search, Upload } from "lucide-react";
import AdminSheet from "./AdminSheet";
import {
  deviceName,
  getServerStatusLog,
  getStatusLog,
  groupByOrder,
  importCsvText,
  setDeviceName,
  subscribeStatusLog,
  toCsv,
} from "./statusLog";
import "./StatusLogPanel.css";

const useStatusLog = () => useSyncExternalStore(subscribeStatusLog, getStatusLog, getServerStatusLog);
const PAGE = 40;

const tone = (s) =>
  /deleted|cancel|return|rto/i.test(s)
    ? "bad"
    : /delivered|money received|refunded/i.test(s)
      ? "good"
      : /hold|pending|unconfirm|refund/i.test(s)
        ? "warn"
        : "info";
const when = (ts) =>
  new Date(ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const timeOf = (ts) => new Date(ts).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

// Split a newest-first list into day sections: Today, Yesterday, then dates.
const dayKey = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
const dayLabel = (ts) => {
  const d = new Date(ts);
  const t = new Date();
  const y = new Date();
  y.setDate(t.getDate() - 1);
  const full = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  if (dayKey(ts) === dayKey(t.getTime())) return { main: "Today", sub: full };
  if (dayKey(ts) === dayKey(y.getTime())) return { main: "Yesterday", sub: full };
  return { main: d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }), sub: String(d.getFullYear()) };
};
const byDay = (items, tsOf) => {
  const out = [];
  items.forEach((it) => {
    const k = dayKey(tsOf(it));
    const last = out[out.length - 1];
    if (last && last.k === k) last.items.push(it);
    else out.push({ k, ts: tsOf(it), items: [it] });
  });
  return out;
};
function DayHead({ ts, count }) {
  const l = dayLabel(ts);
  return (
    <h3 className="sl-day-h">
      <span className="sl-day-main">{l.main}</span>
      <span className="sl-day-sub">{l.sub}</span>
      <span className="sl-day-n">{count}</span>
    </h3>
  );
}

function Change({ e, showOrder, onOpenOrder, timeOnly }) {
  return (
    <li className="sl-change">
      <i className={`sl-dot is-${tone(e.to)}`} aria-hidden="true" />
      <div>
        {showOrder && (
          <button type="button" className="sl-order" onClick={() => onOpenOrder?.(e.oid)} title="Find this order">
            {e.name || e.oid}
          </button>
        )}
        <span className="sl-move">
          {e.from ? `${e.from} → ` : ""}
          <b>{e.to}</b>
        </span>
        <small>
          {timeOnly ? timeOf(e.ts) : when(e.ts)}
          {e.device ? ` · ${e.device}` : ""}
          {showOrder && e.name ? ` · ${e.oid}` : ""}
        </small>
      </div>
    </li>
  );
}

// Order card: "3 changes" button that opens the order's own history.
export function StatusHistoryButton({ oid, onOpen }) {
  const { entries } = useStatusLog();
  const n = useMemo(() => entries.reduce((t, e) => t + (e.oid === String(oid) ? 1 : 0), 0), [entries, oid]);
  if (!n) return null;
  return (
    <button
      type="button"
      className="sl-cardbtn"
      title="Status history"
      aria-label={`Status history: ${n} change${n === 1 ? "" : "s"}`}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      <History size={13} aria-hidden="true" /> {n}
    </button>
  );
}

export function StatusHistorySheet({ order, onClose }) {
  const { entries, ready } = useStatusLog();
  const oid = String(order["Order ID"] || "");
  const list = entries.filter((e) => e.oid === oid);
  return (
    <AdminSheet title="Status history" onClose={onClose}>
      <div className="sl-sheet">
        <p className="sl-sub">
          {String(order["Customer Name"] || "Order").replace(/\s*\(unconfirmed\)\s*/i, "")} · {oid}
        </p>
        {list.length ? (
          <ol className="sl-changes">
            {list.map((e) => (
              <Change key={e.id} e={e} />
            ))}
          </ol>
        ) : (
          <p className="sl-empty">
            {ready ? "No changes recorded for this order yet. New changes on this device show up here." : "Loading…"}
          </p>
        )}
      </div>
    </AdminSheet>
  );
}

export default function StatusLogPanel({ showToast, onOpenOrder }) {
  const { entries, ready } = useStatusLog();
  const [view, setView] = useState("orders");
  const [q, setQ] = useState("");
  const [days, setDays] = useState("all");
  const [to, setTo] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState(() => deviceName());
  const fileRef = useRef(null);

  const statuses = useMemo(() => [...new Set(entries.map((e) => e.to))].sort(), [entries]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let since = 0;
    if (days !== "all") {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (Number(days) - 1));
      since = d.getTime();
    }
    return entries.filter(
      (e) => e.ts >= since && (to === "all" || e.to === to) && (!s || `${e.oid} ${e.name} ${e.device}`.toLowerCase().includes(s)),
    );
  }, [entries, q, days, to]);
  // Orders sorted by their latest change, so each sits under that change's day.
  const groups = useMemo(
    () => [...groupByOrder(list)].sort((a, b) => (b.items[0]?.ts || 0) - (a.items[0]?.ts || 0)),
    [list],
  );
  const filtered = list.length !== entries.length;
  const rows = view === "orders" ? groups : list;

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([toCsv(list)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    const d = new Date();
    a.href = url;
    a.download = `status-log-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast(`Exported ${list.length} change${list.length === 1 ? "" : "s"}`, "success");
  };
  const importFiles = async (files) => {
    if (!files.length) return;
    setBusy(true);
    const sum = { added: 0, dup: 0, bad: 0 };
    try {
      for (const f of files) {
        if (f.size > 20 * 1024 * 1024) throw new Error(`${f.name} is too big (20 MB at most).`);
        const r = await importCsvText(await f.text());
        Object.keys(sum).forEach((k) => {
          sum[k] += r[k];
        });
      }
      showToast(
        `${sum.added} new change${sum.added === 1 ? "" : "s"} added` +
          (sum.dup ? ` · ${sum.dup} already here` : "") +
          (sum.bad ? ` · ${sum.bad} unreadable row${sum.bad === 1 ? "" : "s"} skipped` : ""),
        sum.bad ? "warning" : "success",
      );
    } catch (e) {
      showToast((sum.added ? `${sum.added} added, then: ` : "") + (e.message || "Couldn't import that file."), "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const pick = (fn) => (e) => {
    fn(e.target.value);
    setShown(PAGE);
  };

  return (
    <section className="sl-panel" aria-label="Status log">
      <div className="sl-head">
        <div>
          <h2>Status log</h2>
          <p className="sl-sub">
            {entries.length.toLocaleString("en-IN")} change{entries.length === 1 ? "" : "s"}, saved in this browser
          </p>
        </div>
        <div className="sl-io">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            multiple
            hidden
            onChange={(e) => importFiles([...e.target.files])}
          />
          <button type="button" className="sl-btn" disabled={busy || !ready} onClick={() => fileRef.current?.click()}>
            <Upload size={15} aria-hidden="true" /> {busy ? "Importing…" : "Import CSV"}
          </button>
          <button type="button" className="sl-btn is-main" disabled={!list.length} onClick={exportCsv}>
            <Download size={15} aria-hidden="true" /> {filtered ? `Export ${list.length} shown` : "Export CSV"}
          </button>
        </div>
      </div>

      {entries.length > 0 && (
        <div className="sl-filters">
          <label className="sl-search">
            <Search size={15} aria-hidden="true" />
            <input type="search" placeholder="Search name or order ID" aria-label="Search the status log" value={q} onChange={pick(setQ)} />
          </label>
          <select aria-label="Date" value={days} onChange={pick(setDays)}>
            <option value="all">All time</option>
            <option value="1">Today</option>
            <option value="7">7 days</option>
            <option value="30">30 days</option>
          </select>
          <select aria-label="New status" value={to} onChange={pick(setTo)}>
            <option value="all">Any status</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="sl-view" role="group" aria-label="View">
            {[
              ["orders", "By order"],
              ["all", "All changes"],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={view === k}
                onClick={() => {
                  setView(k);
                  setShown(PAGE);
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      {!ready ? (
        <p className="sl-empty">Loading…</p>
      ) : !rows.length ? (
        <p className="sl-empty">
          {entries.length
            ? "No changes match these filters."
            : "Nothing here yet. Change an order's status and it's recorded here, or import a CSV from another device."}
        </p>
      ) : view === "orders" ? (
        <div className="sl-days">
          {byDay(groups.slice(0, shown), (g) => g.items[0].ts).map((day) => (
            <section key={day.k} className="sl-day">
              <DayHead
                ts={day.ts}
                count={`${day.items.length} order${day.items.length === 1 ? "" : "s"}`}
              />
              <ul className="sl-list">
                {day.items.map((g) => {
                  const last = g.items[0];
                  return (
                    <li key={g.oid}>
                      <details>
                        <summary>
                          <i className={`sl-dot is-${tone(last.to)}`} aria-hidden="true" />
                          <span className="sl-who">
                            <b>{g.name || g.oid}</b>
                            <small>
                              {g.name ? `${g.oid} · ` : ""}
                              {g.items.length} change{g.items.length === 1 ? "" : "s"}
                            </small>
                          </span>
                          <span className="sl-last">
                            <b>{last.to}</b>
                            <small>{timeOf(last.ts)}</small>
                          </span>
                          <ChevronDown size={15} aria-hidden="true" className="sl-chev" />
                        </summary>
                        <ol className="sl-changes">
                          {g.items.map((e) => (
                            <Change key={e.id} e={e} />
                          ))}
                        </ol>
                        <button type="button" className="sl-find" onClick={() => onOpenOrder?.(g.oid)}>
                          Find this order
                        </button>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="sl-days">
          {byDay(list.slice(0, shown), (e) => e.ts).map((day) => (
            <section key={day.k} className="sl-day">
              <DayHead
                ts={day.ts}
                count={`${day.items.length} change${day.items.length === 1 ? "" : "s"}`}
              />
              <ol className="sl-changes is-flat">
                {day.items.map((e) => (
                  <Change key={e.id} e={e} showOrder timeOnly onOpenOrder={onOpenOrder} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
      {rows.length > shown && (
        <button type="button" className="sl-btn sl-more" onClick={() => setShown((n) => n + PAGE)}>
          Show more ({rows.length - shown} left)
        </button>
      )}

      <label className="sl-device">
        This device is called
        <input
          value={device}
          maxLength={40}
          onChange={(e) => setDevice(e.target.value)}
          onBlur={() => {
            setDeviceName(device);
            setDevice(deviceName());
          }}
        />
      </label>
    </section>
  );
}
