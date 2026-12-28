"use client";
/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/immutability -- the page owns these refs and state */
// Edit order.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { showToast } from "@/context/ToastContext";
import { isThunderPincode, thunderCity, thunderDeliveryType, thunderEta, thunderFee } from "@/lib/thunderDelivery";
import { Pencil } from "lucide-react";
import { BillCompare, ChangeReview, billChanges } from "@/components/manage-orders/EditPreview";
import { FREE_DELIVERY_BASE_AT, FREE_DELIVERY_OFFER_AT } from "@/utils/cartOffers";

export default function EditOrderSheet({ p }) {
  const {
    PAY_MODES, TRACK_STATUS_OPTIONS, cleanDeliveryType, computeEditBreakdown, editSnapRef,
    editTouched, formData, handleEditOrder, handleInputChange, moStatusColor, orderEconomics,
    parseBooksList, selectedOrder, setFormData, setShowEditModal, showEditModal, thunderLabel,
  } = p;
  return (
    <AdminSheet className="mo-edit-modal" title="Edit order" sub={`${formData.customerName || "—"} · #${String(formData.orderId).slice(-6)}`} size="l" fill dirty={editTouched} onClose={() => {
      setShowEditModal(false);
    }}>
      
      {/* Jump to a section instead of scrolling the whole form. */}
      <nav className="mo-ef-jump" aria-label="Sections">
        {[
          ["status", "Status"],
          ["customer", "Customer"],
          ["items", "Books"],
          ["pay", "Payment"],
          ["bill", "Bill"],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() =>
              document.getElementById(`mo-ef-s-${k}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            {label}
          </button>
        ))}
      </nav>

      {(() => {
        const eb = computeEditBreakdown(formData, selectedOrder || {});
        const setField = (key, val) =>
          setFormData((p) => ({ ...p, [key]: val }));
        const statusOpts = TRACK_STATUS_OPTIONS.includes(formData.orderStatus)
          ? TRACK_STATUS_OPTIONS
          : [formData.orderStatus, ...TRACK_STATUS_OPTIONS].filter(Boolean);
        return (
          <div className="mo-edit-body">
            {/* 1 · Status & date */}
            <section className="mo-ef-sec" id="mo-ef-s-status">
              <h4>Status &amp; date</h4>
              {/* Most-used statuses one tap away; the list has the rest. */}
              <div className="mo-ef-quick" role="group" aria-label="Quick status">
                {["Processing", "Shipped", "In Transit", "Delivered", "Cancelled"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={formData.orderStatus === st ? "on" : ""}
                    style={{ "--st": moStatusColor(st) }}
                    onClick={() => setField("orderStatus", st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="mo-ef-grid">
                <label className="mo-ef-field">
                  <span>Order status</span>
                  <select
                    name="orderStatus"
                    value={formData.orderStatus}
                    onChange={handleInputChange}
                  >
                    {statusOpts.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
                {showEditModal && (
                  <label className="mo-ef-field">
                    <span>Order date &amp; time</span>
                    <input
                      type="datetime-local"
                      name="orderDateLocal"
                      value={formData.orderDateLocal || ""}
                      onChange={handleInputChange}
                    />
                  </label>
                )}
              </div>
              <label className="mo-ef-field">
                <span>Tracking ID</span>
                <input
                  type="text"
                  name="shippingId"
                  placeholder="e.g. CM160465548IN"
                  value={formData.shippingId}
                  onChange={handleInputChange}
                />
              </label>
            </section>

            {/* 2 · Customer */}
            <section className="mo-ef-sec" id="mo-ef-s-customer">
              <h4>Customer</h4>
              <div className="mo-ef-grid">
                <label className="mo-ef-field">
                  <span>Name *</span>
                  <input
                    type="text"
                    name="customerName"
                    placeholder="Customer name"
                    value={formData.customerName}
                    onChange={handleInputChange}
                  />
                </label>
                <label className="mo-ef-field">
                  <span>Phone *</span>
                  <input
                    type="tel"
                    name="phoneNumber"
                    placeholder="10-digit number"
                    maxLength="10"
                    value={formData.phoneNumber}
                    onChange={handleInputChange}
                  />
                </label>
              </div>
              <label className="mo-ef-field">
                <span>Address</span>
                <textarea
                  name="address"
                  rows={2}
                  placeholder="House no, street, landmark"
                  value={formData.address}
                  onChange={handleInputChange}
                />
              </label>
              <div className="mo-ef-grid three">
                <label className="mo-ef-field">
                  <span>City</span>
                  <input type="text" name="city" value={formData.city} onChange={handleInputChange} />
                </label>
                <label className="mo-ef-field">
                  <span>State</span>
                  <input type="text" name="state" value={formData.state} onChange={handleInputChange} />
                </label>
                <label className="mo-ef-field">
                  <span>Pincode</span>
                  <input
                    type="text"
                    name="pincode"
                    inputMode="numeric"
                    maxLength="6"
                    value={formData.pincode}
                    onChange={handleInputChange}
                  />
                </label>
              </div>
            </section>

            {/* 3 · Items */}
            <section className="mo-ef-sec" id="mo-ef-s-items">
              <h4>Items</h4>
              <label className="mo-ef-field">
                <span>Books list · one per line</span>
                <textarea
                  name="booksList"
                  rows={4}
                  placeholder="1. Book Name | Qty: X | ₹Price each | Total: ₹XXX"
                  value={formData.booksList}
                  onChange={handleInputChange}
                />
              </label>
            </section>

            {/* 4 · Payment & delivery */}
            <section className="mo-ef-sec" id="mo-ef-s-pay">
              <h4>Payment &amp; delivery</h4>
              <div className="mo-ef-field">
                <span>Payment</span>
                <div className="mo-seg wrap">
                  {PAY_MODES.map((m) => (
                    <button
                      key={m.k}
                      type="button"
                      className={`${eb.mode === m.k ? "on" : ""}${m.k === "cod" && eb.codBlocked ? " is-blocked" : ""}`}
                      title={
                        m.k === "cod" && eb.codBlocked
                          ? "Full COD isn't offered on ₹1,000+ orders (same as checkout)"
                          : m.k === "cod" && eb.isFaster
                            ? "Full COD ships Standard — Speed / Thunder need an online payment"
                            : undefined
                      }
                      onClick={() => {
                        // Checkout rules: no full COD at ₹1,000+, and full
                        // COD always ships Standard.
                        if (m.k === "cod" && eb.codBlocked) {
                          showToast("Full COD isn't allowed on orders of ₹1,000 or more — use COD + ₹99 or prepaid.", "error");
                          return;
                        }
                        const toStd = m.k === "cod" && eb.isFaster;
                        setFormData((p) => ({
                          ...p,
                          payMode: m.k,
                          paymentType: m.sheet,
                          ...(toStd ? { deliveryType: "Standard Delivery" } : {}),
                        }));
                        if (toStd)
                          showToast(
                            `Delivery set to Standard — ${eb.isThunder ? "Thunder" : "Speed"} needs an online payment (like checkout).`,
                            "info",
                          );
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <em className="mo-ef-hint">
                  {eb.mode === "cod"
                    ? `Collect ₹${eb.codCollectible.toLocaleString()} at the door · COD fee ₹${eb.codFee}`
                    : eb.mode === "advance"
                      ? `₹${eb.advanceAmount.toLocaleString()} paid online · collect ₹${Math.round(eb.codCollectible).toLocaleString()} at the door`
                      : "Prepaid — nothing to collect at the door"}
                </em>
              </div>
              <div className="mo-ef-grid">
                <div className="mo-ef-field">
                  <span>Delivery</span>
                  <div className="mo-seg">
                    {(() => {
                      const pin = formData.pincode || selectedOrder?.["Pincode"] || "";
                      const metro = isThunderPincode(pin);
                      const cur = eb.isThunder ? "thunder" : eb.isFaster ? "speed" : "standard";
                      return [
                        { k: "standard", v: "Standard Delivery", label: "Standard" },
                        { k: "speed", v: "Faster Delivery", label: "Speed" },
                        {
                          k: "thunder",
                          // Keep the saved Thunder text (its date) when re-picked.
                          v: eb.isThunder ? formData.deliveryType : thunderDeliveryType(thunderEta()),
                          label: "⛈️ Thunder",
                          off: !metro && !eb.isThunder,
                          tip: metro
                            ? `${thunderCity(pin)} · ${thunderEta().name} · Standard + ₹${thunderFee(orderEconomics(eb.lines).weight || 250)} fee`
                            : "Thunder runs only in Delhi, Mumbai, Kolkata, Chennai, Bengaluru & Hyderabad pincodes",
                        },
                      ].map((c) => (
                        <button
                          key={c.k}
                          type="button"
                          className={cur === c.k ? "on" : ""}
                          disabled={c.off}
                          title={c.tip}
                          onClick={() => {
                            // Speed / Thunder are online-only at checkout:
                            // full COD moves to COD + ₹99 (or prepaid at ₹1,000+).
                            if (c.k !== "standard" && eb.mode === "cod") {
                              const adv = PAY_MODES.find((m) => m.k === "advance");
                              setFormData((p) => ({ ...p, deliveryType: c.v, payMode: adv.k, paymentType: adv.sheet }));
                              showToast(
                                `Payment switched to COD + ₹99 — ${c.k === "thunder" ? "Thunder" : "Speed"} needs an online payment (like checkout).`,
                                "info",
                              );
                              return;
                            }
                            setField("deliveryType", c.v);
                          }}
                        >
                          {c.label}
                        </button>
                      ));
                    })()}
                  </div>
                  {eb.isThunder && (
                    <em className="mo-ef-hint">
                      {thunderLabel(formData.deliveryType)} · Speed Post 24/48 — book it today
                    </em>
                  )}
                </div>
                <div className="mo-ef-field">
                  <span>Gift wrap</span>
                  <div className="mo-ef-inline">
                    <div className="mo-seg">
                      {["No", "Yes"].map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={(formData.giftWrap || "No") === v ? "on" : ""}
                          onClick={() => setField("giftWrap", v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    {/^yes/i.test(formData.giftWrap || "") && (
                      <input
                        type="number"
                        name="giftWrapCharge"
                        aria-label="Gift wrap charge"
                        value={formData.giftWrapCharge}
                        onChange={handleInputChange}
                      />
                    )}
                  </div>
                </div>
              </div>
              <label className="mo-ef-field">
                <span>Offer applied</span>
                <input
                  type="text"
                  name="offerApplied"
                  placeholder="e.g. ₹100 OFF"
                  value={formData.offerApplied}
                  onChange={handleInputChange}
                />
              </label>
            </section>

            {/* 5 · Bill */}
            <section className="mo-ef-sec mo-ef-bill" id="mo-ef-s-bill">
              <h4>Bill</h4>
              {showEditModal ? (
                (() => {
                  // Checkout-style bill: plain rows, tap an amount to change it.
                  const setOver = (k, v) =>
                    setFormData((p) => ({ ...p, billOver: { ...(p.billOver || {}), [k]: v } }));
                  const BR = ({ k, label, sub, auto, value, onChange, edited, onUndo, minus = false }) => (
                    <div className={`mo-bd-row${edited ? " edited" : ""}`} key={k}>
                      <span className="mo-bd-l">
                        <span>{label}</span>
                        {edited ? (
                          <small className="ed">
                            Changed · was ₹{Math.round(auto || 0).toLocaleString()}
                            <button type="button" onClick={onUndo}>
                              Undo
                            </button>
                          </small>
                        ) : (
                          sub && <small>{sub}</small>
                        )}
                      </span>
                      <label className={`mo-bd-amt${minus ? " minus" : ""}`}>
                        <i aria-hidden="true">{minus ? "−₹" : "₹"}</i>
                        <input
                          type="number"
                          min="0"
                          inputMode="numeric"
                          aria-label={k === "delivery" ? "Delivery / handling charge" : label}
                          placeholder={String(Math.round(auto || 0))}
                          value={value ?? ""}
                          onChange={(e) => onChange(e.target.value)}
                        />
                        <Pencil size={12} aria-hidden="true" />
                      </label>
                    </div>
                  );
                  const ov = (k, label, sub, minus) =>
                    BR({
                      k,
                      label,
                      sub,
                      minus,
                      auto: k === "subtotal" ? eb.subtotalAuto : eb.autoOf[k],
                      value: formData.billOver?.[k],
                      onChange: (v) => setOver(k, v),
                      edited: eb.overridden(k),
                      onUndo: () => setOver(k, ""),
                    });
                  // Optional lines show when they have a value; the rest are one tap away.
                  const OPTIONAL = [
                    { k: "mrp", label: "Total MRP" },
                    { k: "bookmark", label: "Bookmarks" },
                    { k: "quickreads", label: "QuickReads" },
                    { k: "coupon", label: "Coupon", minus: true },
                    { k: "wallet", label: "Wallet used", minus: true },
                  ];
                  const shown = (k) =>
                    (eb.autoOf[k] || 0) > 0 || eb.overridden(k) || (formData.billShow || []).includes(k);
                  const hidden = OPTIONAL.filter((o) => !shown(o.k));
                  const optRow = (k) => {
                    const o = OPTIONAL.find((x) => x.k === k);
                    return shown(k) ? ov(k, o.label, "", o.minus) : null;
                  };
                  const saved = eb.itemDiscount + eb.offerDiscount + eb.couponDiscount;
                  return (
                    <div className="mo-bd">
                      {(() => {
                        const kept = computeEditBreakdown({ ...formData, billMode: "keep" }, selectedOrder || {});
                        if (!kept.keep) return null; // no saved total to keep
                        const redo = computeEditBreakdown({ ...formData, billMode: "recalc" }, selectedOrder || {});
                        const snap = editSnapRef.current || {};
                        const moved = [
                          ["booksList", "Books"],
                          ["payMode", "Payment"],
                          ["deliveryType", "Delivery"],
                        ].filter(([k]) => String(formData[k] ?? "") !== String(snap[k] ?? ""));
                        return (
                          <>
                            <BillCompare
                              before={computeEditBreakdown({ ...snap, billMode: "keep" }, selectedOrder || {})}
                              now={eb}
                            />
                            <label className={`mo-bm${eb.keep ? "" : " on"}`}>
                              <input
                                type="checkbox"
                                checked={!eb.keep}
                                onChange={(e) => setField("billMode", e.target.checked ? "recalc" : "keep")}
                              />
                              <span>
                                <b>Recalculate bill</b>
                                <small>
                                  {eb.keep
                                    ? "Off: the bill stays as ordered. Only amounts you type change."
                                    : "On: books, delivery and COD fee follow the store rules."}
                                </small>
                              </span>
                              <em>
                                {redo.total === (eb.keep ? kept.total : Math.round(eb.savedTotal)) ? (
                                  "Same total"
                                ) : eb.keep ? (
                                  <>Would be ₹{redo.total.toLocaleString()}</>
                                ) : (
                                  <>Was ₹{Math.round(eb.savedTotal).toLocaleString()}</>
                                )}
                              </em>
                            </label>
                            {!eb.keep && eb.offerBand && (
                              <label className="mo-bm-offer">
                                <input
                                  type="checkbox"
                                  checked={!!eb.offerClaimed}
                                  onChange={(e) => setField("offerClaimed", e.target.checked)}
                                />
                                <span>
                                  Customer claimed the free delivery offer
                                  <small>Free from ₹{FREE_DELIVERY_OFFER_AT} instead of ₹{FREE_DELIVERY_BASE_AT}</small>
                                </span>
                              </label>
                            )}
                            {eb.keep && moved.length > 0 && redo.total !== kept.total && (
                              <p className="mo-bm-note" role="status">
                                {moved.map((m) => m[1]).join(", ")} changed, but the bill is kept at ₹
                                {kept.total.toLocaleString()}. Tick Recalculate bill to make it ₹{redo.total.toLocaleString()}.
                              </p>
                            )}
                          </>
                        );
                      })()}
                      <div className="mo-bd-hint">
                        <Pencil size={12} aria-hidden="true" /> Tap any amount to change it ·{" "}
                        {eb.isThunder ? "Thunder" : eb.isFaster ? "Speed" : "Standard"} delivery
                      </div>
                      {optRow("mrp")}
                      {ov("subtotal", "Books", eb.keep ? "as ordered" : "from the books list")}
                      {eb.itemDiscount > 0 && (
                        <div className="mo-bd-row ro">
                          <span className="mo-bd-l">
                            <span>Item discount</span>
                            <small>MRP − books</small>
                          </span>
                          <b className="minus">−₹{eb.itemDiscount.toLocaleString()}</b>
                        </div>
                      )}
                      {BR({
                        k: "delivery",
                        label: eb.isHandling ? "Handling & Care" : "Delivery fee",
                        sub: eb.keep
                          ? eb.deliveryAuto === 0 ? "Free, as ordered" : "as ordered"
                          : eb.deliveryAuto === 0 ? "Free by store rules" : "by store rules",
                        auto: eb.deliveryAuto,
                        value: formData.deliveryOverride,
                        onChange: (v) => setField("deliveryOverride", v),
                        edited: eb.deliveryOverridden,
                        onUndo: () => setField("deliveryOverride", ""),
                      })}
                      {eb.giftFee > 0 && (
                        <div className="mo-bd-row ro">
                          <span className="mo-bd-l">
                            <span>Gift wrap</span>
                            <small>set in Payment &amp; delivery</small>
                          </span>
                          <b>₹{eb.giftFee.toLocaleString()}</b>
                        </div>
                      )}
                      {optRow("bookmark")}
                      {eb.packOn && (
                        <div className="mo-bd-row ro">
                          <span className="mo-bd-l">
                            <span>Safe packaging</span>
                            <small>chosen at checkout</small>
                          </span>
                          <b>{eb.packFee > 0 ? `₹${eb.packFee.toLocaleString()}` : "Free"}</b>
                        </div>
                      )}
                      {optRow("quickreads")}
                      {ov("offer", "Discount", "taken off this order", true)}
                      {optRow("coupon")}
                      {optRow("wallet")}
                      {(eb.mode === "cod" || eb.codFeeAuto > 0) &&
                        BR({
                          k: "codfee",
                          label: "COD fee",
                          sub: eb.keep ? "as ordered" : "₹29 or 5.9%",
                          auto: eb.codFeeAuto,
                          value: formData.codFeeOverride,
                          onChange: (v) => setField("codFeeOverride", v),
                          edited: eb.codFeeOverridden,
                          onUndo: () => setField("codFeeOverride", ""),
                        })}
                      {eb.adjust !== 0 && (
                        <div className="mo-bd-row ro">
                          <span className="mo-bd-l">
                            <span>{eb.adjust > 0 ? "Other charges" : "Adjustment"}</span>
                            <small>in the saved total</small>
                          </span>
                          <b className={eb.adjust < 0 ? "minus" : ""}>
                            {eb.adjust < 0 ? "−" : ""}₹{Math.abs(eb.adjust).toLocaleString()}
                          </b>
                        </div>
                      )}
                      {hidden.length > 0 && (
                        <div className="mo-bd-add" role="group" aria-label="Add a line">
                          {hidden.map((o) => (
                            <button
                              key={o.k}
                              type="button"
                              onClick={() =>
                                setFormData((p) => ({ ...p, billShow: [...(p.billShow || []), o.k] }))
                              }
                            >
                              + {o.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mo-bd-total">
                        {BR({
                          k: "total",
                          label: "Total amount",
                          sub: "",
                          auto: eb.totalAuto,
                          value: formData.billOver?.total,
                          onChange: (v) => setOver("total", v),
                          edited: eb.overridden("total"),
                          onUndo: () => setOver("total", ""),
                        })}
                      </div>
                      {eb.advancePaid &&
                        BR({
                          k: "advance",
                          label: "Paid online (advance)",
                          sub: "",
                          minus: true,
                          auto: eb.advanceAuto,
                          value: formData.billOver?.advance,
                          onChange: (v) => setOver("advance", v),
                          edited: eb.overridden("advance"),
                          onUndo: () => setOver("advance", ""),
                        })}
                      {eb.isCOD ? (
                        <div className="mo-bd-pay cod">
                          <span>Collect at door</span>
                          <b>₹{eb.codCollectible.toLocaleString()}</b>
                        </div>
                      ) : (
                        <div className="mo-bd-pay paid">
                          <span>Paid online · nothing to collect</span>
                          <b>₹{eb.total.toLocaleString()}</b>
                        </div>
                      )}
                      {saved > 0 && (
                        <div className="mo-bd-saved">Customer saves ₹{saved.toLocaleString()} on this order</div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="mo-ef-grid">
                  <div className="mo-ef-field">
                    <span>Total Amount (₹)</span>
                    <input
                      type="number"
                      name="totalAmount"
                     
                      value={formData.totalAmount}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="mo-ef-field">
                    <span>Delivery Charge (₹)</span>
                    <input
                      type="number"
                      name="deliveryCharge"
                     
                      value={formData.deliveryCharge}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* 6 · Reference */}
            <section className="mo-ef-sec">
              <h4>Reference</h4>
              <div className="mo-ef-grid">
                <label className="mo-ef-field">
                  <span>Order ID</span>
                  <input
                    type="text"
                    name="orderId"
                    placeholder="Auto-generated"
                    value={formData.orderId}
                    onChange={handleInputChange}
                    readOnly={showEditModal}
                    disabled={showEditModal}
                  />
                </label>
                <label className="mo-ef-field">
                  <span>TinyURL</span>
                  <input
                    type="text"
                    name="tinyUrl"
                    placeholder="Order link"
                    value={formData.tinyUrl}
                    onChange={handleInputChange}
                  />
                </label>
              </div>
            </section>
          </div>
        );
      })()}

      <div className="mo-edit-foot">
        {showEditModal &&
          (() => {
            const fb = computeEditBreakdown(formData, selectedOrder || {});
            const was = parseFloat(String(selectedOrder?.["Total Amount"] ?? "").replace(/[^\d.]/g, "")) || 0;
            return (
              <div className="mo-edit-foot-total" aria-live="polite">
                <small>{fb.isCOD ? "Collect at door" : "Total"}</small>
                <b>₹{(fb.isCOD ? fb.codCollectible : fb.total).toLocaleString()}</b>
                {(() => {
                  // Compare like with like: the old collect amount, or the old total.
                  const pn = (k) => parseFloat(String(selectedOrder?.[k] ?? "").replace(/[^\d.]/g, "")) || 0;
                  const oldShown = fb.isCOD
                    ? pn("COD Collectible") || Math.max(0, was - pn("Advance Amount"))
                    : was;
                  const nowShown = fb.isCOD ? fb.codCollectible : fb.total;
                  return oldShown > 0 && Math.round(oldShown) !== Math.round(nowShown) ? (
                    <s>₹{Math.round(oldShown).toLocaleString()}</s>
                  ) : null;
                })()}
              </div>
            );
          })()}
        <button
          type="button"
          className="mo-edit-cancel"
          onClick={() => {
            setShowEditModal(false);
          }}
        >
          Cancel
        </button>
        {(() => {
          // What changed since the form opened (edit only).
          const snap = editSnapRef.current || {};
          const LABELS = {
            orderStatus: "Status",
            orderDateLocal: "Date",
            shippingId: "Tracking",
            customerName: "Name",
            phoneNumber: "Phone",
            address: "Address",
            city: "City",
            state: "State",
            pincode: "Pincode",
            booksList: "Books",
            payMode: "Payment",
            deliveryType: "Delivery",
            giftWrap: "Gift wrap added",
            offerApplied: "Offer note",
            tinyUrl: "Link",
          };
          const changes = [];
          if (showEditModal) {
            // What it was → what will be saved, for the review list.
            const show = (k, fd) => {
              const v = String(fd[k] ?? "").trim();
              if (k === "payMode") return PAY_MODES.find((m) => m.k === v)?.label || v;
              if (k === "deliveryType") return cleanDeliveryType(v) || v;
              if (k === "orderDateLocal") return v.replace("T", " ");
              if (k === "booksList")
                return parseBooksList(v)
                  .map((x) => `${x.name}${Number(x.quantity) > 1 ? ` ×${x.quantity}` : ""} · ₹${Math.round(x.total || 0)}`)
                  .join("\n") || v;
              return v;
            };
            Object.keys(LABELS).forEach((k) => {
              if (String(formData[k] ?? "") !== String(snap[k] ?? ""))
                changes.push({ label: LABELS[k], from: show(k, snap), to: show(k, formData) });
            });
            changes.push(
              ...billChanges(
                computeEditBreakdown({ ...snap, billMode: "keep" }, selectedOrder || {}),
                computeEditBreakdown(formData, selectedOrder || {}),
              ),
            );
          }
          const none = showEditModal && changes.length === 0;
          return (
            <>
              {showEditModal && (
                <ChangeReview key={formData.orderId} changes={changes} />
              )}
              <button
                type="button"
                className="mo-edit-save"
                disabled={none}
                onClick={handleEditOrder}
              >
                {none ? "Nothing to save" : "Save changes"}
              </button>
            </>
          );
        })()}
      </div>
    </AdminSheet>
  );
}
