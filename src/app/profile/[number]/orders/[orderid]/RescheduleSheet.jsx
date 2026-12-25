"use client";
// Ask for a later delivery day. Sends the request on WhatsApp; the team confirms it.
import "./RescheduleSheet.styles.css";
import { useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import Sheet from "@/components/UI/Sheet";

const WHY = ["I'm travelling", "Nobody at home", "It's a gift for that day"];
const DAY = 86400000;

// Kept inside the order's note, so the team sees it in Manage Orders too.
const TAG = /\s*\[Deliver on ([^\]]+)\]/;
export const askedDay = (note) => String(note || "").match(TAG)?.[1] || "";
export const plainNote = (note) => String(note || "").replace(TAG, "").trim();
export const withDay = (note, day) => `${plainNote(note)}${day ? ` [Deliver on ${day}]` : ""}`.trim();

/** Only while the parcel is still with us: not in transit, out, delivered or cancelled. */
export function canReschedule(status, liveIdx = null) {
  if (/transit|out\s*for|deliver|money received|cancel|return|refund|reject|closed|unconfirmed|pending|failed|\brto\b|\blost\b/i.test(String(status || "")))
    return false;
  return !(liveIdx >= 2);
}

/** 14 days to pick from, starting after the day it is expected. No Sundays (no post). */
export function dayChoices(expected, now = Date.now()) {
  const d = new Date(Math.max(expected || 0, now));
  d.setHours(12, 0, 0, 0);
  const out = [];
  while (out.length < 14) {
    d.setTime(d.getTime() + DAY);
    if (d.getDay() !== 0) out.push(new Date(d));
  }
  return out;
}
export const dayText = (d) =>
  d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).replace(/,/g, "");

export default function RescheduleSheet({ expected, current, onClose, onSend }) {
  const [days] = useState(() => dayChoices(expected));
  const [day, setDay] = useState(() => days.map(dayText).find((t) => t === current) || "");
  const [why, setWhy] = useState("");
  return (
    <Sheet
      onClose={onClose}
      title="Pick a new day"
      sub={expected ? `Expected by ${new Date(expected).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}. Choose any day after that.` : "When should it reach you?"}
      className="rsd"
    >
      <div className="rsd-days" role="group" aria-label="New delivery day">
        {days.map((d) => {
          const t = dayText(d);
          return (
            <button key={t} type="button" className={day === t ? "on" : ""} aria-pressed={day === t} aria-label={t} onClick={() => setDay(t)} data-no-busy>
              <small>{d.toLocaleDateString("en-IN", { weekday: "short" })}</small>
              <b>{d.getDate()}</b>
              <small>{d.toLocaleDateString("en-IN", { month: "short" })}</small>
            </button>
          );
        })}
      </div>
      <h3>
        Reason <span>(optional)</span>
      </h3>
      <div className="rsd-why">
        {WHY.map((w) => (
          <button key={w} type="button" className={why === w ? "on" : ""} aria-pressed={why === w} onClick={() => setWhy(why === w ? "" : w)} data-no-busy>
            {w}
          </button>
        ))}
      </div>
      <div className="rsd-foot">
        <button type="button" className="rsd-go" disabled={!day} onClick={() => onSend(day, why)}>
          <FaWhatsapp size={20} /> {day ? "Send on WhatsApp" : "Pick a day first"}
        </button>
        <p>We&apos;ll confirm the new day on WhatsApp.</p>
      </div>
    </Sheet>
  );
}
