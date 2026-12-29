"use client";
// Track orders, Mark paid, Mark delivered and Live status pages.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import { showToast } from "@/context/ToastContext";
import { trackingUrl } from "@/utils/trackingLink";
import { FileDrop, Review, Totals } from "@/components/manage-orders/FileReview";
import {
  Calendar, Check, CheckCircle, CheckSquare, ChevronDown, Copy, MessageCircle, Search, Trash2, X,
} from "lucide-react";
import Loader2 from "@/components/manage-orders/LineLoader";
import TrackParcels, { PasteResult } from "@/components/manage-orders/TrackParcels";
import { TP_KEY, isDeliveredOrder, phone10Of } from "@/utils/trustpilotAsk";
import { ask } from "@/components/manage-orders/AdminSheet";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { FaWhatsapp } from "react-icons/fa";
import { Fragment } from "react";

export default function TrackPages({ p }) {
  const {
    CartsPanel, HOLD_STATUS, TRACK_STATUS_OPTIONS, TeamNotes, addTrackingBatch, applySmsStatus,
    applyTrackBulkStatus, askToCollect, cancelMatches, cancelSel, cbBusy, cbFiles, cbMatches,
    cbSel, cbSkipped, clearCodBill, clearDeliv, clearPasteHistory, clearTracking,
    copyTrackingOnVerify, delivBusy, delivDays, delivFileName, delivForceDelivered, delivMatches,
    delivSel, delivSkipped, delivWhenText, emailSentAt, emailStatusTemplates, emailingOrder,
    extractArticleNumbers, getBookImage, handleCodBillFiles, handleDelivFile, handleLiveStatusFile,
    handleTrackPackage, holdMatches, holdSel, inApp, liveBusy, liveResult, markTpAsked,
    messageTracked, moPortalTarget, moStatusColor, nativeFetchSms, noteTrack, openRefund,
    openWhatsApp, orders, pasteFromClipboard, pasteHistOpen, pasteHistShow, pasteHistory,
    persistStatusDrafts, persistTrackList, phistSel, pushCancelUpdates, pushCodBillUpdates,
    pushDelivUpdates, pushHoldUpdates, pushRevertUpdates, pushTrackStatusUpdates, railCollapsed,
    removeTracking, revertMatches, revertSel, revertStatus, sendBulkTrackEmail,
    sendStatusEmailTemplate, setCancelSel, setCbSel, setDelivForceDelivered, setDelivSel,
    setDetailOrder, setHoldSel, setPasteHistOpen, setPasteHistShow, setPhistSel, setRevertSel,
    setRevertStatus, setSmsFrom, setSmsRange, setSmsStatus, setSmsTo, setTrackBulkStat,
    setTrackEmailBulkKey, setTrackInput, setTrackList, setTrackSel, setTrackSelectMode,
    setTrackStatusDrafts, setViewerImg, sidUp, smsFrom, smsRange, smsStatus, smsStatusBusy, smsTo,
    tpAskRow, tpAsked, tpSplit, trackBulkBusy, trackBulkStat, trackEmailBulkKey,
    trackEmailBulkProgress, trackError, trackFailed, trackFlash, trackInput, trackList,
    trackPushBusy, trackSel, trackSelectMode, trackStatusDrafts, trackSubTab, trackSummary,
    trackWa, updateTrackStatus, waMessages, trackHidden, ofdDone, ofdMatches, ofdSel, setOfdSel,
    pushOfdUpdates, OFD_STATUS, revertTo, goToTab,
  } = p;
  return (
    <div className="mo-track-notify mo-track-plain">
    {trackSubTab === "carts" && <CartsPanel showToast={showToast} />}
    {trackSubTab === "notes" && <TeamNotes orders={orders} onOpenOrder={setDetailOrder} trackUrl={trackingUrl} showToast={showToast} />}
    {/* Tracking-ID export — all tracking IDs by status + date range */}
    {trackSubTab === "live" && (
      <div className="fr">
        <FileDrop
          title="India Post booking report"
          text="Choose the exported_data .xlsx file, or drop it here. Each parcel's live status is saved to its order, and customers see it on their order page with the time it was updated."
          busy={liveBusy}
          onFiles={(files) => handleLiveStatusFile({ target: { files } })}
        />
        {liveResult && (
          <p className="fr-done" role="status">
            <CheckCircle size={19} />
            <span>
              <b>{liveResult.updated} order{liveResult.updated === 1 ? "" : "s"} updated</b> from {liveResult.total} rows
              {liveResult.unmatched ? `. ${liveResult.unmatched} had no matching order.` : "."}
            </span>
          </p>
        )}
      </div>
    )}

    {/* Paid COD bill(s) — upload Articles_Bill_COD*.xlsx (multiple ok) */}
    {trackSubTab === "paid" && (() => {
      const isMR = (m) => /money\s*received/i.test(m.currentStatus);
      const isOdd = (m) => /cancel|return|hold/i.test(m.currentStatus);
      const cod = (list) => `₹${list.reduce((t, m) => t + (Number(m.codValue) || 0), 0).toLocaleString("en-IN")}`;
      const line = (m) => ({
        ...m,
        to: m.newStatus,
        odd: isOdd(m),
        note: [m.codValue ? `COD ₹${Number(m.codValue).toLocaleString("en-IN")}` : "", isOdd(m) ? "check before saving" : ""].filter(Boolean).join(" · "),
      });
      const odd = cbMatches.filter(isOdd);
      const groups = [
        { t: "Check these first", h: "India Post paid for them, but the order is cancelled, returned or on hold.", tone: "warn", rows: odd },
        { t: "Money received", h: "Already collected, now paid out. The usual case.", rows: cbMatches.filter((m) => !isOdd(m) && isMR(m)) },
        { t: "Other statuses", h: "Paid out before the delivery was recorded here.", rows: cbMatches.filter((m) => !isOdd(m) && !isMR(m)) },
      ].filter((g) => g.rows.length);
      const picked = cbMatches.filter((m) => cbSel.includes(m.order["Order ID"]));
      return (
        <div className="fr">
          <FileDrop
            title="Paid COD bills from India Post"
            text="Choose one or more Articles_Bill_COD .xlsx files, or drop them here. You see the list first; the orders you save become Delivered."
            multiple
            busy={cbBusy}
            files={cbFiles}
            notes={[
              cbSkipped.already > 0 && `${cbSkipped.already} already Delivered`,
              cbSkipped.unmatched > 0 && `${cbSkipped.unmatched} with no matching order`,
            ]}
            onFiles={(files) => handleCodBillFiles({ target: { files } })}
          />
          {cbMatches.length > 0 && (
            <>
              <Totals
                items={[
                  { l: "Orders in the bills", v: cbMatches.length },
                  { l: "COD paid out", v: cod(cbMatches) },
                  { l: "Ticked", v: `${picked.length} · ${cod(picked)}` },
                  { l: "To check", v: odd.length, warn: odd.length > 0 },
                ]}
              />
              <div className="fr-acts">
                <button type="button" className="fr-btn is-main" disabled={cbBusy || !picked.length} onClick={pushCodBillUpdates}>
                  {cbBusy ? <Loader2 size={16} className="mo-spin" /> : <Check size={16} />} Mark {picked.length} Delivered
                </button>
                <button type="button" className="fr-btn is-quiet" disabled={cbBusy} onClick={clearCodBill}>Clear</button>
              </div>
              {groups.map((g) => (
                <Review key={g.t} title={g.t} hint={g.h} tone={g.tone} rows={g.rows.map(line)} picked={cbSel} onPick={setCbSel} trackUrl={trackingUrl} onVerify={copyTrackingOnVerify} />
              ))}
            </>
          )}
        </div>
      );
    })()}

    {trackSubTab === "deliv" && (() => {
      const any = delivMatches.length + ofdMatches.length + revertMatches.length + cancelMatches.length + holdMatches.length > 0;
      const common = { busy: delivBusy, days: delivDays, trackUrl: trackingUrl, onVerify: copyTrackingOnVerify };
      const line = (to, tone) => (m) => ({ ...m, to, tone, note: [delivWhenText(m), m.lastEvent || m.fileStatus].filter(Boolean).join(" · ") });
      return (
        <div className="fr">
          <FileDrop
            title="India Post tracking file"
            text="Choose the bulk-articles-tracking .xlsx export, or drop it here. You see every change before it is saved. Delivered COD parcels become Money received, paid ones Delivered. Parcels out for delivery also go on your Track page."
            busy={delivBusy}
            files={delivFileName ? [delivFileName] : []}
            notes={[
              delivSkipped.notDelivered > 0 && `${delivSkipped.notDelivered} still on the way`,
              delivSkipped.already > 0 && `${delivSkipped.already} already set`,
              delivSkipped.cancelled > 0 && `${delivSkipped.cancelled} out for delivery but cancelled here, left out`,
              delivSkipped.unmatched > 0 && `${delivSkipped.unmatched} with no matching order`,
            ]}
            onFiles={(files) => handleDelivFile({ target: { files } })}
          />
          {ofdDone > 0 && (
            <p className="fr-done" role="status">
              <CheckCircle size={19} />
              <span><b>{ofdDone} out for delivery</b>, now on your Track page. No WhatsApp or email has been sent yet.</span>
              <button type="button" className="fr-btn is-main" onClick={() => goToTab("track")}>Open Track</button>
            </p>
          )}
          {any && (
            <>
              <Totals
                items={[
                  { l: "Delivered", v: delivMatches.length },
                  { l: "Out for delivery", v: ofdMatches.length },
                  { l: "Returned to us", v: cancelMatches.length, warn: cancelMatches.length > 0 },
                  { l: "On hold", v: holdMatches.length },
                  { l: "Wrongly delivered", v: revertMatches.length, warn: revertMatches.length > 0 },
                ]}
              />
              <div className="fr-acts">
                <button type="button" className="fr-btn is-quiet" disabled={delivBusy} onClick={clearDeliv}>Clear this file</button>
              </div>
            </>
          )}
          {cancelMatches.length > 0 && (
            <Review
              {...common}
              title="Returned to us"
              hint="The parcel came back, so the order gets cancelled."
              tone="bad"
              rows={cancelMatches.map(line("Cancelled", "bad"))}
              picked={cancelSel}
              onPick={setCancelSel}
              action={(n) => `Cancel ${n} order${n === 1 ? "" : "s"}`}
              onApply={pushCancelUpdates}
            />
          )}
          {delivMatches.length > 0 && (
            <Review
              {...common}
              title="Delivered"
              rows={delivMatches.map((m) => {
                const cod = m.isCOD && !delivForceDelivered;
                const x = line(delivForceDelivered ? "Delivered" : m.newStatus, cod ? "warn" : "good")(m);
                return m.paidOut ? { ...x, odd: true, note: `${x.note} · already Delivered, so probably paid out` } : x;
              })}
              picked={delivSel}
              onPick={setDelivSel}
              extra={
                <label title="COD parcels too, instead of Money received">
                  <input type="checkbox" checked={delivForceDelivered} onChange={(e) => setDelivForceDelivered(e.target.checked)} />
                  Set all as Delivered
                </label>
              }
              action={(n) => `Save ${n}`}
              onApply={pushDelivUpdates}
            />
          )}
          {ofdMatches.length > 0 && (
            <Review
              {...common}
              title="Out for delivery"
              hint="With the postman. Saving also adds them to Track, ready to message."
              rows={ofdMatches.map((m) => {
                const x = line(OFD_STATUS, "good")(m);
                const why = m.old ? "went out on an earlier day, so check it first" : m.isSet ? "already set, only added to Track" : "";
                return why ? { ...x, odd: m.old, note: `${x.note} · ${why}` } : x;
              })}
              picked={ofdSel}
              onPick={setOfdSel}
              action={(n) => `Save ${n}`}
              onApply={pushOfdUpdates}
            />
          )}
          {holdMatches.length > 0 && (
            <Review
              {...common}
              title="On hold at India Post"
              hint="Ask the customer to collect it before it is sent back."
              tone="warn"
              rows={holdMatches.map(line(HOLD_STATUS, "warn"))}
              picked={holdSel}
              onPick={setHoldSel}
              action={(n) => `Mark ${n} on hold`}
              onApply={pushHoldUpdates}
              contact={askToCollect}
            />
          )}
          {revertMatches.length > 0 && (
            <Review
              {...common}
              title="Wrongly delivered"
              hint="Marked delivered here, but India Post says they are not."
              tone="warn"
              rows={revertMatches.map((m) => line(revertTo(m), "warn")(m))}
              picked={revertSel}
              onPick={setRevertSel}
              extra={
                <select aria-label="Move them to" value={revertStatus} disabled={delivBusy} onChange={(e) => setRevertStatus(e.target.value)}>
                  <option value="">What the file says</option>
                  {TRACK_STATUS_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              }
              action={(n) => `Move ${n}`}
              onApply={pushRevertUpdates}
              contact={askToCollect}
            />
          )}
        </div>
      );
    })()}

    {trackSubTab === "paste" && (
      <>
    {smsStatus?.items?.length > 0 && (() => {
      const del = smsStatus.items.filter((i) => i.target === "Delivered");
      const ofd = smsStatus.items.filter((i) => i.target !== "Delivered");
      return (
        <div className="mo-sms-status">
          <div className="mo-sms-status-h">
            <b>From today&apos;s SMS</b>
            <span>
              {del.length > 0 && `${del.length} delivered`}
              {del.length > 0 && ofd.length > 0 && " · "}
              {ofd.length > 0 && `${ofd.length} out for delivery`}
            </span>
          </div>
          <ul>
            {[...del, ...ofd].map((i) => (
              <li key={i.oid}>
                <span className="nm">{i.name}</span>
                <span className="id">{i.sid}</span>
                <span className={`to ${i.target === "Delivered" ? "dlv" : "ofd"}`}>
                  {i.cur} → {i.target}
                </span>
              </li>
            ))}
          </ul>
          <div className="mo-sms-status-a">
            <button type="button" className="ghost" disabled={smsStatusBusy} onClick={() => setSmsStatus(null)}>
              Not now
            </button>
            <button type="button" disabled={smsStatusBusy} onClick={applySmsStatus}>
              {smsStatusBusy ? "Updating…" : `Update ${smsStatus.items.length} order${smsStatus.items.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      );
    })()}
    <div className={`mo-track-paste${trackList.length ? " compact" : ""}`}>
      {inApp && (
        <div className="mo-sms-box">
          <div className="mo-sms-range" role="group" aria-label="SMS dates">
            {[
              ["today", "Today"],
              ["yesterday", "Yesterday"],
              ["3", "3 days"],
              ["7", "7 days"],
              ["custom", "Dates…"],
            ].map(([k, l]) => (
              <button
                key={k}
                type="button"
                aria-pressed={smsRange === k}
                className={smsRange === k ? "on" : ""}
                onClick={() => setSmsRange(k)}
              >
                {l}
              </button>
            ))}
          </div>
          {smsRange === "custom" && (
            <div className="mo-sms-dates">
              <label>
                From
                <input type="date" value={smsFrom} max={smsTo || undefined} onChange={(e) => setSmsFrom(e.target.value)} />
              </label>
              <label>
                To
                <input type="date" value={smsTo} min={smsFrom || undefined} onChange={(e) => setSmsTo(e.target.value)} />
              </label>
            </div>
          )}
          <button
            type="button"
            className="mo-sms-fetch"
            disabled={smsRange === "custom" && !smsFrom}
            onClick={nativeFetchSms}
          >
            <MessageCircle size={18} />
            <span>
              <b>
                Fetch India Post SMS ·{" "}
                {smsRange === "today"
                  ? "today"
                  : smsRange === "yesterday"
                    ? "yesterday"
                    : smsRange === "custom"
                      ? smsFrom
                        ? `${smsFrom.split("-").reverse().join("/")}${smsTo ? ` – ${smsTo.split("-").reverse().join("/")}` : " – today"}`
                        : "pick dates"
                      : `last ${smsRange} days`}
              </b>
              <small>Adds the tracking IDs (no duplicates) and offers to mark Delivered / Out for delivery</small>
            </span>
          </button>
        </div>
      )}
      <button
        type="button"
        className="mo-paste-dash"
        onClick={pasteFromClipboard}
      >
        <span className="mo-paste-dash-ic">
          <Copy size={22} />
        </span>
        <span className="mo-paste-dash-t">
          Tap to paste tracking IDs
        </span>
        <span className="mo-paste-dash-s">
          We&apos;ll pull only the IDs from your clipboard and match the
          orders below — keep tapping as you copy more.
        </span>
      </button>
      <details className="mo-paste-manual">
        <summary>Or paste manually</summary>
        <textarea
          className="admin-input mo-track-textarea"
          rows={4}
          placeholder={
            "Paste tracking IDs, the SMS text, or India Post booking rows (with receiver names to auto-link new numbers)…\ne.g. CX042819326IN EY484883105IN CM149478023IN"
          }
          value={trackInput}
          onChange={(e) => setTrackInput(e.target.value)}
        />
        <div className="mo-track-paste-actions">
          <span className="mo-track-hint">
            {extractArticleNumbers(trackInput).length} ID
            {extractArticleNumbers(trackInput).length === 1 ? "" : "s"}{" "}
            detected
          </span>
          <button
            type="button"
            className="mo-track-add"
            disabled={extractArticleNumbers(trackInput).length === 0}
            onClick={() => addTrackingBatch()}
          >
            <Search size={15} /> Match orders
          </button>
        </div>
      </details>
    </div>
    {trackError && <div className="mo-track-error">{trackError}</div>}
    <PasteResult
      summary={trackSummary}
      failed={trackFailed}
      onCopy={(ids) =>
        navigator.clipboard
          .writeText(ids.join(" "))
          .then(() => showToast(`${ids.length} ID${ids.length === 1 ? "" : "s"} copied ✓`, "success"))
          .catch(() => showToast("Couldn't copy. Try again.", "info"))
      }
    />
    {trackHidden > 0 && (
      <p className="tk-hidden">{trackHidden === 1 ? "1 parcel is" : `${trackHidden} parcels are`} left out because the order is cancelled, returned or refunded.</p>
    )}
    {trackList.length > 0 && (
      <>
        <TrackParcels
          rows={trackList}
          orders={orders}
          drafts={Object.fromEntries(
            Object.entries(trackStatusDrafts).filter(([k]) => trackList.some((r) => sidUp(r["Shipping ID"]) === sidUp(k))),
          )}
          flash={trackFlash}
          selecting={trackSelectMode}
          picked={trackSel}
          pushing={trackPushBusy}
          mailing={trackEmailBulkProgress}
          emailKey={trackEmailBulkKey}
          onEmailKey={setTrackEmailBulkKey}
          api={{
            statuses: TRACK_STATUS_OPTIONS,
            waTemplates: trackWa(),
            emailTemplates: emailStatusTemplates,
            emailSentAt,
            emailing: emailingOrder !== "",
            statusColor: moStatusColor,
            bookImage: getBookImage,
            view: (name) => {
              const src = getBookImage(name);
              if (src) setViewerImg({ src, name });
            },
            reviewRow: tpAskRow,
            review: (o) => {
              if (!isDeliveredOrder(o)) return null;
              const phone = phone10Of(o);
              if (!phone) return null;
              return {
                phone,
                at: tpAsked[phone] || 0,
                ready: tpSplit([o]).ready.length > 0,
                why: tpSplit([o]).skipped[0]?.why || "",
              };
            },
            askReviews: (keys) => messageTracked(keys, TP_KEY),
            track: handleTrackPackage,
            remove: removeTracking,
            refund: openRefund,
            setStatus: updateTrackStatus,
            pick: setTrackSel,
            toggle: (key) =>
              setTrackSel((prev) =>
                prev.some((k) => sidUp(k) === sidUp(key)) ? prev.filter((k) => sidUp(k) !== sidUp(key)) : [...prev, key],
              ),
            toggleSelecting: () =>
              setTrackSelectMode((v) => {
                if (v) setTrackSel([]);
                return !v;
              }),
            sendWa: (o, stage) => {
              const msg = waMessages(o).find((m) => m.key === stage);
              if (!msg) return;
              openWhatsApp(o["Phone Number"], msg.text);
              if (!String(o["Phone Number"] || "").trim()) return;
              if (msg.key === TP_KEY) markTpAsked([phone10Of(o)]);
              noteTrack([o["Order ID"]], `WhatsApp: ${msg.label}`);
            },
            sendEmail: (o, k) => {
              const tpl = emailStatusTemplates(o).find((t) => t.key === k);
              if (tpl) sendStatusEmailTemplate(o, tpl, { once: true });
            },
            emailAll: sendBulkTrackEmail,
            messageAll: messageTracked,
            push: pushTrackStatusUpdates,
            discard: () => {
              setTrackStatusDrafts({});
              persistStatusDrafts({});
            },
            reopen: (key) =>
              setTrackList((prev) => {
                const next = prev.map((r) => (sidUp(r["Shipping ID"]) === sidUp(key) ? { ...r, doneAt: 0 } : r));
                persistTrackList(next);
                return next;
              }),
            clearDone: async (keys) => {
              const n = keys.length;
              if (!(await ask({ title: `Clear ${n} actioned parcel${n === 1 ? "" : "s"}?`, body: "They only leave this list. The orders aren't changed.", yes: "Clear them", danger: true }))) return;
              const gone = new Set(keys.map(sidUp));
              setTrackSel((prev) => prev.filter((k) => !gone.has(sidUp(k))));
              setTrackList((prev) => {
                const next = prev.filter((r) => !gone.has(sidUp(r["Shipping ID"])));
                persistTrackList(next);
                return next;
              });
            },
            clearAll: async () => {
              if (!(await ask({ title: `Clear all ${trackList.length} tracking IDs?`, body: "Only this list is emptied. The orders aren't changed.", yes: "Clear list", danger: true }))) return;
              setTrackSel([]);
              setTrackSelectMode(false);
              clearTracking();
            },
          }}
        />
            {/* Bulk status — pinned to the bottom (above the tab bar
                on phones) and only once something is ticked, the
                same pattern as select mode on the Orders tab. */}
            {trackSelectMode &&
              trackSel.length > 0 &&
              typeof document !== "undefined" &&
              createPortal(
                <motion.div
                  className={`mo-selbar mo-track-selbar${railCollapsed ? " rail-collapsed" : ""}`}
                  role="toolbar"
                  aria-label="Selected tracking IDs"
                  initial={{ y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <button
                    type="button"
                    className="mo-selbar-x"
                    onClick={() => setTrackSel([])}
                    aria-label="Clear selection"
                  >
                    <X size={18} />
                  </button>
                  <span className="mo-selbar-count">
                    <b>{trackSel.length}</b> selected
                  </span>
                  <button
                    type="button"
                    className="mo-selbar-wa"
                    title="WhatsApp message to all selected"
                    aria-label="WhatsApp message to all selected"
                    onClick={() => {
                      messageTracked(trackSel);
                    }}
                  >
                    <FaWhatsapp size={18} />
                  </button>
                  <select
                    className="mo-selbar-select"
                    value={trackBulkStat}
                    onChange={(e) => setTrackBulkStat(e.target.value)}
                    aria-label="Status to apply"
                  >
                    {TRACK_STATUS_OPTIONS.map((st2) => (
                      <option key={st2} value={st2}>
                        {st2}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="mo-selbar-primary"
                    disabled={trackBulkBusy}
                    onClick={applyTrackBulkStatus}
                  >
                    {trackBulkBusy ? "Applying…" : "Apply"}
                  </button>
                </motion.div>,
                moPortalTarget(),
              )}

      </>
    )}
    {/* Paste history — every pasted ID, kept in this browser even
        after cards are removed or "Clear all" is used. */}
    {pasteHistory.length > 0 && (() => {
      const fmtAt = (t) => {
        const d = new Date(t);
        const today = new Date();
        const same = d.toDateString() === today.toDateString();
        return same
          ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
          : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) +
              ", " +
              d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
      };
      const tone = (r) =>
        r === "Not found" ? "fail" : r === "Already listed" || r === "Cancelled" ? "dup" : "ok";
      const shown = pasteHistory.slice(0, pasteHistShow);
      const selN = pasteHistory.filter((h) => phistSel.has(h.id)).length;
      const allSel = selN > 0 && selN === pasteHistory.length;
      const toggleSel = (id) =>
        setPhistSel((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      return (
        <section className="mo-phist">
          <div className="mo-phist-head">
            <button
              type="button"
              className="mo-phist-toggle"
              onClick={() => setPasteHistOpen((v) => !v)}
              aria-expanded={pasteHistOpen}
            >
              <ChevronDown size={15} className={`mo-track-caret${pasteHistOpen ? " open" : ""}`} />
              Paste history
              <span className="mo-phist-n">{pasteHistory.length}</span>
            </button>
            <div className="mo-phist-acts">
              <button
                type="button"
                aria-pressed={allSel}
                onClick={() => setPhistSel(allSel ? new Set() : new Set(pasteHistory.map((h) => h.id)))}
              >
                {allSel ? <X size={13} /> : <CheckSquare size={13} />} {allSel ? "Unselect all" : "Select all"}
              </button>
              <button
                type="button"
                className={selN > 0 ? "is-primary" : ""}
                title={selN > 0 ? "Copy the ticked IDs" : "Copy every ID in the history"}
                onClick={() => {
                  const list = selN > 0 ? pasteHistory.filter((h) => phistSel.has(h.id)) : pasteHistory;
                  navigator.clipboard
                    .writeText(list.map((h) => h.id).join(" "))
                    .then(() => showToast(`${list.length} ID${list.length === 1 ? "" : "s"} copied ✓`, "success"))
                    .catch(() => showToast("Couldn't copy — try again.", "info"));
                }}
              >
                <Copy size={13} /> {selN > 0 ? `Copy ${selN} selected` : `Copy all ${pasteHistory.length}`}
              </button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  if ((await ask({ title: "Clear the paste history?", body: `${pasteHistory.length} IDs are forgotten on this device. The orders aren't changed.`, yes: "Clear history", danger: true })))
                  {
                    clearPasteHistory();
                    setPhistSel(new Set());
                  }
                }}
              >
                <Trash2 size={13} /> Clear
              </button>
            </div>
          </div>
          {pasteHistOpen && (
            <>
              <div className="mo-phist-table" role="table" aria-label="Paste history">
                <div className="mo-phist-row mo-phist-th" role="row">
                  <label className="mo-phist-chk" role="columnheader" title={allSel ? "Untick all" : "Tick all"}>
                    <input
                      type="checkbox"
                      checked={allSel}
                      ref={(el) => el && (el.indeterminate = selN > 0 && !allSel)}
                      onChange={() =>
                        setPhistSel(allSel ? new Set() : new Set(pasteHistory.map((h) => h.id)))
                      }
                      aria-label="Select all IDs"
                    />
                  </label>
                  <span role="columnheader">Pasted</span>
                  <span role="columnheader">Tracking ID</span>
                  <span role="columnheader">Customer</span>
                  <span role="columnheader">Result</span>
                </div>
                {shown.map((h, hi) => {
                  const dayOf = (t) => new Date(t).toDateString();
                  const newDay = hi === 0 || dayOf(shown[hi - 1].at) !== dayOf(h.at);
                  const dayLbl = (() => {
                    const d = new Date(h.at);
                    const t0 = new Date();
                    const y = new Date(t0);
                    y.setDate(t0.getDate() - 1);
                    if (d.toDateString() === t0.toDateString()) return "Today";
                    if (d.toDateString() === y.toDateString()) return "Yesterday";
                    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
                  })();
                  const dayN = newDay ? shown.filter((x) => dayOf(x.at) === dayOf(h.at)).length : 0;
                  return (
                  <Fragment key={h.id}>
                  {newDay && (
                    <div className="mo-phist-day" role="row">
                      <span role="cell">
                        <Calendar size={13} /> {dayLbl}
                        <em>{dayN}</em>
                      </span>
                    </div>
                  )}
                  <div className={`mo-phist-row mo-phist-${tone(h.result)}${phistSel.has(h.id) ? " is-sel" : ""}`} role="row">
                    <label className="mo-phist-chk" role="cell">
                      <input
                        type="checkbox"
                        checked={phistSel.has(h.id)}
                        onChange={() => toggleSel(h.id)}
                        aria-label={`Select ${h.id}`}
                      />
                    </label>
                    <span className="mo-phist-at" role="cell">{fmtAt(h.at)}</span>
                    <button
                      type="button"
                      role="cell"
                      className="mo-phist-id"
                      title="Copy ID & open India Post tracking"
                      onClick={() => handleTrackPackage(h.id)}
                    >
                      {h.id}
                    </button>
                    <span className="mo-phist-who" role="cell">
                      {h.name ? (
                        <>
                          <b>{h.name}</b>
                          <small>
                            {[h.orderId, h.city].filter(Boolean).join(" · ")}
                          </small>
                        </>
                      ) : (
                        <small>—</small>
                      )}
                    </span>
                    <span role="cell">
                      <em className={`mo-phist-res ${tone(h.result)}`}>{h.result}</em>
                    </span>
                  </div>
                  </Fragment>
                  );
                })}
              </div>
              {pasteHistory.length > shown.length && (
                <button
                  type="button"
                  className="mo-phist-more"
                  onClick={() => setPasteHistShow((n) => n + 50)}
                >
                  Show {Math.min(50, pasteHistory.length - shown.length)} more
                </button>
              )}
            </>
          )}
        </section>
      );
    })()}
      </>
    )}
  </div>
  );
}
