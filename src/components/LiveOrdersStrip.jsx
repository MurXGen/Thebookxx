"use client";
import "./LiveOrdersStrip.styles.css";

import { useEffect, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { fetchRealOrders } from "@/utils/liveOrders";

// One line of recent orders above the buy bar, changing every few seconds.
// Real orders only (first name and city, see /api/live-orders). None to show
// = no line.
export default function LiveOrdersStrip() {
  const [orders, setOrders] = useState([]);
  const [i, setI] = useState(0);

  useEffect(() => {
    let alive = true;
    fetchRealOrders().then((list) => alive && setOrders(list));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (orders.length < 2) return;
    const t = setInterval(() => !document.hidden && setI((p) => (p + 1) % orders.length), 4200);
    return () => clearInterval(t);
  }, [orders.length]);

  const o = orders[i];
  if (!o) return null;
  return (
    <p className="lo">
      <ShoppingBag size={17} aria-hidden="true" />
      <span className="lo-row" key={i}>
        <span className="lo-say">
          <b>{o.name}</b> ordered ₹{o.amount} of books
        </span>
        <time>{o.timeLabel}</time>
      </span>
    </p>
  );
}
