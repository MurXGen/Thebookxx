"use client";
// Confirm orders page.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft, Check, CheckCircle, ChevronDown, ChevronRight, Mail, MailCheck, MoreHorizontal, Pause,
  Phone, RotateCcw, Trash2, X,
} from "lucide-react";
import BookCoverImg from "@/components/BookCoverImg";
import { FaWhatsapp } from "react-icons/fa";
import Loader2 from "@/components/manage-orders/LineLoader";

export default function ConfirmPage({ p }) {
  const {
    TRACK_STATUS_OPTIONS, acceptOrder, clearCqOld, copiedId, copyToClipboard, cqBulk, cqBulkBusy,
    cqBusy, cqElapsed, cqEmail, cqFlat, cqFlatIds, cqFocus, cqGroups, cqKeysOpen, cqOld, cqPay,
    cqSelLive, cqSorted, cqStaged, cqTone, customerRisk, deleteQueuedOrder, doCq, emailSentAt,
    emailStatusTemplates, emailingOrder, getBookImage, getOrderDate, goBack, isPrepaid, keepCq,
    liveNow, openWhatsApp, orders, rejectOrder, sendStatusEmailTemplate, setCqFocus, setCqKeysOpen,
    setCqSel, setQueuedStatus, toggleCqEmail, toggleCqSel, undoCq, waMessages,
  } = p;
  return (
    <motion.div
    className="cq-page as-tab"
    aria-label="Confirm orders"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.2, ease: "easeOut" }}
  >
    <header className="cq-top">
      <button
        type="button"
        className="cq-back"
        aria-label="Back"
        onClick={goBack}
      >
        <ArrowLeft size={18} />
      </button>
      <div className="cq-top-t">
        <h2>Confirm orders</h2>
        <span>
          {cqSorted.length
            ? `${cqSorted.length} waiting · newest first`
            : "All caught up"}
        </span>
      </div>
    </header>
    {cqKeysOpen && (
      <div className="cq-keys" role="note" aria-label="Keyboard shortcuts">
        {[
          ["J / ↓", "Next card"],
          ["K / ↑", "Previous card"],
          ["A", "Accept → Processing + email"],
          ["R", "Reject → Cancelled + email"],
          ["H", "On hold"],
          ["X", "Select / unselect card"],
          ["P", "Select all prepaid"],
          ["S", "Select all / none"],
          ["A R H", "With a selection: apply to all selected"],
          ["Esc", "Clear selection"],
        ].map(([key, d]) => (
          <span key={key}>
            <kbd>{key}</kbd> {d}
          </span>
        ))}
      </div>
    )}
    {cqSorted.length > 0 && (
      <div className="cq-selbar" role="group" aria-label="Select orders">
        <span className="cq-selbar-l">Select</span>
        {[
          ["all", "All", cqFlatIds, "S"],
          ["paid", "Prepaid", cqFlat.filter(isPrepaid).map((o) => String(o["Order ID"])), "P"],
          ["adv", "₹99 advance", cqFlat.filter((o) => cqPay(o).k === "advance").map((o) => String(o["Order ID"])), null],
          ["cod", "COD", cqFlat.filter((o) => cqPay(o).k === "cod").map((o) => String(o["Order ID"])), null],
          ["trusted", "Trusted", cqFlat.filter((o) => customerRisk(o).tone === "good").map((o) => String(o["Order ID"])), null],
        ].filter(([, , ids]) => ids.length).map(([k, label, ids, key]) => (
          <button
            key={k}
            type="button"
            className="cq-chipbtn"
            title={key ? `Shortcut: ${key}` : undefined}
            onClick={() => setCqSel(ids)}
          >
            {label} <b>{ids.length}</b>
          </button>
        ))}
        <button
          type="button"
          className="cq-keys-btn"
          onClick={() => setCqKeysOpen((v) => !v)}
          aria-expanded={cqKeysOpen}
          title="Keyboard shortcuts (?)"
        >
          <kbd>?</kbd> Shortcuts
        </button>
      </div>
    )}

    <div className="cq-body">
      {cqSorted.length === 0 ? (
        <div className="cq-empty">
          <CheckCircle size={34} />
          <b>No orders waiting</b>
          <span>
            {cqStaged.length
              ? "Your changes are below — undo any of them."
              : "New unconfirmed orders show up here."}
          </span>
        </div>
      ) : (
        cqGroups.map((g) => (
          <section key={g.key} className="cq-day">
            <h3 className="cq-day-h">
              {g.label} <span>{g.list.length}</span>
            </h3>
            <AnimatePresence initial={false}>
              {g.list.map((o) => {
                const oid = o["Order ID"];
                const d = getOrderDate(o);
                const ms = d ? liveNow - d.getTime() : 0;
                const pay = cqPay(o);
                const amt = parseFloat(o["Total Amount"]) || o.revenue || 0;
                const books = o.parsedBooks || [];
                const ph = String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10);
                const email = String(o["Email"] || "").trim();
                const busy = !!cqBusy[oid];
                // COD above the limit: the customer is waiting for a yes / no
                const codAsk = pay.k === "cod" && /^(?!.*fail).*unconfirmed/i.test(String(o["Order Status"] || ""));
                const place = [o["City"], o["State"]].filter(Boolean).join(", ") || o["Pincode"] || "";
                return (
                  <motion.div
                    key={oid}
                    className="cq-swipe"
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0, transition: { duration: 0.22 } }}
                  >
                  <div className="cq-swipe-bg" aria-hidden="true">
                    <span className="cq-swipe-ok">
                      <Check size={18} /> Processing{o["Email"] ? " + email" : ""}
                    </span>
                    <span className="cq-swipe-hold">
                      On hold <Pause size={18} />
                    </span>
                  </div>
                  <motion.article
                    data-cq-oid={oid}
                    onClick={() => setCqFocus(String(oid))}
                    className={`cq-card cq-card-${pay.k}${cqFocus === String(oid) ? " kb-focus" : ""}${cqSelLive.includes(String(oid)) ? " is-sel" : ""}`}
                    drag={busy ? false : "x"}
                    dragDirectionLock
                    dragSnapToOrigin
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.7}
                    style={{ touchAction: "pan-y" }}
                    onDrag={(e, info) => {
                      const w = e.target?.closest?.(".cq-swipe");
                      if (!w) return;
                      w.dataset.dir = info.offset.x > 24 ? "ok" : info.offset.x < -24 ? "hold" : "";
                      w.dataset.armed = Math.abs(info.offset.x) > 110 ? "1" : "";
                    }}
                    onDragEnd={(e, info) => {
                      const w = e.target?.closest?.(".cq-swipe");
                      if (w) {
                        w.dataset.dir = "";
                        w.dataset.armed = "";
                      }
                      const x = info.offset.x;
                      const fast = Math.abs(info.velocity.x) > 700 && Math.abs(x) > 60;
                      if (x > 110 || (fast && x > 0)) acceptOrder(o);
                      else if (x < -110 || (fast && x < 0)) setQueuedStatus(o, "On hold");
                    }}
                  >
                    {(() => {
                      const nm = String(o["Customer Name"] || "—").replace(/\s*\(unconfirmed\)\s*/i, "");
                      const r = customerRisk(o);
                      const parts = [
                        r.tone !== "good" && r.delivered && `${r.delivered} delivered`,
                        r.tone !== "bad" && r.refusedCod && `${r.refusedCod} refused COD`,
                        r.returned - r.refusedCod > 0 && `${r.returned - r.refusedCod} returned`,
                        r.cancelled && `${r.cancelled} cancelled`,
                        r.open && `${r.open} in progress`,
                        r.unconfirmed && `${r.unconfirmed} unconfirmed`,
                      ].filter(Boolean);
                      const mailed = emailSentAt(o, "confirm");
                      return (
                        <>
                          <div className="cfo-head">
                            <label className="cfo-pick" title="Select (X)">
                              <input
                                type="checkbox"
                                checked={cqSelLive.includes(String(oid))}
                                onChange={() => toggleCqSel(String(oid))}
                                aria-label={`Select ${nm}'s order ${oid}`}
                              />
                            </label>
                            <div className="cfo-who">
                              <b>{nm}</b>
                              <span>
                                <em className={`cfo-wait is-${cqTone(ms)}`} title={`Order ${oid}`}>
                                  {d ? (ms < 60000 ? "Just now" : `${cqElapsed(ms)} ago`) : "No time"}
                                </em>
                                {place ? ` · ${o["City"] || place}` : ""}
                                {o["City"] && o["State"] ? <i className="cfo-wide">, {o["State"]}</i> : null}
                                {r.tone === "new" ? <> · New<i className="cfo-wide"> customer</i></> : null}
                              </span>
                            </div>
                            <div className="cfo-amt">
                              <b>₹{Math.round(amt).toLocaleString("en-IN")}</b>
                              <span className={`is-${pay.k}`}>{pay.t}</span>
                            </div>
                          </div>

                          {codAsk && (
                            <p className="cfo-cod">
                              <b>COD approval needed</b>
                              Collect ₹{Math.round(parseFloat(o["COD Collectible"]) || amt).toLocaleString("en-IN")} at the door
                              {parseFloat(o["COD Fee"]) > 0 ? `, with ₹${Math.round(parseFloat(o["COD Fee"]))} COD fee` : ""}. The customer is waiting.
                            </p>
                          )}
                          {books.length > 0 && (
                            <div className="cfo-what">
                              <span className="cfo-covers" aria-hidden="true">
                                {books.slice(0, 4).map((b, bi) => (
                                  <BookCoverImg key={bi} thumb src={getBookImage(b.name)} name={b.name} author={b.author} loading="lazy" />
                                ))}
                              </span>
                              <p className="cfo-books">
                                {books
                                  .map((b) => `${b.name}${b.quantity > 1 ? ` ×${b.quantity}` : ""}`)
                                  .join(", ")}
                              </p>
                            </div>
                          )}

                          {/* What to check before accepting */}
                          <p className="cfo-addr">
                            {ph && (
                              <button type="button" title="Copy number" onClick={() => copyToClipboard(ph, `cq-${oid}`)}>
                                {copiedId === `cq-${oid}` ? "Copied" : ph}
                              </button>
                            )}
                            <span>
                              {[o["Address"], o["City"], o["State"], o["Pincode"]].map((x) => String(x || "").trim()).filter(Boolean).join(", ") || "No address given"}
                            </span>
                          </p>

                          {r.total > 0 && (
                            <details className={`cfo-hist is-${r.tone}`}>
                              <summary>
                                <b>{r.label}</b>
                                {parts.length > 0 && <span>{parts.join(" · ")}</span>}
                                <ChevronDown size={14} aria-hidden="true" />
                              </summary>
                              <ul className="cq-risk-list">
                                {r.rows.slice(0, 8).map((x) => (
                                  <li key={x.id} className={`cq-risk-row k-${x.k}`}>
                                    <span className="cq-risk-d">
                                      {x.d ? x.d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" }) : "—"}
                                    </span>
                                    <span className="cq-risk-st">
                                      {x.k === "refused" ? "Refused COD" : x.k === "returned" ? "Returned" : x.st}
                                    </span>
                                    <span className="cq-risk-amt">
                                      ₹{Math.round(x.amt).toLocaleString("en-IN")}
                                      {x.cod ? " · COD" : ""}
                                    </span>
                                  </li>
                                ))}
                                {r.rows.length > 8 && <li className="cq-risk-more">+{r.rows.length - 8} older</li>}
                                {r.spent > 0 && (
                                  <li className="cq-risk-more">
                                    Received ₹{Math.round(r.spent).toLocaleString("en-IN")} worth so far
                                  </li>
                                )}
                              </ul>
                            </details>
                          )}

                          <div className="cfo-foot">
                            <div className="cfo-tools">
                              <button
                                type="button"
                                className="is-wa"
                                title="WhatsApp"
                                aria-label={`WhatsApp ${nm}`}
                                onClick={() => {
                                  const msg = waMessages(o).find((m) => m.key === "confirm");
                                  if (msg) openWhatsApp(o["Phone Number"], msg.text);
                                }}
                              >
                                <FaWhatsapp size={17} />
                              </button>
                              {ph && (
                                <a href={`tel:+91${ph}`} title="Call" aria-label={`Call ${nm}`}>
                                  <Phone size={16} />
                                </a>
                              )}
                              <button
                                type="button"
                                className={mailed ? "is-done" : ""}
                                disabled={!email || emailingOrder !== ""}
                                title={!email ? "No email on this order" : mailed ? "Emailed already" : `Email a confirm nudge to ${email}`}
                                aria-label={mailed ? `${nm} was emailed` : `Email ${nm}`}
                                onClick={() => {
                                  const tpl = emailStatusTemplates(o).find((t) => t.key === "confirm");
                                  if (tpl) sendStatusEmailTemplate(o, tpl, { once: true });
                                }}
                              >
                                {mailed ? <MailCheck size={16} /> : <Mail size={16} />}
                              </button>
                              <button
                                type="button"
                                className="is-del"
                                title="Delete (you can undo it below)"
                                aria-label={`Delete ${nm}'s order`}
                                disabled={busy}
                                onClick={() => deleteQueuedOrder(o)}
                              >
                                <Trash2 size={16} />
                              </button>
                              <span className="cfo-more" title="Set another status">
                                <MoreHorizontal size={17} aria-hidden="true" />
                                <select
                                  value=""
                                  disabled={busy}
                                  aria-label={`Set another status for ${nm}'s order`}
                                  onChange={(e) => setQueuedStatus(o, e.target.value)}
                                >
                                  <option value="">Set another status…</option>
                                  {TRACK_STATUS_OPTIONS.filter((s) => s !== "Unconfirmed").map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              </span>
                            </div>
                            <div className="cfo-acts">
                              <button type="button" className="is-reject" disabled={busy} title="Reject (R)" onClick={() => rejectOrder(o)}>
                                {codAsk ? "Don't allow" : "Reject"}
                              </button>
                              <button type="button" disabled={busy} title="Hold (H)" onClick={() => setQueuedStatus(o, "On hold")}>
                                Hold
                              </button>
                              <button type="button" className="is-accept" disabled={busy} title="Accept (A)" onClick={() => acceptOrder(o)}>
                                {busy ? <Loader2 size={16} className="mo-spin" /> : <Check size={16} />}
                                {codAsk ? "Approve COD" : "Accept"}
                              </button>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </motion.article>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </section>
        ))
      )}
      {cqOld.length > 0 && (
        <div className="cq-old" role="status">
          <span>
            <b>{cqOld.length === 1 ? "1 earlier change wasn't saved" : `${cqOld.length} earlier changes weren't saved`}</b>
            <small>
              {cqOld
                .map((x) => `${String(x.row?.["Customer Name"] || x.oid).replace(/\s*\(unconfirmed\)\s*/i, "")} → ${x.act === "accept" ? "Processing" : x.act === "reject" ? "Cancelled" : x.act === "delete" ? "Delete" : x.status}`)
                .join(" · ")}
            </small>
          </span>
          <span className="cq-old-acts">
            <button type="button" className="cq-old-x" onClick={clearCqOld}>
              Discard
            </button>
            <button
              type="button"
              className="cq-old-go"
              onClick={async () => {
                const list = cqOld;
                clearCqOld();
                for (const x of list) {
                  const o = orders.find((r) => String(r["Order ID"]) === x.oid);
                  if (!o) continue;
                  // eslint-disable-next-line no-await-in-loop
                  await doCq(o, x.act, x.status);
                }
              }}
            >
              Save now
            </button>
          </span>
        </div>
      )}
      <label className={`cq-mail${cqEmail ? " on" : ""}`}>
        <input
          type="checkbox"
          checked={cqEmail}
          onChange={(e) => toggleCqEmail(e.target.checked)}
        />
        <Mail size={14} aria-hidden="true" />
        Email the customer when I accept / reject
      </label>
      <p className="cq-foot">
        Swipe right to accept, left to hold. Changes save to the sheet right away.
      </p>
    </div>

    {/* Bulk bar: apply one status to every selected card. */}
    {cqSelLive.length > 0 && (
      <div className="cq-bulk" role="region" aria-label="Selected orders">
        <span className="cq-bulk-n">
          <b>{cqSelLive.length}</b> selected
          <button type="button" className="cq-bulk-clear" onClick={() => setCqSel([])}>
            Clear <kbd>Esc</kbd>
          </button>
        </span>
        <span className="cq-bulk-acts">
          <button
            type="button"
            className="cq-bulk-del"
            disabled={cqBulkBusy}
            onClick={() => cqBulk("delete")}
            title="Delete the selected orders permanently (asks first)"
          >
            <Trash2 size={15} /> Delete {cqSelLive.length}
          </button>
          <button type="button" className="cq-bulk-rej" disabled={cqBulkBusy} onClick={() => cqBulk("reject")}>
            <X size={15} /> Reject <kbd>R</kbd>
          </button>
          <button type="button" className="cq-bulk-hold" disabled={cqBulkBusy} onClick={() => cqBulk("status", "On hold")}>
            <Pause size={15} /> Hold <kbd>H</kbd>
          </button>
          <select
            className="cq-bulk-sel"
            value=""
            disabled={cqBulkBusy}
            aria-label="Set another status for the selected orders"
            onChange={(e) => e.target.value && cqBulk("status", e.target.value)}
          >
            <option value="">Status…</option>
            {TRACK_STATUS_OPTIONS.filter((x) => x !== "Unconfirmed").map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          <button type="button" className="cq-bulk-ok" disabled={cqBulkBusy} onClick={() => cqBulk("accept")}>
            {cqBulkBusy ? <Loader2 size={15} className="mo-spin" /> : <Check size={15} />} Accept{" "}
            {cqSelLive.length} <kbd>A</kbd>
          </button>
        </span>
      </div>
    )}

    {/* Done just now — undo, or keep for good (asks first). */}
    {cqStaged.length > 0 && (
      <section className="cq-undo" aria-label="Recent changes you can undo">
        <div className="cq-undo-h">
          <span>
            <b>Recent changes</b>
            <small>Undo puts the order back as it was</small>
          </span>
          {cqStaged.length > 1 && (
            <button type="button" className="cq-undo-keepall" onClick={() => keepCq(cqStaged)}>
              Keep all
            </button>
          )}
        </div>
        <ul className="cq-undo-list">
          <AnimatePresence initial={false}>
            {[...cqStaged].reverse().map((x) => {
              const nm = String(x.row?.["Customer Name"] || "—").replace(/\s*\(unconfirmed\)\s*/i, "");
              const amt = parseFloat(x.row?.["Total Amount"]) || 0;
              const busy = !!cqBusy[x.oid];
              return (
                <motion.li
                  key={x.oid}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, transition: { duration: 0.18 } }}
                  className={`cq-rv cq-rv-${x.act}`}
                >
                  <span className="cq-rv-act">
                    {x.act === "accept" ? <Check size={13} /> : x.act === "reject" ? <X size={13} /> : x.act === "delete" ? <Trash2 size={13} /> : <ChevronRight size={13} />}
                    {x.status}
                  </span>
                  <span className="cq-rv-who">
                    <b>{nm}</b>
                    <small>
                      {x.oid}
                      {amt ? ` · ₹${Math.round(amt).toLocaleString("en-IN")}` : ""}
                      {x.mailed ? " · emailed" : ""}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="cq-rv-undo"
                    disabled={busy}
                    onClick={() => undoCq(x)}
                    aria-label={x.act === "delete" ? `Undo delete: restore ${nm}'s order` : `Undo ${nm}: back to ${x.prev}`}
                  >
                    {busy ? <Loader2 size={13} className="mo-spin" /> : <RotateCcw size={13} />} Undo
                  </button>
                  <button
                    type="button"
                    className="cq-rv-keep"
                    disabled={busy}
                    onClick={() => keepCq([x])}
                    aria-label={`Keep ${nm}'s change permanently`}
                    title="Keep permanently (remove undo)"
                  >
                    <X size={15} />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </section>
    )}
  </motion.div>
  );
}
