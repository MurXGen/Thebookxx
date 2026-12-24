"use client";

// Settings → Merge India Post files.
// One merge = one kind of file: Speed Post OR Contractual, and India Post
// template OR online upload file (the first file sets which). Files saved on
// different phones / laptops are combined into one file of that same kind:
// duplicates combined, gaps filled, newest file wins a disagreement.
// A file of another kind is turned away with the reason.
// Only builds a file: nothing in the sheet changes.

import { useMemo, useRef, useState } from "react";
import {
  UploadCloud, FileSpreadsheet, X, Download, Truck, Package, AlertTriangle, Layers, Loader2, Search, Ban, Info,
} from "lucide-react";
import { downloadIpWorkbook, downloadIpWorkbookV2, loadSender, validateRow, SPEED_MAX_GRAMS } from "@/utils/indiaPostBulk";
import { FORMATS, PRODUCTS, readForMerge, mergeSources } from "@/utils/ipMerge";
import "./MergeIpFiles.css";

const ICON = { speed: Truck, contractual: Package };
const fmtWhen = (ms) =>
  new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
let uid = 0;

export default function MergeIpFiles({ showToast }) {
  const [product, setProduct] = useState(""); // speed | contractual
  const [files, setFiles] = useState([]); // { id, name, at, size, ok, reason, note, format, rows, sender }
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState("");
  const [showConf, setShowConf] = useState(false);
  const [showBad, setShowBad] = useState(false);
  const inpRef = useRef(null);
  const toast = (m, k = "success") => showToast?.(m, k);

  const good = useMemo(() => files.filter((f) => f.ok && f.rows.length), [files]);
  const format = good[0]?.format || null; // the first accepted file sets it

  const addFiles = async (list) => {
    if (!product) {
      toast("First choose Speed Post or Contractual.", "error");
      return;
    }
    const arr = [...(list || [])];
    if (!arr.length) return;
    setBusy(true);
    let fmt = format;
    const added = [];
    for (const f of arr) {
      if (files.some((x) => x.name === f.name && x.size === f.size && x.at === f.lastModified)) continue;
      const base = { id: ++uid, name: f.name, at: f.lastModified || Date.now(), size: f.size };
      if (!/\.xlsx$/i.test(f.name)) {
        added.push({ ...base, ok: false, reason: "Not an .xlsx file.", rows: [] });
        continue;
      }
      try {
        const r = await readForMerge(f, { product, format: fmt });
        if (r.ok && !r.rows.length) r.ok = false;
        if (r.ok && !fmt) fmt = r.format;
        added.push({ ...base, ...r, rows: r.rows || [] });
      } catch (e) {
        added.push({ ...base, ok: false, reason: e?.message || "Couldn't read the file.", rows: [] });
      }
    }
    setFiles((prev) => [...prev, ...added]);
    setBusy(false);
    const ok = added.filter((x) => x.ok);
    const bad = added.length - ok.length;
    if (ok.length) toast(`Added ${ok.length} file${ok.length === 1 ? "" : "s"} · ${ok.reduce((a, x) => a + x.rows.length, 0)} rows`);
    if (bad) toast(`${bad} file${bad === 1 ? "" : "s"} not added: ${added.find((x) => !x.ok).reason}`, "error");
    if (added.length < arr.length) toast("Skipped file(s) already added", "info");
  };

  const merged = useMemo(() => (good.length ? mergeSources(good)[product] : null), [good, product]);
  const sender = useMemo(() => {
    const fromFiles = [...good].filter((f) => f.sender).sort((a, b) => b.at - a.at)[0]?.sender || null;
    return { ...(loadSender() || {}), ...(fromFiles || {}) };
  }, [good]);

  // Checks on the merged rows: India Post's own field rules, and the type.
  const checks = useMemo(() => {
    if (!merged) return { bad: [], heavy: [], wrongBc: [], noBc: 0 };
    const bad = [];
    const heavy = [];
    const wrongBc = [];
    let noBc = 0;
    const pre = PRODUCTS[product].prefix;
    merged.rows.forEach((r) => {
      const e = validateRow(r, sender);
      delete e.barcode;
      delete e.senderMobile;
      if (Object.keys(e).length) bad.push({ r, why: Object.entries(e).map(([k, v]) => `${k}: ${v}`).join(", ") });
      const bc = String(r.barcode || "").trim().toUpperCase();
      if (!bc) noBc += 1;
      else if (bc[0] !== pre) wrongBc.push(r);
      if (product === "speed" && Number(r.weight) >= SPEED_MAX_GRAMS) heavy.push(r);
    });
    return { bad, heavy, wrongBc, noBc };
  }, [merged, product, sender]);

  const shown = useMemo(() => {
    if (!merged) return [];
    const t = q.trim().toLowerCase();
    if (!t) return merged.rows;
    return merged.rows.filter((r) =>
      [r.orderId, r.barcode, r.receiverName, r.mobile, r.pincode, r.city].some((v) => String(v || "").toLowerCase().includes(t)),
    );
  }, [merged, q]);

  const remove = (id) => setFiles((p) => p.filter((f) => f.id !== id));
  const clearAll = () => {
    setFiles([]);
    setQ("");
    setShowConf(false);
  };

  const download = async () => {
    if (!merged?.rows.length) return;
    if (checks.wrongBc.length) {
      toast(`${checks.wrongBc.length} row(s) have a ${product === "speed" ? "C…" : "E…"} barcode. Fix those files first.`, "error");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const fname = `indiapost-${product}${format === "online" ? "-online" : ""}-merged-${stamp}.xlsx`;
    try {
      const rows = merged.rows.map(({ _from, ...r }) => r);
      if (format === "online") await downloadIpWorkbookV2(fname, rows, sender);
      else await downloadIpWorkbook(fname, rows, sender);
      toast(`${fname} downloaded · ${rows.length} parcels`);
    } catch (e) {
      toast(`Download failed: ${e?.message || "try again"}`, "error");
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    addFiles(e.dataTransfer?.files);
  };
  const rejected = files.filter((f) => !f.ok);

  return (
    <div className="mf-page">
      {/* Step 1: which kind of file */}
      <section className="mf-card">
        <div className="mf-h">
          <b>1 · What are you merging?</b>
          {files.length > 0 && <small className="mf-lock">Clear all to change</small>}
        </div>
        <div className="mf-kinds" role="radiogroup" aria-label="File type">
          {Object.entries(PRODUCTS).map(([k, v]) => {
            const Icon = ICON[k];
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={product === k}
                className={product === k ? "on" : ""}
                disabled={files.length > 0 && product !== k}
                onClick={() => setProduct(k)}
              >
                <Icon size={18} />
                <span>
                  <b>{v.label}</b>
                  <small>{v.prefix}… barcodes</small>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mf-hint">
          <Info size={13} /> Template files merge with template files, online upload files with online upload files.
          The first file you add sets which.
        </p>
      </section>

      {/* Step 2: files */}
      <div
        className={`mf-drop${drag ? " drag" : ""}${product ? "" : " off"}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (product) setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <span className="mf-drop-ic">{busy ? <Loader2 size={22} className="mo-spin" /> : <Layers size={22} />}</span>
        <div className="mf-drop-t">
          <b>2 · {files.length ? "Add more files" : "Add the files from each device"}</b>
          <small>
            {product
              ? `${PRODUCTS[product].label} .xlsx files${format ? ` · ${FORMATS[format].noun}s` : ""}. Nothing in the sheet changes.`
              : "Choose Speed Post or Contractual above first."}
          </small>
        </div>
        <button type="button" className="mf-btn primary" onClick={() => inpRef.current?.click()} disabled={busy || !product}>
          <UploadCloud size={16} /> {files.length ? "Add files" : "Choose files"}
        </button>
        <input
          ref={inpRef}
          type="file"
          multiple
          hidden
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {files.length > 0 && (
        <section className="mf-card">
          <div className="mf-h">
            <b>
              Files · {good.length}
              {format && <span className="mf-fmt-chip">{FORMATS[format].label}</span>}
            </b>
            <button type="button" className="mf-link" onClick={clearAll}>
              Clear all
            </button>
          </div>
          <ul className="mf-files">
            {files.map((f) => (
              <li key={f.id} className={f.ok ? (f.note ? "note" : "") : "bad"}>
                {f.ok ? <FileSpreadsheet size={18} className="mf-file-ic" /> : <Ban size={18} className="mf-file-ic" />}
                <div className="mf-file-t">
                  <b title={f.name}>{f.name}</b>
                  {f.ok ? (
                    <small>
                      {f.rows.length} rows · saved {fmtWhen(f.at)}
                    </small>
                  ) : (
                    <small className="why">Not added · {f.reason}</small>
                  )}
                  {f.ok && f.note && (
                    <small className="why warn">
                      <AlertTriangle size={12} /> {f.note}
                    </small>
                  )}
                </div>
                <button type="button" className="mf-x" onClick={() => remove(f.id)} aria-label={`Remove ${f.name}`}>
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
          {rejected.length > 0 && (
            <p className="mf-hint bad">
              {rejected.length} file{rejected.length === 1 ? "" : "s"} not added. Merge those separately, with the
              matching type.
            </p>
          )}
        </section>
      )}

      {merged && (
        <section className="mf-card">
          <div className="mf-h">
            <b>3 · Merged {PRODUCTS[product].label}</b>
          </div>
          <div className="mf-sum">
            <div>
              <b>{merged.rows.length}</b>
              <small>parcels</small>
            </div>
            <div>
              <b>{merged.files}</b>
              <small>file{merged.files === 1 ? "" : "s"}</small>
            </div>
            <div>
              <b>{merged.dupes}</b>
              <small>duplicates combined</small>
            </div>
            <button
              type="button"
              className={`mf-sum-conf${merged.conflicts.length ? " warn" : ""}`}
              onClick={() => setShowConf((v) => !v)}
              disabled={!merged.conflicts.length}
            >
              <b>{merged.conflicts.length}</b>
              <small>{merged.conflicts.length ? "differences · newest kept" : "differences"}</small>
            </button>
          </div>

          {showConf && merged.conflicts.length > 0 && (
            <ul className="mf-conf">
              {merged.conflicts.map((c, i) => (
                <li key={i}>
                  <b>{c.orderId || "—"}</b> {c.field}: <s>{c.was}</s> → <strong>{c.kept}</strong>
                  <small>from {c.file}</small>
                </li>
              ))}
            </ul>
          )}

          {(checks.wrongBc.length > 0 || checks.heavy.length > 0 || checks.bad.length > 0 || checks.noBc > 0) && (
            <div className="mf-checks">
              {checks.wrongBc.length > 0 && (
                <p className="bad">
                  <Ban size={13} /> {checks.wrongBc.length} row(s) have a {product === "speed" ? "Contractual (C…)" : "Speed (E…)"} barcode:{" "}
                  {checks.wrongBc.map((r) => r.orderId || r.barcode).join(", ")}
                </p>
              )}
              {checks.heavy.length > 0 && (
                <p className="warn">
                  <AlertTriangle size={13} /> {checks.heavy.length} parcel(s) are {SPEED_MAX_GRAMS} g or more, usually Contractual:{" "}
                  {checks.heavy.map((r) => r.orderId).join(", ")}
                </p>
              )}
              {checks.bad.length > 0 && (
                <p className="warn">
                  <AlertTriangle size={13} /> {checks.bad.length} row(s) miss details India Post needs.{" "}
                  <button type="button" className="mf-link" onClick={() => setShowBad((v) => !v)}>
                    {showBad ? "Hide" : "Show"}
                  </button>
                </p>
              )}
              {showBad && (
                <ul className="mf-conf">
                  {checks.bad.map(({ r, why }, i) => (
                    <li key={i}>
                      <b>{r.orderId || r.receiverName || "—"}</b> {why}
                    </li>
                  ))}
                </ul>
              )}
              {checks.noBc > 0 && (
                <p className="info">
                  <Info size={13} /> {checks.noBc} row(s) without a barcode yet (fine: fill them on the portal).
                </p>
              )}
            </div>
          )}

          <div className="mf-search">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order, name, pincode, barcode" />
          </div>
          <div className="mf-table-wrap">
            <table className="mf-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Order</th>
                  <th>Name</th>
                  <th>Pin</th>
                  <th>Weight</th>
                  <th>Barcode</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 300).map((r) => (
                  <tr key={r.serial} className={r._from.length > 1 ? "multi" : ""} title={`From: ${r._from.join(", ")}`}>
                    <td>{r.serial}</td>
                    <td>{r.orderId || "—"}</td>
                    <td>{r.receiverName}</td>
                    <td>{r.pincode}</td>
                    <td>{r.weight ? `${r.weight} g` : <em>—</em>}</td>
                    <td className="mono">{r.barcode || <em>—</em>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length > 300 && <p className="mf-more">Showing 300 of {shown.length}. The download has all of them.</p>}
            {!shown.length && <p className="mf-more">No rows match.</p>}
          </div>

          <div className="mf-foot">
            <span className="mf-out">
              Downloads as {FORMATS[format].noun} · {PRODUCTS[product].label}
            </span>
            <button type="button" className="mf-btn primary" onClick={download} disabled={checks.wrongBc.length > 0}>
              <Download size={16} /> Download merged file · {merged.rows.length}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
