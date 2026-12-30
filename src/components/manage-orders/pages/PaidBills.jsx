"use client";
// Mark paid. Add the day's COD bills from India Post; they stay in this
// browser, are matched to orders, and what was paid out becomes Delivered.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, Link2, Trash2 } from "lucide-react";
import { ask } from "@/components/manage-orders/AdminSheet";
import CopyIds, { copyNow } from "@/components/manage-orders/CopyIds";
import { FileDrop, Review, Totals, plural } from "@/components/manage-orders/FileReview";
import Loader2 from "@/components/manage-orders/LineLoader";
import { ARTICLE, billsToCsv, billsToLink, csvToRows, linkToRows, loadBills, mergeBills, saveBills, toBills, upId } from "@/components/manage-orders/codBills";
import { parseCodBillFile } from "@/utils/indiaPostBulk";
import { trackingUrl } from "@/utils/trackingLink";

const COD_BILLS = "https://app.indiapost.gov.in/customer-selfservice/cod-bills";
const LINK_DAYS = 30;
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const codOf = (list) => list.reduce((t, x) => t + (Number(x.codValue) || 0), 0);
const dayName = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "No date");
const isMoney = (s) => /money\s*received/i.test(s);
const isOdd = (s) => /cancel|return|hold|refund/i.test(s);
const isDone = (s) => /^\s*delivered\s*$/i.test(s);

