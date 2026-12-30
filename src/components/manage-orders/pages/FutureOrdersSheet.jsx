"use client";
// Orders page: orders dated ahead of now. They stay off the page until their
// date and time has passed; this is the short list behind the badge.
import { useState } from "react";
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { CalendarClock } from "lucide-react";
import "@/components/manage-orders/FileReview.css";
import "@/components/manage-orders/Pages.css";

const inHowLong = (ms) => {
  const m = Math.max(1, Math.ceil(ms / 60000));
  const say = (n, w) => `in ${n} ${w}${n === 1 ? "" : "s"}`;
  if (m < 60) return say(m, "minute");
  if (m < 48 * 60) return say(Math.round(m / 60), "hour");
  return say(Math.round(m / 1440), "day");
};

export default function FutureOrdersSheet({ p }) {
  const { futureOrders, getOrderDate, openEditModal, setFutureOpen } = p;
  const close = () => setFutureOpen(false);
  const [now] = useState(() => Date.now());
  return (
    <AdminSheet
      title="Future orders"
      sub="Each one joins the Orders page when its date and time has passed."
      icon={<CalendarClock />}
      size="s"
      onClose={close}
    >
      {futureOrders.length === 0 ? (
        <p>No orders are dated ahead.</p>
      ) : (
        <ul className="pg-list fo-list">
          {futureOrders.map((o) => {
            const at = getOrderDate(o);
            const books = (o.parsedBooks || []).reduce((t, b) => t + (Number(b.quantity) || 1), 0);
            return (
              <li key={o["Order ID"]}>
                <div>
                  <b>{String(o["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Order"}</b>
                  <small>
                    {o["Order ID"]} · ₹{(o.revenue || 0).toLocaleString("en-IN")}
                    {books > 0 && ` · ${books} book${books === 1 ? "" : "s"}`}
                  </small>
                  <small className="fo-when">
                    Shows{" "}
                    {at.toLocaleString("en-IN", {
                      day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
                    })}{" "}
                    · {inHowLong(at - now)}
                  </small>
                </div>
                <button
                  type="button"
                  className="fr-btn"
                  onClick={() => {
                    close();
                    openEditModal(o);
                  }}
                  aria-label={`Edit order ${o["Order ID"]}`}
                >
                  Edit
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </AdminSheet>
  );
}
