"use client";
// Dispatch, Create product and UTM links pages.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import { showToast } from "@/context/ToastContext";
import { isGiftOrder } from "@/utils/giftOrder";
import { thunderCity } from "@/lib/thunderDelivery";
import {
  Camera, Check, CheckSquare, ChevronDown, ChevronUp, Download, Gift, Images, Layers, List,
  MailCheck, Palette, Plus, Printer, ScanLine, Send, Share2, Trash2, Truck, UploadCloud, X, Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import AdminSheet, { ask } from "@/components/manage-orders/AdminSheet";
import { parseAddonsField } from "@/utils/addonsField";
import { SPEED_MAX_GRAMS, codNetFor } from "@/utils/indiaPostBulk";
import { createPortal } from "react-dom";
import IpSheetButtons from "@/components/manage-orders/IpSheetButtons";
import Loader2 from "@/components/manage-orders/LineLoader";

export default function DispatchPage({ p }) {
  const {
    BarcodeScanner, DispatchSwipe, IndiaPostSheet, ProductLink, UtmLinks, addScanId,
    applyDispatchPaste, bookIdsRaw, bookKey, bookMatchedOrders, bookPushBusy, bookSub, bookWeights,
    bookedImporting, bookedInfo, bookedOrders, commitParcel, copiedId, copyDispatchLink,
    copyToClipboard, darkMode, discardPendingShipments, dispGroup, dispLinkCopied, dispPaste,
    dispShareOpen, dispSheetOpen, dispatchIds, dispatchQuery, dispatchSel, downloadBarcodeLabels,
    downloadCoversPNG, downloadDecoratedAddressLabelsPDF, downloadGiftNotes, downloadLabelSet,
    dqOpen, dqSaving, dqView, editScanId, emailOnPush, getBookImage, getOrderDate, giftNoteOf,
    importBookWeights, importBookedTracking, ipHasWeightSizes, ipProduct, isPhone, isSpeedShip,
    isThunderOrder, labelSetOf, markOrderBooked, moPortalTarget, onScanDetect, openIpBulkForOrders,
    openScanUpload, orderFormData, orderMatchesQuery, orderNotes, orders, parcelStateOf,
    pendingShipIds, pendingTracking, persistDispatch, pickChecked, pickDispGroup, pushBookTracking,
    pushEmailTargets, pushPendingShipments, pushScanIds, pushingTracking, queueParcelLocal,
    railCollapsed, removeScanId, renderOrderCard, scanBusy, scanIds, scanOpen, scanProgress,
    scanPushing, scannerOpen, setBookIdsRaw, setBookWeights, setDispPaste, setDispShareOpen,
    setDispSheetOpen, setDispatchQuery, setDispatchSel, setDqOpen, setDqView, setEmailBulkOpen,
    setEmailBulkScope, setLabelPick, setParcelDrafts, setScanOpen, setScannerOpen, setTrackDrafts,
    setTrackScanFor, toggleEmailOnPush, unmarkOrderBooked,
  } = p;
  return (
    <div className="mo-book-tab">
    {/* Dispatch queue — orders moved here from the Orders cards (any
        status). Select rows, then download decorated address labels
        (colour or B&W, 4 per A4 landscape page, 2×2). */}
    {bookSub === "queue" && (() => {
      const dQueue = orders.filter((o) =>
        dispatchIds.includes(o["Order ID"]),
      );
      // Bottom-bar search narrows the queue (name, pincode, book…).
      const dOrders = dispatchQuery.trim()
        ? dQueue.filter((o) => orderMatchesQuery(o, dispatchQuery))
        : dQueue;
      const scope = dispatchSel.length
        ? dOrders.filter((o) => dispatchSel.includes(o["Order ID"]))
        : dOrders;
      const dl = (mono) => {
        if (!scope.length) {
          showToast("Select orders first.", "error");
          return;
        }
        setLabelPick({
          list: scope,
          kind: "addr",
          title: `Labels · ${mono ? "black & white" : "colour"}`,
          run: (pick, opt) =>
            downloadDecoratedAddressLabelsPDF(
              pick.map(orderFormData),
              `dispatch_labels_${mono ? "bw" : "color"}.pdf`,
              { mono, perPage: opt?.perPage },
            ),
        });
      };
      const allSel =
        dOrders.length > 0 && dispatchSel.length === dOrders.length;
      const selN = dispatchSel.length;
      // India Post split for the current selection.
      const ipPool = scope.filter(ipHasWeightSizes);
      const speedN = ipPool.filter(
        (o) => ipProduct(o) === "speed",
      ).length;
      const contractN = ipPool.length - speedN;
      // Smart order: what to hand over first. Stage by what's done on
      // the parcel, then Speed before Contractual, oldest order first.
      const stageOf = (o) => {
        const st = parcelStateOf(o);
        if (st.w && st.trk) return "ready";
        if (st.w) return "track";
        return "weigh";
      };
      const ageOf = (o) => getOrderDate(o)?.getTime() || 0;
      // Thunder (next-day Speed Post) first, then Speed, gifts before plain.
      const prio = (o) =>
        (isThunderOrder(o) ? -4 : 0) + (isSpeedShip(o) ? 0 : 2) + (isGiftOrder(o) ? 0 : 1);
      const smartSort = (a, b) =>
        prio(a) - prio(b) || (ageOf(a) || Infinity) - (ageOf(b) || Infinity);
      const stageRows = { ready: [], track: [], weigh: [] };
      dOrders.forEach((o) => stageRows[stageOf(o)].push(o));
      Object.values(stageRows).forEach((r) => r.sort(smartSort));
      const dispGroups = [
        { k: "ready", step: 1, title: "Ready to hand over", hint: "Weighed & tracking ID added — post these first", rows: stageRows.ready },
        { k: "track", step: 2, title: "Add tracking ID", hint: "Weighed — book at the counter, then scan the ID", rows: stageRows.track },
        { k: "weigh", step: 3, title: "Weigh & pack", hint: "Enter weight — size is pre-filled", rows: stageRows.weigh },
      ];
      // By book: the title shared by the most queued orders becomes a
      // group, then the next, … ; orders with no shared title go last.
      const titlesOf = (o) => [
        ...new Set(
          (o.parsedBooks || [])
            .map((b) => String(b.name || "").replace(/\s+/g, " ").trim())
            .filter(Boolean),
        ),
      ];
      const bookGroups = (() => {
        const left = new Set(dOrders.map((o) => o["Order ID"]));
        const byId = new Map(dOrders.map((o) => [o["Order ID"], o]));
        const out = [];
        for (;;) {
          const cnt = new Map();
          left.forEach((id) =>
            titlesOf(byId.get(id)).forEach((t) => {
              const k = t.toLowerCase();
              const c = cnt.get(k) || { t, n: 0 };
              c.n += 1;
              cnt.set(k, c);
            }),
          );
          const top = [...cnt.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t))[0];
          if (!top || top.n < 2) break;
          const rows = [...left]
            .map((id) => byId.get(id))
            .filter((o) => titlesOf(o).some((t) => t.toLowerCase() === top.t.toLowerCase()))
            .sort(smartSort);
          rows.forEach((o) => left.delete(o["Order ID"]));
          const copies = rows.reduce(
            (n, o) =>
              n +
              (o.parsedBooks || [])
                .filter((b) => String(b.name || "").replace(/\s+/g, " ").trim().toLowerCase() === top.t.toLowerCase())
                .reduce((m, b) => m + (Number(b.quantity) || 1), 0),
            0,
          );
          out.push({
            k: `book-${out.length}`,
            cls: "book",
            step: out.length + 1,
            title: top.t,
            hint: `${copies} cop${copies === 1 ? "y" : "ies"} · pick these together`,
            rows,
          });
        }
        const rest = [...left].map((id) => byId.get(id)).sort(smartSort);
        if (rest.length)
          out.push({ k: "book-rest", cls: "rest", step: "·", title: out.length ? "Other orders" : "No shared titles", hint: "Each has different books", rows: rest });
        return out;
      })();
      // By city / By state: one group per place, biggest first.
      const placeName = (v) =>
        String(v || "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
      const groupBy = (keyOf, prefix, hintOf) => {
        const m = new Map();
        dOrders.forEach((o) => {
          const k = keyOf(o) || "Unknown";
          if (!m.has(k)) m.set(k, []);
          m.get(k).push(o);
        });
        return [...m.entries()]
          .sort((a, b) => (a[0] === "Unknown") - (b[0] === "Unknown") || b[1].length - a[1].length || a[0].localeCompare(b[0]))
          .map(([k, rows], i) => ({
            k: `${prefix}-${k}`,
            cls: "place",
            step: i + 1,
            title: k,
            hint: hintOf(rows),
            rows: rows.sort(smartSort),
          }));
      };
      const topCities = (rows) => {
        const c = new Map();
        rows.forEach((o) => {
          const n = placeName(o["City"]);
          if (n) c.set(n, (c.get(n) || 0) + 1);
        });
        const list = [...c.entries()].sort((a, b) => b[1] - a[1]);
        const shown = list.slice(0, 3).map(([n, k]) => `${n} ${k}`).join(" · ");
        return list.length > 3 ? `${shown} · +${list.length - 3} more` : shown || "—";
      };
      const cityGroups = groupBy(
        (o) => placeName(o["City"]),
        "city",
        (rows) => placeName(rows[0]?.["State"]) || "—",
      );
      const stateGroups = groupBy((o) => placeName(o["State"]), "state", topCities);
      // 24h Speed Post: orders whose pincode is in a 24/48 metro zone,
      // grouped by metro. The rest go in one last group.
      const p24Groups = (() => {
        const m = new Map();
        const rest = [];
        dOrders.forEach((o) => {
          const c = thunderCity(o["Pincode"]);
          if (!c) return rest.push(o);
          if (!m.has(c)) m.set(c, []);
          m.get(c).push(o);
        });
        const out = [...m.entries()]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([c, rows], i) => ({
            k: `p24-${c}`,
            cls: "p24",
            step: i + 1,
            title: `${c} · 24/48h Speed Post`,
            hint: `${rows.filter(isThunderOrder).length} chose Thunder · ${rows.filter((o) => !isThunderOrder(o)).length} can be upgraded`,
            rows: rows.sort(smartSort),
          }));
        if (rest.length)
          out.push({ k: "p24-rest", cls: "rest", step: "·", title: "Not in a 24h zone", hint: "Standard / Speed Post only", rows: rest.sort(smartSort) });
        return out;
      })();
      const dqCod = dOrders.filter((o) => /cash|cod/i.test(String(o["Payment Type"] || ""))).length;
      const dqSpeed = dOrders.filter((o) => isSpeedShip(o)).length;
      const dqGift = dOrders.filter(isGiftOrder).length;
      const dqOldest = dOrders.reduce((m, o) => {
        const t = ageOf(o);
        return t && (!m || t < m) ? t : m;
      }, 0);
      const dqOldestDays = dqOldest ? Math.floor((Date.now() - dqOldest) / 86400000) : null;
      return (
        <div className={`mo-dispatch${isPhone && dqView === "swipe" ? " dq-swipe-on" : ""}`}>
          <div className="dqh">
            {dOrders.length > 0 && (
              <div className="dqh-sum" aria-label="Queue summary">
                <div className="dqh-stages">
                  {[
                    ["weigh", "To weigh", stageRows.weigh],
                    ["track", "Need tracking", stageRows.track],
                    ["ready", "Ready to go", stageRows.ready],
                  ].map(([k, l, rows]) => {
                    const ids = rows.map((o) => o["Order ID"]);
                    const on = ids.length > 0 && ids.length === dispatchSel.length && ids.every((id) => dispatchSel.includes(id));
                    return (
                      <button key={k} type="button" className={on ? "on" : ""} aria-pressed={on} disabled={!ids.length} title={on ? "Untick these" : "Tick these parcels"} onClick={() => setDispatchSel(on ? [] : ids)}>
                        <b>{ids.length}</b>
                        <span>{l}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="dqh-bar" aria-hidden="true">
                  <i className="ready" style={{ flexGrow: stageRows.ready.length }} />
                  <i className="track" style={{ flexGrow: stageRows.track.length }} />
                  <i className="weigh" style={{ flexGrow: stageRows.weigh.length }} />
                </div>
                <p>
                  {[
                    `${dqSpeed} Speed Post`,
                    `${dqCod} COD`,
                    dqGift > 0 && `${dqGift} gift`,
                  ].filter(Boolean).join(" · ")}
                  {dqOldestDays !== null && (
                    <> · <span className={dqOldestDays >= 3 ? "late" : ""}>oldest order {dqOldestDays === 0 ? "today" : `${dqOldestDays} day${dqOldestDays === 1 ? "" : "s"} ago`}</span></>
                  )}
                  {dispatchQuery.trim() && ` · showing ${dOrders.length} of ${dQueue.length}`}
                </p>
              </div>
            )}
            <div className="dqh-acts">
              <div className="dq-view" role="tablist" aria-label="Dispatch view">
                {[
                  ["swipe", "Swipe", Layers],
                  ["list", "List", List],
                ].map(([k, l, Ic]) => (
                  <button key={k} type="button" role="tab" aria-selected={dqView === k} className={dqView === k ? "on" : ""} onClick={() => setDqView(k)}>
                    {dqView === k && (
                      <motion.span layoutId="dq-view-pill" className="dq-view-pill" transition={{ type: "spring", stiffness: 520, damping: 38 }} />
                    )}
                    <Ic size={14} /> {l}
                  </button>
                ))}
              </div>
              {dOrders.length > 0 && (
                <>
                  <label className="dqh-group">
                    <span>Group</span>
                    <select value={dispGroup} onChange={(e) => pickDispGroup(e.target.value)} aria-label="Group dispatch cards">
                      <option value="off">As queued</option>
                      <option value="stage">Smart order</option>
                      <option value="book">By book</option>
                      <option value="city">By city</option>
                      <option value="state">By state</option>
                      <option value="p24">24h Speed Post</option>
                    </select>
                    <ChevronDown size={15} />
                  </label>
                {["city", "state", "p24"].includes(dispGroup) && (() => {
                  const gs = dispGroup === "city" ? cityGroups : dispGroup === "state" ? stateGroups : p24Groups;
                  const anyOpen = gs.some((g) => dqOpen[`${dispGroup}:${g.k}`]);
                  return (
                    <button
                      type="button"
                      className="dqh-btn is-quiet"
                      onClick={() =>
                        setDqOpen((p) => {
                          const n = { ...p };
                          gs.forEach((g) => (n[`${dispGroup}:${g.k}`] = !anyOpen));
                          return n;
                        })
                      }
                    >
                      {anyOpen ? "Collapse all" : "Expand all"}
                    </button>
                  );
                })()}
                {(() => {
                  const toSave = dOrders
                    .map((o) => [o, parcelStateOf(o)])
                    .filter(([, st]) => st.saveable);
                  return (
                    <button
                      type="button"
                      className="dqh-btn"
                      disabled={!toSave.length}
                      title={
                        toSave.length
                          ? `Save weight, size & tracking on ${toSave.length} card${toSave.length === 1 ? "" : "s"}`
                          : "Nothing new to save — enter a weight on a card first"
                      }
                      onClick={() => {
                        toSave.forEach(([o, st]) => commitParcel(o, st));
                        showToast(
                          `Saved ${toSave.length} parcel${toSave.length === 1 ? "" : "s"} · push to the sheet when you're done`,
                          "success",
                        );
                      }}
                    >
                      <Check size={14} /> Save all
                      {toSave.length > 0 && toSave.length}
                    </button>
                  );
                })()}
                  {selN === 0 && (
                    <button type="button" className="dqh-btn" onClick={() => setDispatchSel(dOrders.map((o) => o["Order ID"]))}>
                      <CheckSquare size={15} /> Select all
                    </button>
                  )}
                </>
              )}
              <button type="button" className="dqh-btn" onClick={() => setDispShareOpen(true)}>
                <Share2 size={15} /> Share
              </button>
              {dOrders.length > 0 && (
                <button
                  type="button"
                  className="dqh-btn is-quiet"
                  onClick={async () => {
                    if (!(await ask({ title: `Empty the dispatch queue?`, body: `${dQueue.length} order${dQueue.length === 1 ? "" : "s"} leave this list. The orders themselves aren't changed.`, yes: "Empty queue", danger: true }))) return;
                    persistDispatch([]);
                    setDispatchSel([]);
                  }}
                >
                  <Trash2 size={15} /> Empty queue
                </button>
              )}
            </div>
          </div>

          {isPhone && dqView === "swipe" ? (
            <DispatchSwipe
              orders={[...dOrders].sort(smartSort).map((o) => ({
                ...o,
                __speed: isSpeedShip(o),
                __thunder: isThunderOrder(o),
                __gift: isGiftOrder(o),
                __bm: Number(parseAddonsField(String(o["Gift Wrap"] || "")).bookmarkQty) || 0,
                __cod: /cash|cod/i.test(String(o["Payment Type"] || "")) ? codNetFor(o).net : 0,
                __covers: (o.parsedBooks || []).map((b) => getBookImage(b.name)).filter(Boolean),
              }))}
              parcelStateOf={parcelStateOf}
              setDraft={(oid, patch) =>
                setParcelDrafts((p) => {
                  const o = orders.find((x) => x["Order ID"] === oid);
                  const base = o ? parcelStateOf(o).d : {};
                  return { ...p, [oid]: { ...base, ...(p[oid] || {}), ...patch } };
                })
              }
              setTrack={(oid, v) => setTrackDrafts((p) => ({ ...p, [oid]: v }))}
              bookedInfo={bookedInfo}
              onBooked={(o, silent) => {
                const st = parcelStateOf(o);
                const oid = o["Order ID"];
                markOrderBooked(oid, st.t || st.trk);
                // Swipe right = selected in List view too.
                if (!silent) setDispatchSel((p) => (p.includes(oid) ? p : [...p, oid]));
                // Booking also keeps anything typed on the card (on this phone).
                if (!silent && st.dirty && st.d.w) queueParcelLocal(o);
              }}
              onNotBooked={(o, silent) => {
                const oid = o["Order ID"];
                unmarkOrderBooked(oid);
                // Swipe left = not selected in List view.
                if (!silent) setDispatchSel((p) => p.filter((x) => x !== oid));
              }}
              isSelected={(oid) => dispatchSel.includes(oid)}
              onSelect={(oid, on) =>
                setDispatchSel((p) => (on ? (p.includes(oid) ? p : [...p, oid]) : p.filter((x) => x !== oid)))
              }
              onScan={(oid) => setTrackScanFor(oid)}
              onSaveNow={queueParcelLocal}
              savingIds={dqSaving}
              pendingIds={pendingShipIds}
              finish={(() => {
                const pend = orders.filter((o) => pendingShipIds.includes(String(o["Order ID"])));
                const ready = pend.filter(ipHasWeightSizes);
                const speedN = ready.filter((o) => ipProduct(o) === "speed").length;
                return {
                  n: pendingShipIds.length,
                  tracked: pendingShipIds.filter((id) => pendingTracking[id]).length,
                  speedN,
                  contractN: ready.length - speedN,
                  onSpeed: () => openIpBulkForOrders("speed", pend),
                  onContract: () => openIpBulkForOrders("contractual", pend),
                  emailN: pushEmailTargets().length,
                  emailOn: emailOnPush,
                  setEmailOn: toggleEmailOnPush,
                  pushing: pushingTracking,
                  onPush: pushPendingShipments,
                  onDiscard: discardPendingShipments,
                };
              })()}
              onListView={() => setDqView("list")}
              query={dispatchQuery}
              setQuery={setDispatchQuery}
              dark={darkMode}
            />
          ) : dOrders.length === 0 && dQueue.length > 0 ? (
            <p className="mo-dispatch-empty">
              No queued order matches “{dispatchQuery.trim()}”.{" "}
              <button
                type="button"
                className="mo-selbar-link"
                onClick={() => setDispatchQuery("")}
              >
                Clear search
              </button>
            </p>
          ) : dOrders.length === 0 ? (
            <p className="mo-dispatch-empty">
              No orders queued yet. On any order card, tap the{" "}
              <Send size={12} /> icon to move it here for label
              printing — regardless of its status.
            </p>
          ) : (
            <>
              {/* Full order cards — identical to the Orders tab — so the
                  dispatch queue is fully manageable here. Each card has a
                  small "remove from queue" control in its top-right. */}
              {(() => {
                const dCard = (order, idx) => {
                  const oid = order["Order ID"];
                  const selected = dispatchSel.includes(oid);
                  return (
                    <div
                      className={`mo-dispatch-card-wrap${selected ? " sel" : ""}`}
                      key={oid}
                    >
                      {renderOrderCard(order, idx, {
                        mode: true,
                        selected,
                        toggle: () =>
                          setDispatchSel((p) =>
                            p.includes(oid)
                              ? p.filter((x) => x !== oid)
                              : [...p, oid],
                          ),
                      })}
                    </div>
                  );
                };
                if (dispGroup === "off")
                  return (
                    <div className="admin-orders-grid mo-dispatch-grid">
                      {dOrders.map(dCard)}
                    </div>
                  );
                let i = 0;
                const shut = ["city", "state", "p24"].includes(dispGroup);
                const groups =
                  dispGroup === "book" ? bookGroups
                  : dispGroup === "city" ? cityGroups
                  : dispGroup === "state" ? stateGroups
                  : dispGroup === "p24" ? p24Groups
                  : dispGroups;
                return groups.map((g) => {
                  if (!g.rows.length) return null;
                  const key = `${dispGroup}:${g.k}`;
                  const open = shut ? !!dqOpen[key] : dqOpen[key] !== false;
                  const ids = g.rows.map((o) => o["Order ID"]);
                  const allIn = ids.every((id) => dispatchSel.includes(id));
                  return (
                    <section className={`mo-dq-sec ${g.cls || g.k}${open ? "" : " is-shut"}`} key={g.k}>
                      <header
                        className="mo-dq-sec-head mo-dq-sec-tap"
                        role="button"
                        tabIndex={0}
                        aria-expanded={open}
                        onClick={() => setDqOpen((p) => ({ ...p, [key]: !open }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setDqOpen((p) => ({ ...p, [key]: !open }));
                          }
                        }}
                      >
                        <span className="mo-dq-sec-t">
                          {g.title}
                          <small>{g.hint}</small>
                        </span>
                        <button
                          type="button"
                          className={`mo-dq-sec-sel${allIn ? " on" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDispatchSel((p) =>
                              allIn ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])],
                            );
                          }}
                        >
                          {allIn ? "Unselect" : "Select"}
                        </button>
                        <b className="mo-dq-sec-n">{g.rows.length}</b>
                        <ChevronDown size={16} className="mo-dq-sec-chev" />
                      </header>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            className="admin-orders-grid mo-dispatch-grid"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            style={{ overflow: "hidden" }}
                          >
                            {g.rows.map((o) => dCard(o, i++))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </section>
                  );
                });
              })()}
              {selN === 0 && (
                <p className="mo-dispatch-hint">
                  Select orders (tap a card’s checkbox, or{" "}
                  <b>Select all</b>) — a selection bar opens at the bottom
                  with label &amp; India Post actions.
                </p>
              )}
            </>
          )}

          {/* Selection bar + Actions sheet — the same components as the
              Orders tab, so selecting works identically in both places. */}
          {selN > 0 &&
            typeof document !== "undefined" &&
            createPortal(
              <motion.div
                className={`mo-selbar${railCollapsed ? " rail-collapsed" : ""}`}
                role="toolbar"
                aria-label="Selected dispatch orders"
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <button
                  type="button"
                  className="mo-selbar-x"
                  onClick={() => {
                    setDispatchSel([]);
                    setDispSheetOpen(false);
                  }}
                  aria-label="Clear selection"
                >
                  <X size={18} />
                </button>
                <span className="mo-selbar-count">
                  <b>{selN}</b> selected
                </span>
                <button
                  type="button"
                  className="mo-selbar-link"
                  onClick={() =>
                    setDispatchSel(
                      allSel ? [] : dOrders.map((o) => o["Order ID"]),
                    )
                  }
                >
                  {allSel ? "Clear" : `Select all ${dOrders.length}`}
                </button>
                <button
                  type="button"
                  className="mo-selbar-primary"
                  onClick={() => setDispSheetOpen(true)}
                  aria-haspopup="dialog"
                >
                  Actions <ChevronUp size={16} />
                </button>
              </motion.div>,
              moPortalTarget(),
            )}

          {typeof document !== "undefined" &&
            createPortal(
              <AnimatePresence>
                {selN > 0 &&
                  dispSheetOpen &&
                  (() => {
                    const close = () => setDispSheetOpen(false);
                    const ipMissing = scope.length - ipPool.length;
                    return (
                      <AdminSheet key="mo-disp" title={`${selN} order${selN === 1 ? "" : "s"} selected`} label="Actions for selected dispatch orders" fill side onClose={close}>
                          
                          
                          <div className="mo-sheet-body">
                            <section className="mo-sheet-sec">
                              <h4>Print · {selN} selected</h4>
                              <div className="mo-sheet-list">
                                <button
                                  type="button"
                                  onClick={() => {
                                    dl(true);
                                    close();
                                  }}
                                >
                                  <Printer size={17} />
                                  <span>
                                    Labels · black &amp; white
                                    <em>4 per A4 landscape page · best for printing</em>
                                  </span>
                                  <b>{scope.length}</b>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadBarcodeLabels(scope);
                                    close();
                                  }}
                                >
                                  <ScanLine size={17} />
                                  <span>
                                    Labels · with barcode
                                    <em>Black &amp; white · scan the order on Settings → Scan orders</em>
                                  </span>
                                  <b>{scope.length}</b>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    dl(false);
                                    close();
                                  }}
                                >
                                  <Palette size={17} />
                                  <span>
                                    Labels · colour
                                    <em>4 per A4 landscape page</em>
                                  </span>
                                  <b>{scope.length}</b>
                                </button>
                                {(() => {
                                  const gn = scope.filter((o) => giftNoteOf(o)).length;
                                  return (
                                    <button
                                      type="button"
                                      className="mo-sheet-giftnotes"
                                      disabled={!gn}
                                      onClick={() => {
                                        downloadGiftNotes(scope);
                                        close();
                                      }}
                                    >
                                      <Gift size={17} />
                                      <span>
                                        Gift notes
                                        <em>{gn ? "Note cards to tuck in · up to 4 per page" : "No gift notes in these orders"}</em>
                                      </span>
                                      <b>{gn}</b>
                                    </button>
                                  );
                                })()}
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadCoversPNG("all", scope);
                                    close();
                                  }}
                                >
                                  <Images size={17} />
                                  <span>
                                    Book covers
                                    <em>One image of every cover, to pick books</em>
                                  </span>
                                  <b>{scope.length}</b>
                                </button>
                              </div>
                            </section>

                            <section className="mo-sheet-sec">
                              <h4>Template labels · 4 per A4 page</h4>
                              <div className="mo-sheet-list">
                                {[
                                  { kind: "gift", Icon: Gift, title: "Gift labels", em: "Confetti, surprise note & unwrap QR" },
                                  { kind: "speed", Icon: Truck, title: "Express labels", em: "Priority Speed Post template" },
                                  { kind: "p24", Icon: Zap, title: "24h Speed Post labels", em: "Only pincodes in India Post 24/48h zones" },
                                ].flatMap(({ kind, Icon, title, em }) => {
                                  const cnt = labelSetOf(scope, kind).length;
                                  return [false, true].map((mono) => (
                                    <button
                                      key={`${kind}-${mono}`}
                                      type="button"
                                      disabled={!cnt}
                                      onClick={() => {
                                        downloadLabelSet(scope, kind, mono);
                                        close();
                                      }}
                                    >
                                      {mono ? <Printer size={17} /> : <Icon size={17} />}
                                      <span>
                                        {title} · {mono ? "black & white" : "colour"}
                                        <em>{em}</em>
                                      </span>
                                      <b>{cnt}</b>
                                    </button>
                                  ));
                                })}
                              </div>
                            </section>

                            <section className="mo-sheet-sec">
                              <h4>India Post booking · {selN} selected</h4>
                              <p className="mo-sheet-note">
                                Tracking ID decides first (E… Speed, C… Contractual), then weight and the customer’s choice.
                                {ipMissing > 0 &&
                                  ` ${ipMissing} without weight & size will be skipped.`}
                              </p>
                              <IpSheetButtons
                                speed={{
                                  n: speedN,
                                  label: "Speed Post",
                                  hint: `E… tracking IDs, else under ${SPEED_MAX_GRAMS} g or customer chose Speed`,
                                  onClick: () => {
                                    openIpBulkForOrders("speed", scope);
                                    close();
                                  },
                                }}
                                contract={{
                                  n: contractN,
                                  label: "Contractual · normal parcel",
                                  hint: `C… tracking IDs, else ${SPEED_MAX_GRAMS} g and over`,
                                  onClick: () => {
                                    openIpBulkForOrders("contractual", scope);
                                    close();
                                  },
                                }}
                              />
                            </section>

                            <section className="mo-sheet-sec">
                              <h4>Notify customers</h4>
                              <div className="mo-sheet-list">
                                {(() => {
                                  const withEmail = scope.filter((o) =>
                                    String(o["Email"] || "").trim(),
                                  );
                                  return (
                                    <button
                                      type="button"
                                      disabled={!withEmail.length}
                                      onClick={() => {
                                        setEmailBulkScope(scope);
                                        setEmailBulkOpen(true);
                                        close();
                                      }}
                                    >
                                      <MailCheck size={17} />
                                      <span>
                                        Email status update
                                        <em>
                                          {withEmail.length < scope.length
                                            ? `${scope.length - withEmail.length} without an email will be skipped`
                                            : "Only orders with an email address"}
                                        </em>
                                      </span>
                                      <b>{withEmail.length}</b>
                                    </button>
                                  );
                                })()}
                              </div>
                            </section>

                            <section className="mo-sheet-sec">
                              <h4>Queue</h4>
                              <div className="mo-sheet-list">
                                <button
                                  type="button"
                                  onClick={() => {
                                    persistDispatch(
                                      dispatchIds.filter(
                                        (id) => !dispatchSel.includes(id),
                                      ),
                                    );
                                    setDispatchSel([]);
                                    close();
                                  }}
                                >
                                  <Trash2 size={17} />
                                  <span>
                                    Remove from queue
                                    <em>The orders stay as they are in Orders</em>
                                  </span>
                                  <b>{selN}</b>
                                </button>
                              </div>
                            </section>
                          </div>
                        </AdminSheet>
                    );
                  })()}
              </AnimatePresence>,
              moPortalTarget(),
            )}

          {/* Share the queue as a link. */}
          <AnimatePresence>
            {dispShareOpen && (
              <AdminSheet className="mo-share-modal" title="Share dispatch queue" icon={<Share2 />} size="s" onClose={() => setDispShareOpen(false)}>
                  
                  <div className="mo-share-body">
                    <p className="mo-share-hint">
                      Generate a link to the {dispatchIds.length} orders
                      in this queue, or paste a link to load someone
                      else’s queue here.
                    </p>
                    <button
                      type="button"
                      className="mo-dispatch-act color mo-share-gen"
                      onClick={copyDispatchLink}
                      disabled={!dispatchIds.length}
                    >
                      {dispLinkCopied ? (
                        <>
                          <Check size={15} /> Link copied!
                        </>
                      ) : (
                        <>
                          <Share2 size={15} /> Generate &amp; copy link
                        </>
                      )}
                    </button>
                    <div className="mo-share-or">
                      <span>or paste a link</span>
                    </div>
                    <input
                      type="text"
                      className="od-note-input"
                      placeholder="Paste a dispatch link here…"
                      value={dispPaste}
                      onChange={(e) => setDispPaste(e.target.value)}
                    />
                    <button
                      type="button"
                      className="mo-dispatch-act mo-share-load"
                      onClick={applyDispatchPaste}
                      disabled={!dispPaste.trim()}
                    >
                      Load orders from link
                    </button>
                  </div>
                </AdminSheet>
            )}
          </AnimatePresence>
        </div>
      );
    })()}

    {/* Scan physical-copy tracking IDs from a label photo → OCR →
        editable preview → push to the tracking_ids sheet. */}
    {bookSub === "scan" && (
    <div className="mo-scan">
      <div
        className="mo-cp-head mo-acc-head"
        onClick={() => setScanOpen((v) => !v)}
      >
        <span className="mo-cp-title">
          <UploadCloud size={16} /> Scan tracking IDs from a label photo
          <ChevronDown
            size={16}
            className={`mo-acc-chev${scanOpen ? " open" : ""}`}
          />
        </span>
        <span className="mo-cp-sub">
          Upload a photo of an EMS / India Post barcode sheet. We read the
          article numbers, you review &amp; edit, then push them to the
          tracking_ids pool (status “Not Used”).
        </span>
      </div>
      {scanOpen && (
        <div className="mo-scan-body">
          <div className="mo-scan-actions">
            <button
              type="button"
              className="mo-scan-scanbtn"
              onClick={() => setScannerOpen(true)}
            >
              <Camera size={15} /> Scan with camera
            </button>
            <button
              type="button"
              className="mo-scan-upload"
              onClick={openScanUpload}
              disabled={scanBusy}
            >
              {scanBusy ? (
                <>
                  <Loader2 size={15} className="mo-spin" /> Reading…{" "}
                  {scanProgress}%
                </>
              ) : (
                <>
                  <UploadCloud size={15} /> Upload label photo(s)
                </>
              )}
            </button>
            {scanIds.length > 0 && (
              <span className="mo-scan-count">
                {scanIds.length} ID{scanIds.length > 1 ? "s" : ""} detected
              </span>
            )}
          </div>

          {scanBusy && (
            <div className="mo-scan-progress">
              <span style={{ width: `${scanProgress}%` }} />
            </div>
          )}

          {scanIds.length > 0 && (
            <>
              <div className="mo-scan-list">
                {scanIds.map((id, i) => (
                  <div className="mo-scan-row" key={i}>
                    <span className="mo-scan-idx">{i + 1}</span>
                    <input
                      className="admin-input mo-scan-input"
                      value={id}
                      placeholder="EM212310098IN"
                      onChange={(e) => editScanId(i, e.target.value)}
                    />
                    <button
                      type="button"
                      className="mo-scan-del"
                      onClick={() => removeScanId(i)}
                      aria-label="Remove"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mo-scan-foot">
                <button
                  type="button"
                  className="mo-scan-add"
                  onClick={addScanId}
                >
                  <Plus size={14} /> Add row
                </button>
                <button
                  type="button"
                  className="mo-scan-submit"
                  onClick={pushScanIds}
                  disabled={scanPushing}
                >
                  {scanPushing ? (
                    <>
                      <Loader2 size={15} className="mo-spin" /> Pushing…
                    </>
                  ) : (
                    <>
                      <Check size={15} /> Submit {scanIds.length} to sheet
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
    )}

    <BarcodeScanner
      open={scannerOpen}
      onClose={() => setScannerOpen(false)}
      onDetect={onScanDetect}
      onEdit={editScanId}
      onRemove={removeScanId}
      ids={scanIds}
      existing={scanIds}
    />

    {bookSub === "product" && <ProductLink showToast={showToast} />}
    {bookSub === "utm" && <UtmLinks showToast={showToast} />}
    {bookSub === "paste" && (
      <>
    <div className="mo-book-head">
      <label className="mo-book-label" htmlFor="mo-book-ids">
        Paste order IDs to book
      </label>
      <span className="mo-book-hint">
        One per line or comma-separated. Only matching orders show below —
        book each and paste its tracking ID inline.
      </span>
      <textarea
        id="mo-book-ids"
        className="mo-book-textarea"
        placeholder={"ORD1789…\nORD1790…\nORD1791…"}
        value={bookIdsRaw}
        onChange={(e) => setBookIdsRaw(e.target.value)}
        rows={4}
      />
      <div className="mo-book-meta">
        <span>
          {bookMatchedOrders.length} matched
          {bookIdsRaw.trim() &&
            ` · ${
              String(bookIdsRaw)
                .split(/[\s,;\n\r]+/)
                .filter(Boolean).length
            } pasted`}
          {Object.keys(bookWeights).length > 0 &&
            ` · ${Object.keys(bookWeights).length} weights assigned`}
        </span>
        <div className="mo-book-meta-btns">
          <button
            type="button"
            className="mo-book-weights"
            onClick={importBookWeights}
            title="Upload a sheet with BULK REFERENCE (order id) + PHYSICAL WEIGHT to assign weights"
          >
            <Download
              size={13}
              style={{ transform: "rotate(180deg)" }}
            />{" "}
            Upload weights (.xlsx)
          </button>
          <button
            type="button"
            className="mo-book-weights"
            onClick={importBookedTracking}
            disabled={bookedImporting}
            title="Upload the booked India Post .xlsx — pushes each order's tracking ID and marks it In Transit"
          >
            {bookedImporting ? (
              <Loader2 size={13} className="mo-spin" />
            ) : (
              <Truck size={13} />
            )}{" "}
            Upload booked (.xlsx)
          </button>
          {Object.keys(bookWeights).length > 0 && (
            <button
              type="button"
              className="mo-book-clear"
              onClick={() => setBookWeights({})}
            >
              <X size={13} /> Clear weights
            </button>
          )}
          {bookIdsRaw.trim() && (
            <button
              type="button"
              className="mo-book-clear"
              onClick={() => setBookIdsRaw("")}
            >
              <X size={13} /> Clear IDs
            </button>
          )}
        </div>
      </div>
      {bookMatchedOrders.length > 0 && (
        <button
          type="button"
          className="mo-book-push"
          disabled={bookPushBusy}
          onClick={pushBookTracking}
          title="Write every tracking ID entered below to its order's Shipping ID column in the sheet"
        >
          <Send size={15} />
          {bookPushBusy
            ? "Pushing…"
            : "Push all tracking IDs to sheet"}
        </button>
      )}
    </div>
    {bookMatchedOrders.length === 0 ? (
      <div className="mo-book-empty">
        {bookIdsRaw.trim()
          ? "No orders matched those IDs."
          : "Paste order IDs above to start booking."}
      </div>
    ) : (
      <IndiaPostSheet
        orders={bookMatchedOrders}
        copyToClipboard={copyToClipboard}
        copiedId={copiedId}
        bypassFilter
        orderNotes={orderNotes}
        bookedOrders={bookedOrders}
        onBook={markOrderBooked}
        onUnbook={unmarkOrderBooked}
        showBooking
        pickChecked={pickChecked}
        bookKey={bookKey}
        weightByOrderId={bookWeights}
      />
    )}
      </>
    )}
  </div>
  );
}