export default function PaidBills({ orders, busy, onPush, onVerify, showToast, link, onLinkUsed }) {
  const [bills, setBills] = useState(loadBills);
  const [reading, setReading] = useState(false);
  const [flip, setFlip] = useState([]); // order IDs whose tick differs from the default
  const [all, setAll] = useState(false);

  const byId = useMemo(() => {
    const m = new Map();
    orders.forEach((o) => {
      const id = upId(o["Shipping ID"]);
      if (id && !m.has(id)) m.set(id, o);
    });
    return m;
  }, [orders]);

  const keep = useCallback((next) => {
    setBills(next);
    if (!saveBills(next)) showToast("This browser is out of space, so the bills were not saved. Download them instead.", "error");
  }, [showToast]);

  const add = useCallback((rows) => {
    const got = toBills(rows);
    // Read from storage, not state: another tab may have added bills.
    const { bills: next, added } = mergeBills(loadBills(), got);
    keep(next);
    showToast(added ? `${plural(added, "new parcel")} from ${plural(got.length, "bill")} saved ✓` : got.length ? "You already had these bills" : "No paid parcels found in there", added ? "success" : "info");
  }, [keep, showToast]);

  const addFiles = async (files) => {
    setReading(true);
    const rows = [];
    for (const f of files) {
      try {
        const got = /\.csv$/i.test(f.name) ? csvToRows(await f.text()) : await parseCodBillFile(f);
        got.forEach((r) => rows.push({ ...r, bill: r.bill || f.name.replace(/\.\w+$/, "").replace(/^articles[-_]bill[-_]/i, "").replace(/\s*\(\d+\)$/, "") }));
      } catch (e) {
        showToast(`${f.name}: ${e?.message || "couldn't be read"}`, "error");
      }
    }
    if (rows.length) add(rows);
    setReading(false);
  };

  const addLink = useCallback(async (text) => {
    try {
      const rows = await linkToRows(text);
      const got = toBills(rows);
      if (!got.length) throw new Error("empty");
      const yes = await ask({
        title: `Add ${plural(got.length, "bill")} from this link?`,
        body: `${plural(got.reduce((t, b) => t + b.rows.length, 0), "parcel")}. Only add a link you made yourself. No order changes until you mark it.`,
        yes: "Add them",
        no: "Not now",
      });
      if (yes) add(rows);
    } catch {
      showToast("That link has no bills in it, or part of it is missing.", "error");
    }
  }, [add, showToast]);

  // Opened from a bills link, or a link pasted anywhere on the page.
  const used = useRef(false);
  useEffect(() => {
    if (!link || used.current) return;
    used.current = true;
    onLinkUsed();
    addLink(link);
  }, [link, onLinkUsed, addLink]);
  useEffect(() => {
    const onPaste = (e) => {
      const text = e.clipboardData?.getData("text") || "";
      if (!text.includes("#bills=")) return;
      e.preventDefault();
      addLink(text);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [addLink]);

  const { paid, todo, done, missing, money, pending, out } = useMemo(() => {
    const paidMap = new Map();
    bills.forEach((b) => b.rows.forEach((r) => paidMap.has(r.a) || paidMap.set(r.a, { ...r, bill: b })));
    const todoList = [];
    let doneN = 0;
    let missingN = 0;
    paidMap.forEach((r, a) => {
      const order = byId.get(a);
      const cur = String(order?.["Order Status"] || "").trim();
      if (!order?.["Order ID"]) missingN += 1;
      else if (isDone(cur)) doneN += 1;
      else todoList.push({ order, article: a, currentStatus: cur || "—", newStatus: "Delivered", codValue: r.c, date: r.bill.date });
    });
    const moneyIds = [...byId].filter(([a, o]) => ARTICLE.test(a) && isMoney(o["Order Status"])).map(([a]) => a);
    return {
      paid: paidMap,
      todo: todoList,
      done: doneN,
      missing: missingN,
      money: moneyIds,
      pending: moneyIds.filter((a) => !paidMap.has(a)),
      out: moneyIds.filter((a) => paidMap.has(a)),
    };
  }, [bills, byId]);

  // Ticked by default, except orders that need a look first.
  const oidOf = (m) => m.order["Order ID"];
  const sel = todo.filter((m) => isOdd(m.currentStatus) === flip.includes(oidOf(m))).map(oidOf);
  const pick = (next) => setFlip(todo.filter((m) => next.includes(oidOf(m)) === isOdd(m.currentStatus)).map(oidOf));
  const picked = todo.filter((m) => sel.includes(oidOf(m)));
  const odd = todo.filter((m) => isOdd(m.currentStatus));
  const line = (m) => ({
    ...m,
    to: m.newStatus,
    odd: isOdd(m.currentStatus),
    note: [m.codValue ? `COD ${inr(m.codValue)}` : "", m.date ? `paid out ${new Date(`${m.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : "", isOdd(m.currentStatus) ? "check before saving" : ""].filter(Boolean).join(" · "),
  });
  const groups = [
    { t: "Check these first", h: "India Post paid for them, but the order is cancelled, refunded, returned or on hold. Not ticked.", tone: "warn", rows: odd },
    { t: "Money received", h: "Already collected, now paid out. The usual case.", rows: todo.filter((m) => isMoney(m.currentStatus)) },
    { t: "Other statuses", h: "Paid out before the delivery was recorded here.", rows: todo.filter((m) => !isOdd(m.currentStatus) && !isMoney(m.currentStatus)) },
  ].filter((g) => g.rows.length);

  const download = () => {
    const url = URL.createObjectURL(new Blob([`\uFEFF${billsToCsv(bills, (a) => byId.get(a))}`], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cod-bills-${new Date().toLocaleDateString("en-CA")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  // Made ahead of the tap, so the copy itself is instant.
  const [share, setShare] = useState(null);
  useEffect(() => {
    if (!bills.length) return undefined;
    let stop = false;
    const from = new Date(Date.now() - LINK_DAYS * 864e5).toLocaleDateString("en-CA");
    const recent = bills.filter((b) => b.date >= from);
    const list = recent.length ? recent : bills.slice(0, 5);
    billsToLink(list).then((url) => !stop && setShare({ url, n: list.length })).catch(() => !stop && setShare(null));
    return () => {
      stop = true;
    };
  }, [bills]);
  const copyLink = async () => {
    try {
      if (!copyNow(share.url)) await navigator.clipboard.writeText(share.url);
      showToast(`Link with ${plural(share.n, "bill")} copied. Open it on your other device.`, "success");
    } catch {
      showToast("Couldn't copy the link. Use Download instead.", "error");
    }
  };
  const remove = async (b) => {
    if (await ask({ title: `Remove this bill?`, body: `${dayName(b.date)}, ${plural(b.rows.length, "parcel")}. Orders already marked stay as they are.`, yes: "Remove", no: "Keep it" }))
      keep(loadBills().filter((x) => x.bill !== b.bill));
  };

  return (
    <div className="fr">
      <CopyIds
        title="COD bills on India Post"
        text="Copy the tracking IDs, download the day's bills there, then add the files below."
        url={COD_BILLS}
        open="Open COD bills"
        showToast={showToast}
        groups={[
          { k: "all", label: "All money received", hint: "Collected from the customer, not marked Delivered yet", ids: money },
          { k: "pending", label: "Payout pending", hint: bills.length ? "Not in any bill you have added" : "Add bills below to sort out which are paid", ids: pending, main: true },
          { k: "out", label: "Paid out", hint: "In your bills, ready to mark Delivered", ids: out },
        ]}
      />
      <FileDrop
        title="Paid COD bills from India Post"
        text="Choose one or more Articles_Bill_COD .xlsx files, or drop or paste them here. You see the list first; the orders you save become Delivered."
        multiple
        csv
        busy={reading || busy}
        notes={[
          done > 0 && `${done} already Delivered`,
          missing > 0 && `${missing} with no matching order`,
        ]}
        onFiles={addFiles}
      />
      {todo.length > 0 && (
        <>
          <Totals
            items={[
              { l: "To mark Delivered", v: todo.length },
              { l: "COD paid out", v: inr(codOf(todo)) },
              { l: "Ticked", v: `${picked.length} · ${inr(codOf(picked))}` },
              { l: "To check", v: odd.length, warn: odd.length > 0 },
            ]}
          />
          <div className="fr-acts">
            <button type="button" className="fr-btn is-main" disabled={busy || !picked.length} onClick={() => onPush(picked)}>
              {busy ? <Loader2 size={16} className="mo-spin" /> : <Check size={16} />} Mark {picked.length} Delivered
            </button>
          </div>
          {groups.map((g) => (
            <Review key={g.t} title={g.t} hint={g.h} tone={g.tone} rows={g.rows.map(line)} picked={sel} onPick={pick} trackUrl={trackingUrl} onVerify={onVerify} />
          ))}
        </>
      )}
      {bills.length > 0 && !todo.length && orders.length > 0 && (
        <p className="fr-done" role="status"><Check size={19} /><span>Every order in your saved bills is marked Delivered.</span></p>
      )}
      {bills.length > 0 && (
        <section className="fr-sec ci">
          <header>
            <div>
              <h2>Saved bills <b>{bills.length}</b></h2>
              <p>{plural(paid.size, "parcel")}, {inr([...paid.values()].reduce((t, r) => t + r.c, 0))}. Kept in this browser only.</p>
            </div>
            <div className="fr-acts">
              <button type="button" className="fr-btn" onClick={download}><Download size={16} /> Download</button>
              <button type="button" className="fr-btn" title={`Copies a link holding the last ${LINK_DAYS} days of bills`} disabled={!share} onClick={copyLink}><Link2 size={16} /> Copy link</button>
            </div>
          </header>
          <ul>
            {(all ? bills : bills.slice(0, 8)).map((b) => {
              const left = b.rows.filter((r) => byId.get(r.a) && !isDone(byId.get(r.a)["Order Status"])).length;
              return (
                <li key={b.bill}>
                  <span>
                    <b>{dayName(b.date)}</b>
                    <small>{plural(b.rows.length, "parcel")} · {inr(b.rows.reduce((t, r) => t + r.c, 0))} · {left ? `${left} to mark` : "nothing left to mark"} · bill …{b.bill.slice(-6)}</small>
                  </span>
                  <button type="button" className="fr-btn is-quiet" aria-label={`Remove the bill of ${dayName(b.date)}`} onClick={() => remove(b)}><Trash2 size={17} /></button>
                </li>
              );
            })}
          </ul>
          {bills.length > 8 && <button type="button" className="fr-btn is-quiet ci-more" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${bills.length} bills`}</button>}
        </section>
      )}
    </div>
  );
}
