"use client";

// The admin's frame: sidebar on desktop, bottom bar on phones. Same look as the
// store (highlighter logo, marker stroke behind the open tab, `tbx-bn-*` bar).
// Both are memoised: typing in a search box or opening a card doesn't redraw
// them. Pass stable callbacks (page.js keeps them in a ref).

import "../MobileBottomNav.styles.css";
import "./AdminFrame.css";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ExternalLink, Moon, PanelLeft, PanelLeftClose, Search, Sun } from "lucide-react";

const n99 = (n) => (n > 99 ? "99+" : n);

export function AdminLogo({ short = false }) {
  return (
    <span className="af-logo" aria-label="TheBookX">
      <span aria-hidden="true">
        {short ? "" : "TheBook"}
        <i>X</i>
      </span>
    </span>
  );
}

// Keeps its own clock, so "Synced 3 min ago" moves without redrawing the page.
function Synced({ at }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const mins = at ? Math.max(0, Math.round((now - at) / 60000)) : null;
  return (
    <small title="Orders last loaded from the sheet">
      <i className={mins !== null && mins < 10 ? "live" : ""} aria-hidden="true" />
      {mins === null ? "Loading…" : mins === 0 ? "Synced just now" : `Synced ${mins} min ago`}
    </small>
  );
}

export const AdminRail = memo(function AdminRail({
  tabs, // [{ key, label, Icon }], the last one sits under "More"
  current,
  orders = 0,
  toConfirm = 0,
  collapsed,
  dark,
  syncedAt,
  onGo,
  onCollapse,
  onTheme,
}) {
  const row = (t) => {
    const on = t.key === current;
    const n = t.key === "orders" ? orders : t.key === "confirm" ? toConfirm : 0;
    return (
      <button
        key={t.key}
        type="button"
        className={`af-row${on ? " on" : ""}`}
        data-tip={t.label}
        aria-label={n ? `${t.label}, ${n}` : t.label}
        aria-current={on ? "page" : undefined}
        onClick={() => onGo(t.key)}
      >
        <t.Icon size={19} strokeWidth={on ? 2.1 : 1.8} aria-hidden="true" />
        <span>{t.label}</span>
        {n > 0 && <b className={t.key === "confirm" ? "due" : ""}>{n99(n)}</b>}
      </button>
    );
  };
  const flip = collapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <aside className={`af-rail${collapsed ? " slim" : ""}`} aria-label="Dashboard sections">
      <div className="af-rail-top">
        {!collapsed && <AdminLogo />}
        <button type="button" className="af-ic" onClick={onCollapse} aria-label={flip} title={flip}>
          {collapsed ? <PanelLeft size={19} /> : <PanelLeftClose size={19} />}
        </button>
      </div>
      <nav className="af-rows">{tabs.slice(0, -1).map(row)}</nav>
      <nav className="af-rows more" aria-label="More">
        {tabs.slice(-1).map(row)}
        <Link href="/" className="af-row" data-tip="Open store">
          <ExternalLink size={19} strokeWidth={1.8} aria-hidden="true" />
          <span>Open store</span>
        </Link>
      </nav>
      <div className="af-acct">
        <span className="af-acct-t">
          <b>Admin</b>
          <Synced key={syncedAt} at={syncedAt} />
        </span>
        <button
          type="button"
          className="af-ic"
          onClick={onTheme}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          title={dark ? "Light mode" : "Dark mode"}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </aside>
  );
});

export const AdminBottomNav = memo(function AdminBottomNav({ tabs, current, toConfirm = 0, onGo }) {
  return (
    <nav className="af-bottom" aria-label="Dashboard sections">
      {tabs.map((t) => {
        const on = t.key === current;
        const n = t.key === "confirm" ? toConfirm : 0;
        return (
          <button
            key={t.key}
            type="button"
            className={`tbx-bn-item${on ? " active going" : ""}`}
            aria-current={on ? "page" : undefined}
            aria-label={n ? `${t.label}, ${n} waiting` : t.label}
            onClick={() => onGo(t.key)}
          >
            <span className="tbx-bn-ic">
              <t.Icon size={21} strokeWidth={on ? 2 : 1.75} aria-hidden="true" />
              {n > 0 && <span className="tbx-bn-badge">{n99(n)}</span>}
            </span>
            <span className="tbx-bn-label">{t.short}</span>
          </button>
        );
      })}
    </nav>
  );
});

const noSub = () => () => {};
const onNet = (cb) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
export function OfflineNote() {
  const online = useSyncExternalStore(onNet, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div className="af-offline" role="status">
      No internet. Changes won’t save until you’re back online.
    </div>
  );
}

// The search button: "⌘K" on a Mac, "Ctrl K" elsewhere.
export function FindButton({ onClick }) {
  const mac = useSyncExternalStore(noSub, () => /Mac/i.test(navigator.platform), () => true);
  return (
    <button type="button" className="af-find" onClick={onClick} aria-label="Quick find" aria-keyshortcuts="Meta+K Control+K">
      <Search size={18} aria-hidden="true" />
      <span>Quick find</span>
      <kbd>{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
