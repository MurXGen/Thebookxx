"use client";
// Set or move an order's delivery date, with a note for the customer.
// Used by the order cards (one order) and Orders → Actions (many orders).
import { useMemo, useState } from "react";
import { CalendarClock, Loader2, X } from "lucide-react";
import {
  addrFromOrder,
  deliveryDateCell,
  fmtEtaDate,
  istYmd,
  orderEtaWindow,
  parseDeliveryDate,
} from "@/lib/deliveryEta";
import "./DeliveryDateSheet.css";

const DAY = 86400000;
const NOTE_MAX = 140;
const REASONS = [
  ["Heavy rain", "Heavy rain is slowing deliveries in your area"],
  ["Post office delay", "India Post is running late because of high parcel volume"],
  ["Holidays", "Festival holidays at the post office"],
  ["Book arriving late", "One of your books is arriving at our warehouse late"],
];

// Noon in India on a "YYYY-MM-DD" day.
const ymdMs = (ymd) => Date.parse(`${ymd}T12:00:00+05:30`);
// An instant as "Wed 30 Dec" in India time.
export const fmtIstDay = (ms) => fmtEtaDate(new Date(ms + 330 * 60000));

// No deliveries on Sunday: a quick pick landing there moves to Monday.
const offSunday = (ms) => (new Date(ms + 330 * 60000).getUTCDay() === 0 ? ms + DAY : ms);

// Thunder orders carry their promised day in the Delivery Type ("… by Sun 27
// Dec"), which is what the customer's order page shows.
const thunderBy = (order, placedMs) => {
  const m = String(order["Delivery Type"] || "").match(/thunder.*by\s+\w{3}\s+(\d{1,2})\s+([A-Za-z]{3})/i);
  if (!m) return 0;
  const from = placedMs || Date.now();
  const at = (y) => parseDeliveryDate(`${m[1]} ${m[2]} ${y}`).ms;
  const year = new Date(from).getFullYear();
  const ms = at(year);
  return ms && ms < from - DAY ? at(year + 1) : ms;
};

// What the customer sees now: the date set by hand, else the estimate.
export const currentDelivery = (order, placedMs, express) => {
  const set = parseDeliveryDate(order);
  const win = orderEtaWindow({ placedMs, addr: addrFromOrder(order), express, setMs: set.ms });
  const by = set.ms || thunderBy(order, placedMs) || win.by;
  return { by, isSet: !!set.ms, note: set.note, late: !!by && Date.now() > by + DAY };
};

// items: [{ order, now: currentDelivery(...) }]
export default function DeliveryDateSheet({ items, busy, onSave, onClose }) {
  const one = items.length === 1 ? items[0] : null;
  const [today] = useState(() => istYmd(Date.now()));
  // Quick picks count from the date shown now, or from today once it's past.
  const base = useMemo(() => Math.max(one?.now.by || 0, ymdMs(today)), [one, today]);
  const [date, setDate] = useState(one?.now.isSet ? istYmd(one.now.by) : "");
  const [note, setNote] = useState(one?.now.note || "");
  // Two picks can meet on the same Monday: keep the first.
  const quick = [2, 3, 5, 7]
    .map((n) => ({ n, ms: offSunday(base + n * DAY) }))
    .filter((q, i, all) => !i || q.ms !== all[i - 1].ms);
  const valid = !!deliveryDateCell(date) && date >= today;
  const unchanged = !!one?.now.isSet && date === istYmd(one.now.by) && note.trim() === one.now.note;
  const name = String(one?.order["Customer Name"] || "").replace(/\s*\(unconfirmed\)\s*/i, "").trim();
  const setCount = items.filter((i) => i.now.isSet).length;

  return (
    <div className="dd-sheet">
      <div className="dd-head">
        <span className="dd-head-ic" aria-hidden="true">
          <CalendarClock size={18} />
        </span>
        <div>
          <h3>{one?.now.isSet ? "Change delivery date" : "Extend delivery date"}</h3>
          <p>{one ? `${name || "Customer"} · ${one.order["Order ID"]}` : `${items.length} orders`}</p>
        </div>
        <button type="button" className="dd-x" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="dd-body">
        {one && (
          <div className="dd-now">
            <span>
              <small>Customer sees now</small>
              <b>{one.now.by ? fmtIstDay(one.now.by) : "No date"}</b>
            </span>
            <em className={one.now.late ? "late" : ""}>
              {one.now.late ? "Date has passed" : one.now.isSet ? "Set by you" : "Estimated"}
            </em>
          </div>
        )}

        <div className="dd-field">
          <span className="dd-label" id="dd-quick">
            {one && base > ymdMs(today) ? "Extend by" : "Days from today"}
          </span>
          <div className="dd-quick" role="group" aria-labelledby="dd-quick">
            {quick.map(({ n, ms }) => {
              const v = istYmd(ms);
              return (
                <button
                  key={n}
                  type="button"
                  className={date === v ? "on" : ""}
                  aria-pressed={date === v}
                  onClick={() => setDate(v)}
                >
                  <b>+{n} days</b>
                  <small>{fmtIstDay(ms)}</small>
                </button>
              );
            })}
          </div>
        </div>

        <label className="dd-field">
          <span className="dd-label">Or pick a date</span>
          <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
        </label>

        <div className="dd-field">
          <label className="dd-label" htmlFor="dd-note">
            Note for the customer <i>(optional)</i>
          </label>
          <textarea
            id="dd-note"
            rows={2}
            maxLength={NOTE_MAX}
            value={note}
            placeholder="Why it's taking longer"
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="dd-reasons">
            {REASONS.map(([label, text]) => (
              <button
                key={label}
                type="button"
                className={note === text ? "on" : ""}
                aria-pressed={note === text}
                onClick={() => setNote(text)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="dd-preview" aria-live="polite">
          <small>On the customer&apos;s order page and tracking link</small>
          {valid ? (
            <>
              <b>Reaches you by {fmtIstDay(ymdMs(date))}</b>
              <span>
                Delivery date updated
                {note.trim() ? ` · ${note.trim()}` : ""}
              </span>
            </>
          ) : (
            <span>{date ? "Choose today or a later date." : "Pick a date to see the preview."}</span>
          )}
        </div>
      </div>

      <div className="dd-foot">
        {setCount > 0 && (
          <button type="button" className="dd-reset" disabled={busy} onClick={() => onSave("")}>
            Use estimate
          </button>
        )}
        <button
          type="button"
          className="dd-save"
          disabled={busy || !valid || unchanged}
          onClick={() => onSave(deliveryDateCell(date, note))}
        >
          {busy ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Saving…
            </>
          ) : one ? (
            "Save date"
          ) : (
            `Save for ${items.length} orders`
          )}
        </button>
      </div>
    </div>
  );
}
