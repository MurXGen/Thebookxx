"use client";
// Settings: every page and tool that isn't one of the daily tabs.
import { useState } from "react";
import Link from "next/link";
import {
  BarChart3, Bell, BellRing, Calculator, CheckCircle, ChevronRight, ExternalLink, Gift, History, IndianRupee, Layers, LogOut, MapPin, Moon,
  Package, Printer, Radar, ScanLine, Search, ShoppingBag, Sparkles, StickyNote, Sun, Tag, Timer, Truck, Users, Wallet,
} from "lucide-react";
import "./FileReview.css";
import "./Pages.css";

// [key, icon, title, what it does, tab, sub-tab]
const GROUPS = [
  ["Orders and shipping", [
    ["scan", ScanLine, "Scan orders", "Scan a label, add tracking and weight", "scan"],
    ["dispatch", Package, "Dispatch", "Weigh, add tracking, print labels", "book", "queue"],
    ["batch", Printer, "Batch labels", "Labels for a list of order IDs", "batch"],
    ["postbook", Truck, "Post bookings", "India Post charges, cities and weights", "postbook"],
    ["ipmerge", Layers, "Merge India Post files", "Join files from different devices", "ipmerge"],
  ]],
  ["Tracking and follow-ups", [
    ["parcel", MapPin, "Parcel updates", "Tell customers where their parcel is", "parcel"],
    ["live", Radar, "Live status", "India Post status for shipped orders", "live"],
    ["paid", IndianRupee, "Mark paid", "Money received from a COD bill", "paid"],
    ["deliv", CheckCircle, "Mark delivered", "Delivered and out for delivery, from a file", "deliv"],
    ["slog", History, "Status log", "Every status change, day by day", "slog"],
    ["carts", ShoppingBag, "Abandoned carts", "Bags left behind, message on WhatsApp", "carts"],
    ["tnotes", StickyNote, "Team notes", "Shared with everyone who signs in", "notes"],
  ]],
  ["Customers", [
    ["lookup", Search, "Customer lookup", "All orders and the wallet for one number", "lookup"],
    ["users", Users, "Users", "Every customer, wallet and message", "users", "customers"],
    ["ustats", BarChart3, "Customer numbers", "Repeat buyers and wallet money owed", "users", "stats"],
    ["reviews", Gift, "Review rewards", "Approve and credit review posts", "users", "reviews"],
    ["visitors", Timer, "Visitors", "What people leave in their bags", "timers"],
    ["rewards", Sparkles, "Scratch and gifts", "Who scratched, skipped or claimed gifts", "rewards"],
  ]],
  ["Store and money", [
    ["product", Tag, "Create product", "A price link for one customer", "product"],
    ["utm", ExternalLink, "UTM links", "See which posts bring visitors", "utm"],
    ["collect", IndianRupee, "Collections", "Money received, COD due, cheques", "collect"],
    ["tx", Wallet, "Transactions", "Payments ledger", "/manage-orders/transactions"],
  ]],
  ["Tools", [
    ["notes", StickyNote, "Quick notes", "Only on this device", "!notes"],
    ["calc", Calculator, "Calculator", "Quick sums and margins", "!calc"],
  ]],
];
const KEY = "mo_st_use"; // taps on this device: the most used rise to the top
const readUse = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
};

export default function SettingsList({ onOpen, onTool, counts, dark, onDark, notify, notifyBlocked, onNotify, onLock }) {
  const [q, setQ] = useState("");
  const [use] = useState(readUse);
  const t = q.trim().toLowerCase();
  const hit = (...s) => !t || s.join(" ").toLowerCase().includes(t);
  const top = t ? [] : GROUPS.flatMap((g) => g[1]).filter((i) => use[i[0]] > 0).sort((a, b) => use[b[0]] - use[a[0]]).slice(0, 4);
  const groups = [...(top.length > 1 ? [["Most used", top]] : []), ...GROUPS].map(([g, items]) => [g, items.filter((i) => hit(i[2], i[3]))]).filter((g) => g[1].length);
  const go = (i) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...use, [i[0]]: (use[i[0]] || 0) + 1 }));
    } catch {}
    if (i[4][0] === "!") onTool(i[4].slice(1));
    else if (i[4][0] !== "/") onOpen(i[4], i[5]);
  };
  const row = (i) => {
    const Icon = i[1];
    const inner = (
      <>
        <Icon size={20} aria-hidden="true" />
        <span><b>{i[2]}</b><small>{i[3]}</small></span>
        {counts[i[0]] > 0 && <em>{counts[i[0]] > 99 ? "99+" : counts[i[0]]}</em>}
        <ChevronRight size={17} className="se-go" aria-hidden="true" />
      </>
    );
    return i[4][0] === "/" ? <Link key={i[0]} href={i[4]} className="se-row" onClick={() => go(i)}>{inner}</Link> : <button key={i[0]} type="button" className="se-row" onClick={() => go(i)}>{inner}</button>;
  };
  const prefs = hit("dark mode", "notifications alerts", "lock sign out", "preferences this device");
  const DarkIcon = dark ? Sun : Moon;
  const BellIcon = notify ? BellRing : Bell;
  return (
    <div className="fr se">
      <label className="pg-find"><Search size={17} /><input type="search" placeholder="Search settings" aria-label="Search settings" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="se-grid">
        {groups.map(([g, items]) => (
          <section key={g} className={`fr-sec${g === "Most used" ? " se-top" : ""}`}><h2>{g}</h2><div>{items.map(row)}</div></section>
        ))}
        {prefs && (
          <section className="fr-sec">
            <h2>This device</h2>
            <div>
              <button type="button" className="se-row" role="switch" aria-checked={dark} onClick={onDark}><DarkIcon size={20} /><span><b>Dark mode</b><small>{dark ? "On" : "Off"}</small></span><i className="se-sw" /></button>
              <button type="button" className="se-row" role="switch" aria-checked={notify} onClick={onNotify}><BellIcon size={20} /><span><b>Notifications</b><small>{notify ? "On, even when this page is closed" : notifyBlocked ? "Blocked. Allow them in your browser's site settings" : "New orders and team notes"}</small></span><i className="se-sw" /></button>
              <button type="button" className="se-row is-bad" onClick={onLock}><LogOut size={20} /><span><b>Lock</b><small>Asks for the code next time</small></span></button>
            </div>
          </section>
        )}
      </div>
      {!groups.length && !prefs && <p className="pg-empty">Nothing matches “{q}”.</p>}
    </div>
  );
}
