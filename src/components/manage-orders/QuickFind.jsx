"use client";

// Quick find: jump to any page, or to one order, from anywhere in the admin.
// ⌘K / Ctrl+K, "/" or the search button in the top bar. Reads the orders that
// are already loaded, so it never calls the sheet.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search, UserRound, X } from "lucide-react";

// Other words people use for a page.
const ALSO = {
  analytics: "analytics sales revenue profit dashboard",
  confirm: "accept reject unconfirmed new",
  track: "paste match tracking notify",
  book: "queue pack labels scan",
  users: "customers wallets reviews",
  timers: "live online shoppers analytics",
  rewards: "scratch card skipped source gift claimed wallet popup",
  batch: "print pdf",
  live: "india post tracking",
  paid: "cod cash money",
  deliv: "delivered complete out for delivery",
  carts: "bags whatsapp nudge",
  notes: "reminders",
  postbook: "india post charges weight cost",
  parcel: "where reached whatsapp update",
  collect: "money cod cheque payment due",
  lookup: "phone number history wallet",
  slog: "history changes",
  scan: "barcode weigh tracking",
  ipmerge: "excel xlsx india post combine",
  product: "add book",
  utm: "campaign links ads",
};
const RECENT = "mo_recent_pages";
export const notePage = (key) => {
  try {
    const old = JSON.parse(localStorage.getItem(RECENT) || "[]");
    localStorage.setItem(RECENT, JSON.stringify([key, ...old.filter((k) => k !== key)].slice(0, 5)));
  } catch {}
};
const recentPages = () => {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const digits = (v) => String(v || "").replace(/\D/g, "");
const has = (text, words) => words.every((w) => text.includes(w));

function findOrders(orders, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const num = digits(q);
  // "98765 43210", "+91 98…" or the end of an order ID
  const numeric = num.length >= 3 && /^[\d\s+#-]+$/.test(q);
  const code = q.replace(/[\s#]/g, "").toLowerCase();
  const phone = num.length > 10 ? num.slice(-10) : num;
  const hits = [];
  for (const o of orders) {
    const name = String(o["Customer Name"] || "").toLowerCase();
    const id = String(o["Order ID"] || "").toLowerCase();
    let rank = 0;
    if (code.length >= 3 && (id === code || id.endsWith(code))) rank = 5;
    else if (code.length >= 4 && String(o["Shipping ID"] || "").toLowerCase().includes(code)) rank = 4;
    else if (numeric && digits(o["Phone Number"]).includes(phone)) rank = 3;
    else if (!numeric && has(name, words)) rank = name.startsWith(words[0]) ? 3 : 2;
    else if (code.length >= 4 && id.includes(code)) rank = 1;
    if (rank) hits.push([rank, hits.length, o]);
  }
  // Best match first; within a rank keep the page's own order (newest first).
  return hits.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((h) => h[2]);
}

export default function QuickFind({
  pages, // [{ key, label, Icon }]
  orders,
  dateOf,
  todo = [], // [{ key, label, n, Icon }] things waiting now
  actions = [], // [{ label, Icon, run }]
  onPage,
  onOrder,
  onCustomer,
  onClose,
}) {
  const box = useRef(null);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const dq = useDeferredValue(q.trim());

  useEffect(() => {
    const el = box.current;
    const old = document.body.style.overflow;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, []);

  const byDate = useMemo(
    () => [...orders].sort((a, b) => (dateOf(b)?.getTime() || 0) - (dateOf(a)?.getTime() || 0)),
    [orders, dateOf],
  );
  const { groups, more } = useMemo(() => {
    const page = (p) => ({ id: `p-${p.key}`, Icon: p.Icon, label: p.label, run: () => onPage(p.key) });
    const act = (a) => ({ id: `a-${a.label}`, Icon: a.Icon, label: a.label, run: a.run });
    if (!dq) {
      const seen = recentPages();
      return {
        more: 0,
        groups: [
          { title: "Waiting now", rows: todo.filter((t) => t.n > 0).map((t) => ({ id: `t-${t.key}`, Icon: t.Icon, label: t.label, n: t.n, run: () => onPage(t.key) })) },
          { title: "Recent", rows: seen.map((k) => pages.find((p) => p.key === k)).filter(Boolean).slice(0, 4).map(page) },
          { title: "Do", rows: actions.map(act) },
          { title: "All pages", rows: pages.filter((p) => !seen.slice(0, 4).includes(p.key)).map(page) },
        ].filter((g) => g.rows.length),
      };
    }
    const words = dq.toLowerCase().split(/\s+/);
    const found = findOrders(byDate, dq);
    const pg = [
      ...pages.filter((p) => has(p.label.toLowerCase(), words)),
      ...pages.filter((p) => !has(p.label.toLowerCase(), words) && has(`${p.label} ${ALSO[p.key] || ""}`.toLowerCase(), words)),
    ];
    return {
      more: Math.max(0, found.length - 8),
      groups: [
        { title: "Pages", rows: [...pg.slice(0, 5).map(page), ...actions.filter((a) => has(a.label.toLowerCase(), words)).map(act)] },
        {
          title: found.length > 8 ? `Orders · ${found.length} found, newest 8 shown` : "Orders",
          rows: found.slice(0, 8).map((o) => {
            const id = String(o["Order ID"] || "");
            const d = dateOf(o);
            return {
              id: `o-${id}`,
              label: String(o["Customer Name"] || "No name"),
              sub: [
                `#${id.slice(-6)}`,
                d && d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" }),
                o["Order Status"] || "No status",
              ].filter(Boolean).join(" · "),
              amount: o["Total Amount"] ? `₹${digits(String(o["Total Amount"]).split(".")[0])}` : "",
              run: () => onOrder(id),
              customer: o["Phone Number"] ? () => onCustomer(o["Phone Number"]) : null,
            };
          }),
        },
      ].filter((g) => g.rows.length),
    };
  }, [dq, pages, byDate, dateOf, todo, actions, onPage, onOrder, onCustomer]);

  const flat = groups.flatMap((g) => g.rows);
  const cur = flat[Math.min(at, flat.length - 1)];
  // Closing the dialog itself puts the cursor back where it was.
  const shut = () => box.current?.close();
  const go = (run) => {
    shut();
    run();
  };
  const move = (by) => {
    if (!flat.length) return;
    const n = (Math.min(at, flat.length - 1) + by + flat.length) % flat.length;
    setAt(n);
    document.getElementById(`qf-${flat[n].id}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <dialog
      ref={box}
      className="qf"
      aria-label="Quick find"
      onClose={onClose}
      onClick={(e) => e.target === box.current && shut()}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          move(e.key === "ArrowDown" ? 1 : -1);
        } else if (e.key === "Enter" && e.target.tagName === "INPUT" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (cur && dq === q.trim()) go(cur.run);
        }
        e.stopPropagation(); // page shortcuts (A = accept…) stay asleep
      }}
    >
      <div className="qf-top">
        <Search size={20} aria-hidden="true" />
        <input
          autoFocus
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Page, name, phone, order or tracking ID"
          aria-label="Search pages and orders"
          role="combobox"
          aria-expanded="true"
          aria-controls="qf-list"
          aria-activedescendant={cur ? `qf-${cur.id}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
        />
        <button type="button" className="af-ic" onClick={shut} aria-label="Close">
          <X size={20} />
        </button>
      </div>
      <div className="qf-list" id="qf-list" role="listbox" aria-label="Results">
        {groups.map((g) => (
          <div key={g.title} role="group" aria-label={g.title}>
            <h2>{g.title}</h2>
            {g.rows.map((r) => (
              <div key={r.id} className={`qf-row${r === cur ? " at" : ""}`}>
                <button
                  type="button"
                  id={`qf-${r.id}`}
                  role="option"
                  aria-selected={r === cur}
                  tabIndex={-1}
                  className="qf-go"
                  onClick={() => go(r.run)}
                >
                  {r.Icon && <r.Icon size={19} aria-hidden="true" />}
                  <span className="qf-t">
                    <b>{r.label}</b>
                    {r.sub && <small>{r.sub}</small>}
                  </span>
                  {r.n > 0 && <em>{r.n}</em>}
                  {r.amount && <span className="qf-amt">{r.amount}</span>}
                  {!r.customer && <ChevronRight size={17} className="qf-arrow" aria-hidden="true" />}
                </button>
                {r.customer && (
                  <button
                    type="button"
                    className="af-ic qf-cust"
                    onClick={() => go(r.customer)}
                    aria-label={`Everything from ${r.label}`}
                    title="All orders and wallet for this customer"
                  >
                    <UserRound size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
        {!flat.length && dq === q.trim() && (
          <p className="qf-none">
            Nothing matches “{dq}”. Try the last 4 digits of the phone number or order ID.
          </p>
        )}
        {more > 0 && <p className="qf-none">Type more to narrow it down.</p>}
      </div>
    </dialog>
  );
}
