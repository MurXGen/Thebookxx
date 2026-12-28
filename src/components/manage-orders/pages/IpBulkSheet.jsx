"use client";
// India Post bulk booking sheet.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import {
  AlertCircle, Camera, Check, CheckCircle, ChevronDown, Download, MapPin, Package, Send,
  ShoppingBag, Trash2, Truck, UploadCloud,
} from "lucide-react";
import { IP_LIMITS, validateRow } from "@/utils/indiaPostBulk";
import { Fragment } from "react";

export default function IpBulkSheet({ p }) {
  const {
    downloadIpBulk, fillIpBarcodes, ipBulk, ipDownloading, ipFilling, ipNewFormat, ipPushResult,
    ipPushing, ipSender, ipSenderOpen, openIpImport, pushIpBulk, removeIpRow, saveIpSender,
    setIpBulk, setIpScanRow, setIpSender, setIpSenderOpen, toggleIpNewFormat, updateIpRow,
  } = p;
  return (
    <AdminSheet className="ip-bulk-modal" title={`India Post ${ipBulk.product === "speed" ? "Speed Post" : ipBulk.product === "imported" ? "imported" : "Contractual"} file`} sub={`${ipBulk.rows.length} parcel${ipBulk.rows.length === 1 ? "" : "s"}. Edit any field, then download the .xlsx for the portal.`} icon={ipBulk.product === "speed" ? <Truck /> : <Package />} size="xl" fill guard busy={ipPushing} action={<button type="button" className="ip-import-btn" onClick={openIpImport} title="Import a filled .xlsx to prefill this table" aria-label="Import .xlsx"><UploadCloud size={15} /><span className="ip-import-lbl">Import .xlsx</span></button>} onClose={() => setIpBulk(null)}>
      

      {/* Sender (posting) details — applied to every row */}
      <div className="ip-bulk-sender">
        <button
          type="button"
          className="ip-bulk-sender-toggle"
          onClick={() => setIpSenderOpen((v) => !v)}
        >
          <MapPin size={14} />
          <span>
            From: <b>{ipSender?.name || "—"}</b>,{" "}
            {ipSender?.city || "—"} · Drop-off pin{" "}
            {ipSender?.dropPincode || "—"}
            {!ipSender?.mobile && (
              <em className="ip-bulk-warn"> · add sender mobile</em>
            )}
          </span>
          <ChevronDown
            size={14}
            className={ipSenderOpen ? "rot180" : ""}
          />
        </button>
        {ipSenderOpen && ipSender && (
          <div className="ip-bulk-sender-grid">
            {[
              ["name", "Sender name"],
              ["mobile", "Sender mobile"],
              ["add1", "Address line 1"],
              ["add2", "Address line 2"],
              ["city", "City"],
              ["state", "State"],
              ["pincode", "Sender pincode"],
              ["dropPincode", "Drop-off pincode"],
            ].map(([k, label]) => (
              <label key={k} className="ip-bulk-fld">
                <span>
                  {label}
                  {k === "mobile" && " *"}
                </span>
                <input
                  className={`ip-bulk-input${
                    k === "mobile" &&
                    String(ipSender[k] || "").replace(/\D/g, "").length !==
                      10
                      ? " invalid"
                      : ""
                  }`}
                  inputMode={
                    k === "mobile" || k.includes("pincode")
                      ? "numeric"
                      : undefined
                  }
                  value={ipSender[k] ?? ""}
                  onChange={(e) =>
                    setIpSender((s) => ({ ...s, [k]: e.target.value }))
                  }
                />
              </label>
            ))}
            <button
              type="button"
              className="ip-bulk-sender-save"
              onClick={saveIpSender}
            >
              <Check size={14} /> Save sender
            </button>
          </div>
        )}
      </div>

      {(() => {
        // Editable spreadsheet-style columns (order = table columns).
        const cols = [
          { k: "barcode", label: "Barcode / Article No", w: 160, max: IP_LIMITS.barcode },
          { k: "receiverName", label: "Receiver name", w: 160, max: IP_LIMITS.receiverName },
          { k: "mobile", label: "Mobile", w: 120, max: 10, num: true },
          { k: "add1", label: "Address 1", w: 210, max: IP_LIMITS.add1, count: true },
          { k: "add2", label: "Address 2", w: 210, max: IP_LIMITS.add2, count: true },
          { k: "city", label: "City", w: 120, max: IP_LIMITS.city },
          { k: "state", label: "State", w: 120, max: IP_LIMITS.state },
          { k: "pincode", label: "Pincode", w: 92, max: 6, num: true },
          { k: "weight", label: "Wt (g)", w: 78, num: true },
          { k: "length", label: "L", w: 52, num: true },
          { k: "breadth", label: "B", w: 52, num: true },
          { k: "height", label: "H", w: 52, num: true },
        ];
        return (
          <div className="ip-bulk-body">
            <div className="ip-tbl-scroll">
              <table className="ip-tbl">
                <thead>
                  <tr>
                    <th className="ip-tbl-sticky ip-tbl-srh">#</th>
                    {cols.map((c) => (
                      <Fragment key={c.k}>
                        {c.k === "weight" && (
                          <th style={{ minWidth: 200 }}>Books</th>
                        )}
                        <th style={{ minWidth: c.w }}>{c.label}</th>
                      </Fragment>
                    ))}
                    <th style={{ minWidth: 96 }}>COD type</th>
                    <th style={{ minWidth: 84 }}>COD ₹</th>
                    <th className="ip-tbl-delh">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {ipBulk.rows.map((r, idx) => {
                    const errs = validateRow(r, ipSender);
                    return (
                      <tr key={r.orderId || idx}>
                        <td className="ip-tbl-sticky ip-tbl-sr">
                          <span className="ip-tbl-srnum">{idx + 1}</span>
                          <span
                            className={`ip-tbl-tag ${r.isCOD ? "cod" : "prepaid"}`}
                            title={`${r.books} book${r.books === 1 ? "" : "s"}`}
                          >
                            {r.isCOD ? "COD" : "PP"}
                          </span>
                        </td>
                        {cols.map((c) => (
                          <Fragment key={c.k}>
                            {c.k === "weight" && (
                              <td className="ip-books-cell">
                                <div
                                  className="ip-books-ref"
                                  title={(r.covers || [])
                                    .map(
                                      (b) =>
                                        `${b.name}${b.qty > 1 ? ` ×${b.qty}` : ""}`,
                                    )
                                    .join(", ")}
                                >
                                  <div className="ip-books-top">
                                    {(r.covers || []).length > 0 && (
                                      <div className="ip-books-thumbs">
                                        {(r.covers || [])
                                          .slice(0, 3)
                                          .map((b, bi) =>
                                            b.image ? (
                                              <img
                                                key={bi}
                                                src={b.image}
                                                alt=""
                                                className="ip-book-thumb"
                                                loading="lazy"
                                                onError={(e) => {
                                                  e.currentTarget.style.display =
                                                    "none";
                                                }}
                                              />
                                            ) : (
                                              <span
                                                key={bi}
                                                className="ip-book-thumb ip-book-thumb-ph"
                                              >
                                                <ShoppingBag size={12} />
                                              </span>
                                            ),
                                          )}
                                      </div>
                                    )}
                                    <span className="ip-books-count">
                                      {r.books} book
                                      {r.books === 1 ? "" : "s"}
                                    </span>
                                  </div>
                                  {(r.covers || []).length > 0 && (
                                    <div className="ip-books-names">
                                      {(r.covers || [])
                                        .map(
                                          (b) =>
                                            `${b.name}${b.qty > 1 ? ` ×${b.qty}` : ""}`,
                                        )
                                        .join(", ")}
                                    </div>
                                  )}
                                </div>
                              </td>
                            )}
                            <td>
                              <div className="ip-cell">
                                <input
                                  className={`ip-cell-input${errs[c.k] ? " invalid" : ""}${c.num ? " num" : ""}`}
                                  type={c.num ? "number" : "text"}
                                  inputMode={c.num ? "numeric" : undefined}
                                  maxLength={c.max}
                                  title={errs[c.k] || undefined}
                                  value={r[c.k] ?? ""}
                                  onChange={(e) =>
                                    updateIpRow(idx, c.k, e.target.value)
                                  }
                                />
                                {c.k === "barcode" && (
                                  <button
                                    type="button"
                                    className="ip-cell-scan"
                                    title="Scan barcode"
                                    aria-label="Scan barcode"
                                    onClick={() => setIpScanRow(idx)}
                                  >
                                    <Camera size={15} />
                                  </button>
                                )}
                                {c.count && (
                                  <span
                                    className={`ip-cell-count${
                                      String(r[c.k] || "").length > c.max
                                        ? " over"
                                        : ""
                                    }`}
                                  >
                                    {String(r[c.k] || "").length}/{c.max}
                                  </span>
                                )}
                              </div>
                            </td>
                          </Fragment>
                        ))}
                        <td>
                          <select
                            className="ip-cell-input"
                            value={r.codCode}
                            onChange={(e) =>
                              updateIpRow(idx, "codCode", e.target.value)
                            }
                          >
                            <option value="COD">COD</option>
                            <option value="CODR">CODR</option>
                            <option value="">None</option>
                          </select>
                        </td>
                        <td>
                          <input
                            className={`ip-cell-input num${errs.codValue ? " invalid" : ""}`}
                            type="number"
                            inputMode="numeric"
                            title={errs.codValue || undefined}
                            value={r.codValue ?? ""}
                            onChange={(e) =>
                              updateIpRow(idx, "codValue", e.target.value)
                            }
                          />
                          {r.codCode &&
                            r.codByTotal != null &&
                            Number(r.codValue) !== r.codByTotal && (
                              <button
                                type="button"
                                className="ip-cod-check"
                                title="The order total (minus any advance) differs from the saved COD amount. Tap to use the total."
                                onClick={() => updateIpRow(idx, "codValue", String(r.codByTotal))}
                              >
                                Total says ₹{r.codByTotal} · use
                              </button>
                            )}
                        </td>
                        <td className="ip-tbl-delc">
                          <button
                            type="button"
                            className="ip-parcel-del"
                            title="Remove from this file"
                            onClick={() => removeIpRow(idx)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {ipPushResult && (
        <div
          className={`ip-bulk-result ${
            ipPushResult.ok ? "ok" : "err"
          }`}
        >
          <div className="ip-bulk-result-head">
            {ipPushResult.ok ? (
              <>
                <CheckCircle size={15} /> Booked on India Post
              </>
            ) : (
              <>
                <AlertCircle size={15} />{" "}
                {ipPushResult.stage === "config"
                  ? "API not configured"
                  : ipPushResult.stage === "auth"
                    ? "Login failed"
                    : "Portal rejected the batch"}
              </>
            )}
          </div>
          <pre className="ip-bulk-result-body">
            {ipPushResult.error ||
              JSON.stringify(
                ipPushResult.response ?? ipPushResult,
                null,
                2,
              )}
          </pre>
        </div>
      )}

      <div className="ip-bulk-foot">
        <span className="ip-bulk-foot-note">
          Weight &amp; COD are absolute (no decimals). Prepaid rows
          won&apos;t collect anything unless you set a COD type.
        </span>
        <div className="ip-bulk-foot-btns">
          <label
            className="ip-bulk-fmt"
            title="On: one ArticleDetails sheet in India Post's new column order. Off: the classic file with 4 tabs."
          >
            <input
              type="checkbox"
              checked={ipNewFormat}
              onChange={(e) => toggleIpNewFormat(e.target.checked)}
            />
            <span>New India Post format</span>
          </label>
          <button
            type="button"
            className="ip-bulk-cancel"
            onClick={() => setIpBulk(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="ip-bulk-fill"
            disabled={ipFilling || ipBulk.rows.length === 0}
            onClick={fillIpBarcodes}
            title={`Fill empty barcodes with unused ${ipBulk.product === "contractual" ? "Contractual (C…)" : "Speed (E…)"} tracking IDs`}
          >
            <UploadCloud size={15} />
            <span>
              {ipFilling
                ? "Filling…"
                : `Fill ${ipBulk.product === "contractual" ? "C…" : "E…"} IDs`}
            </span>
          </button>
          <button
            type="button"
            className="ip-bulk-download"
            disabled={ipDownloading || ipBulk.rows.length === 0}
            onClick={downloadIpBulk}
          >
            <Download size={15} />
            <span>
              {ipDownloading
                ? "Preparing…"
                : `Download .xlsx · ${ipBulk.rows.length}`}
            </span>
          </button>
          <button
            type="button"
            className="ip-bulk-push"
            disabled={ipPushing || ipBulk.rows.length === 0}
            onClick={pushIpBulk}
            title="Book directly on the India Post portal via API"
          >
            <Send size={15} />
            <span>{ipPushing ? "Pushing…" : "Push to portal"}</span>
          </button>
        </div>
      </div>
    </AdminSheet>
  );
}
