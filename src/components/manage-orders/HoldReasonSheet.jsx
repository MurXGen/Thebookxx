"use client";
// Asked every time an order moves to "On hold by India Post": why wasn't it
// delivered? The answer goes into the "Hold Reason" column, so the customer's
// order page can say it. A next delivery date, if picked, goes into Delivery
// Date and keeps the note already there.
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { DELIVERY_DATE_COL, deliveryDateCell, istYmd, parseDeliveryDate } from "@/lib/deliveryEta";
import { HOLD_REASON_COL, HOLD_REASONS, holdNoteOf, holdReasonOf } from "@/lib/holdReasons";
import { fmtIstDay } from "./DeliveryDateSheet";
import "./DeliveryDateSheet.css";

const DAY = 86400000;
const NOTE_MAX = 140;
const ymdMs = (ymd) => Date.parse(`${ymd}T12:00:00+05:30`);
const offSunday = (ms) => (new Date(ms + 330 * 60000).getUTCDay() === 0 ? ms + DAY : ms);
const nameOf = (o) => String(o["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer";
const byId = (id) => HOLD_REASONS.find((r) => r.id === id);

// items: [{ order, hint }] (hint = India Post's own remark, when the file has one)
export default function HoldReasonSheet({ items, busy, onSave, onLater }) {
  const one = items.length === 1;
  const [today] = useState(() => istYmd(Date.now()));
  const [first] = useState(() => {
    const set = parseDeliveryDate(items[0].order);
    return { note: holdNoteOf(items[0].order), date: set.ms && istYmd(set.ms) >= today ? istYmd(set.ms) : "" };
  });
  // Order ID → reason id, filled from the note saved before or India Post's remark
  const [picks, setPicks] = useState(() =>
    Object.fromEntries(
      items.map(({ order, hint }) => [order["Order ID"], (holdReasonOf(hint) || holdReasonOf(holdNoteOf(order)))?.id || ""]),
    ),
  );
  const oneId = items[0].order["Order ID"];
  const [note, setNote] = useState(() => (one ? (holdReasonOf(items[0].hint)?.note || first.note) : ""));
  const [date, setDate] = useState(one ? first.date : "");

  const quick = [1, 2, 3, 5]
    .map((n) => ({ n, ms: offSunday(ymdMs(today) + n * DAY) }))
    .filter((q, i, all) => !i || q.ms !== all[i - 1].ms);
  const badDate = !!date && (!deliveryDateCell(date) || date < today);
  const fieldsOf = (order, text) => {
    const now = parseDeliveryDate(order);
    const moved = date && date !== (now.ms ? istYmd(now.ms) : "");
    return { [HOLD_REASON_COL]: text.trim(), ...(moved && { [DELIVERY_DATE_COL]: deliveryDateCell(date, now.note) }) };
  };
  const ready = one ? !!note.trim() : items.some((i) => picks[i.order["Order ID"]]);
  const left = one ? 0 : items.filter((i) => !picks[i.order["Order ID"]]).length;
  const reason = one ? byId(picks[oneId]) || holdReasonOf(note) : null;

  const pick = (r) => {
    setPicks({ [oneId]: r.id });
    setNote(r.note);
  };
  const save = () =>
    onSave(
      one
        ? [{ order: items[0].order, fields: fieldsOf(items[0].order, note) }]
        : items
            .filter((i) => picks[i.order["Order ID"]])
            .map((i) => ({ order: i.order, fields: fieldsOf(i.order, byId(picks[i.order["Order ID"]]).note) })),
    );

  return (
    <div className="dd-sheet">
      <div className="dd-body">
        {one ? (
          <>
            <div className="dd-field">
              <span className="dd-label" id="hr-why">Why wasn&apos;t it delivered?</span>
              <div className="dd-reasons" role="group" aria-labelledby="hr-why">
                {HOLD_REASONS.map((r) => (
                  <button key={r.id} type="button" className={picks[oneId] === r.id ? "on" : ""} aria-pressed={picks[oneId] === r.id} onClick={() => pick(r)}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="dd-field">
              <label className="dd-label" htmlFor="hr-note">Note for the customer</label>
              <textarea id="hr-note" rows={2} maxLength={NOTE_MAX} value={note} placeholder="Pick a reason, or type your own" onChange={(e) => setNote(e.target.value)} />
            </div>
          </>
        ) : (
          <div className="dd-field">
            <label className="hr-row hr-all">
              <b>Same reason for all</b>
              <select value="" onChange={(e) => e.target.value && setPicks(Object.fromEntries(items.map((i) => [i.order["Order ID"], e.target.value])))}>
                <option value="">Choose</option>
                {HOLD_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
            {items.map(({ order }) => {
              const id = order["Order ID"];
              return (
                <label key={id} className="hr-row">
                  <span>
                    <b>{nameOf(order)}</b>
                    <small>{id}</small>
                  </span>
                  <select value={picks[id]} onChange={(e) => setPicks({ ...picks, [id]: e.target.value })}>
                    <option value="">No reason yet</option>
                    {HOLD_REASONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                  </select>
                </label>
              );
            })}
          </div>
        )}

        <div className="dd-field">
          <span className="dd-label" id="hr-next">Next delivery try <i>(optional)</i></span>
          <div className="dd-quick" role="group" aria-labelledby="hr-next">
            <button type="button" className={date ? "" : "on"} aria-pressed={!date} onClick={() => setDate("")}>
              <b>Not set</b>
              <small>No change</small>
            </button>
            {quick.map(({ n, ms }) => {
              const v = istYmd(ms);
              return (
                <button key={n} type="button" className={date === v ? "on" : ""} aria-pressed={date === v} onClick={() => setDate(v)}>
                  <b>+{n} day{n > 1 ? "s" : ""}</b>
                  <small>{fmtIstDay(ms)}</small>
                </button>
              );
            })}
          </div>
          <input type="date" aria-label="Or pick a date" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
        </div>

        {one && (
          <div className="dd-preview" aria-live="polite">
            <small>On the customer&apos;s order page</small>
            {note.trim() ? (
              <>
                <b>{reason?.big || "On hold"}</b>
                <span>
                  {note.trim().replace(/\.$/, "")}. {reason?.help || "Message us and we'll sort it out"}.
                  {date && !badDate ? ` Next try: ${fmtIstDay(ymdMs(date))}.` : ""}
                </span>
              </>
            ) : (
              <span>Pick a reason to see the preview.</span>
            )}
          </div>
        )}
      </div>

      <div className="dd-foot">
        <button type="button" className="dd-reset" disabled={busy} onClick={onLater}>Later</button>
        <button type="button" className="dd-save" disabled={busy || !ready || badDate} onClick={save}>
          {busy ? <><Loader2 size={16} className="animate-spin" /> Saving…</> : one ? "Save reason" : left ? `Save ${items.length - left} of ${items.length}` : `Save for ${items.length} orders`}
        </button>
      </div>
    </div>
  );
}
