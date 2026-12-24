"use client";

// Settings → Merge India Post files.
// Pick the Speed / Contractual .xlsx files saved on different phones and
// laptops (add more any time), and get one file per type back: same columns,
// duplicates combined, gaps filled, newest file wins a disagreement.
// Only builds a file: nothing in the sheet changes.

import { useMemo, useRef, useState } from "react";
import { UploadCloud, FileSpreadsheet, X, Download, Truck, Package, AlertTriangle, Layers, Loader2, Search } from "lucide-react";
import { parseIpWorkbookFile, downloadIpWorkbook, downloadIpWorkbookV2, loadSender } from "@/utils/indiaPostBulk";
import { detectProduct, mergeSources } from "@/utils/ipMerge";
import "./MergeIpFiles.css";

const NEWFMT_KEY = "mo_ip_newfmt";
const P = {
  speed: { label: "Speed Post", short: "Speed", Icon: Truck },
  contractual: { label: "Contractual", short: "Contractual", Icon: Package },
};
const fmtWhen = (ms) =>
  new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
let uid = 0;

export default function MergeIpFiles({ showToast }) {
  const [files, setFiles] = useState([]); // { id, name, at, size, product, rows, sender, error }
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [tab, setTab] = useState("");
  const [q, setQ] = useState("");
  const [showConf, setShowConf] = useState(false);
  const [newFmt, setNewFmt] = useState(() => {
    try {
      return localStorage.getItem(NEWFMT_KEY) === "1";
    } catch {
      return false;
    }
  });
  const inpRef = useRef(null);
  const toast = (m, k = "success") => showToast?.(m, k);

  const addFiles = async (list) => {
    const arr = [...(list || [])].filter((f) => /\.xlsx?$/i.test(f.name));
    if (!arr.length) {
      toast("Pick India Post .xlsx files.", "error");
      return;
    }
    setBusy(true);
    const added = [];
    for (const f of arr) {
      const dupe = files.find((x) => x.name === f.name && x.size === f.size && x.at === f.lastModified);
      if (dupe) continue;
      try {
        const { rows, sender } = await parseIpWorkbookFile(f);
        added.push({ id: ++uid, name: f.name, at: f.lastModified || Date.now(), size: f.size, product: detectProduct(rows, f.name), rows, sender });
      } catch (e) {
        added.push({ id: ++uid, name: f.name, at: f.lastModified || Date.now(), size: f.size, product: "", rows: [], error: e?.message || "Unreadable file" });
      }
    }
    setFiles((prev) => [...prev, ...added]);
    setBusy(false);
    const ok = added.filter((x) => !x.error);
    if (ok.length) toast(`Added ${ok.length} file${ok.length === 1 ? "" : "s"} · ${ok.reduce((a, x) => a + x.rows.length, 0)} rows`);
    if (added.length > ok.length) toast(`${added.length - ok.length} file(s) couldn't be read`, "error");
    if (added.length < arr.length) toast("Skipped file(s) already added", "info");
  };

  const good = useMemo(() => files.filter((f) => !f.error && f.rows.length), [files]);
  const merged = useMemo(() => mergeSources(good), [good]);
  const kinds = Object.keys(P).filter((k) => merged[k]);
  const cur = kinds.includes(tab) ? tab : kinds[0] || "";
  const m = cur ? merged[cur] : null;
  const shown = useMemo(() => {
    if (!m) return [];
    const t = q.trim().toLowerCase();
    if (!t) return m.rows;
    return m.rows.filter((r) =>
      [r.orderId, r.barcode, r.receiverName, r.mobile, r.pincode, r.city].some((v) => String(v || "").toLowerCase().includes(t)),
    );
  }, [m, q]);

  const setProduct = (id, product) => setFiles((p) => p.map((f) => (f.id === id ? { ...f, product } : f)));
  const remove = (id) => setFiles((p) => p.filter((f) => f.id !== id));
  const toggleFmt = (on) => {
    setNewFmt(on);
    try {
      localStorage.setItem(NEWFMT_KEY, on ? "1" : "0");
    } catch {}
  };

  const download = async (kind) => {
    const g = merged[kind];
    if (!g?.rows.length) return;
    // Sender: this device's saved "From" block, topped up from the files.
    const fromFiles = good.filter((f) => f.product === kind && f.sender).sort((a, b) => b.at - a.at)[0]?.sender || null;
    const sender = { ...(loadSender() || {}), ...(fromFiles || {}) };
    const stamp = new Date().toISOString().slice(0, 10);
    const fname = `indiapost-${kind}-merged-${stamp}.xlsx`;
    try {
      const rows = g.rows.map(({ _from, ...r }) => r); // eslint-disable-line no-unused-vars
      if (newFmt) await downloadIpWorkbookV2(fname, rows, sender);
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

  return (
    <div className="mf-page">
      <div
        className={`mf-drop${drag ? " drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
      >
        <span className="mf-drop-ic">{busy ? <Loader2 size={22} className="mo-spin" /> : <Layers size={22} />}</span>
        <div className="mf-drop-t">
          <b>{files.length ? "Add more files" : "Merge files from different devices"}</b>
          <small>
            Pick the Speed Post and Contractual .xlsx files you downloaded on each phone or laptop. You get one file
            per type, with duplicates combined. Nothing in the sheet changes.
          </small>
        </div>
        <button type="button" className="mf-btn primary" onClick={() => inpRef.current?.click()} disabled={busy}>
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
            <b>Files · {files.length}</b>
            <button type="button" className="mf-link" onClick={() => setFiles([])}>
              Clear all
            </button>
          </div>
          <ul className="mf-files">
            {files.map((f) => (
              <li key={f.id} className={f.error ? "bad" : ""}>
                <FileSpreadsheet size={18} className="mf-file-ic" />
                <div className="mf-file-t">
                  <b title={f.name}>{f.name}</b>
                  <small>
                    {f.error ? (
                      <>
                        <AlertTriangle size={12} /> {f.error}
                      </>
                    ) : (
                      `${f.rows.length} rows · saved ${fmtWhen(f.at)}`
                    )}
                  </small>
                </div>
                {!f.error && (
                  <div className="mf-seg" role="group" aria-label="File type">
                    {Object.entries(P).map(([k, v]) => (
                      <button key={k} type="button" className={f.product === k ? "on" : ""} onClick={() => setProduct(f.id, k)}>
                        {v.short}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className="mf-x" onClick={() => remove(f.id)} aria-label={`Remove ${f.name}`}>
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {m && (
        <section className="mf-card">
          {kinds.length > 1 && (
            <div className="mf-tabs" role="tablist">
              {kinds.map((k) => {
                const { Icon, label } = P[k];
                return (
                  <button key={k} type="button" role="tab" aria-selected={cur === k} className={cur === k ? "on" : ""} onClick={() => setTab(k)}>
                    <Icon size={15} /> {label} <em>{merged[k].rows.length}</em>
                  </button>
                );
              })}
            </div>
          )}
          <div className="mf-sum">
            <div>
              <b>{m.rows.length}</b>
              <small>parcels</small>
            </div>
            <div>
              <b>{m.files}</b>
              <small>file{m.files === 1 ? "" : "s"}</small>
            </div>
            <div>
              <b>{m.dupes}</b>
              <small>duplicates combined</small>
            </div>
            <button type="button" className={`mf-sum-conf${m.conflicts.length ? " warn" : ""}`} onClick={() => setShowConf((v) => !v)} disabled={!m.conflicts.length}>
              <b>{m.conflicts.length}</b>
              <small>{m.conflicts.length ? "differences · newest kept" : "differences"}</small>
            </button>
          </div>

          {showConf && m.conflicts.length > 0 && (
            <ul className="mf-conf">
              {m.conflicts.map((c, i) => (
                <li key={i}>
                  <b>{c.orderId || "—"}</b> {c.field}: <s>{c.was}</s> → <strong>{c.kept}</strong>
                  <small>from {c.file}</small>
                </li>
              ))}
            </ul>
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
            <label className="mf-fmt">
              <input type="checkbox" checked={newFmt} onChange={(e) => toggleFmt(e.target.checked)} />
              New India Post format (one sheet)
            </label>
            <button type="button" className="mf-btn primary" onClick={() => download(cur)}>
              <Download size={16} /> Download merged {P[cur].short} · {m.rows.length}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
