"use client";
// Pages that read an India Post file (Live status, Mark paid, Mark delivered):
// drop the file, see what it will change, untick what looks wrong, save.
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ExternalLink, FileSpreadsheet, Loader2, Phone, UploadCloud } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import "./FileReview.css";

const XLSX = ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function FileDrop({ title, text, multiple, csv, busy, files = [], notes = [], onFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const take = (list) => {
    const good = Array.from(list || []).filter((f) => /\.xlsx$/i.test(f.name) || (csv && /\.csv$/i.test(f.name)));
    if (good.length && !busy) onFiles(multiple ? good : good.slice(0, 1));
  };
  // Files copied in Finder or Explorer can be pasted anywhere on the page.
  const latest = useRef(take);
  useEffect(() => {
    latest.current = take;
  });
  useEffect(() => {
    const onPaste = (e) => {
      if (!e.clipboardData?.files?.length) return;
      e.preventDefault();
      latest.current(e.clipboardData.files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);
  return (
    <div className="fr-top">
      <div
        className={`fr-drop${over ? " is-over" : ""}${files.length ? " has-file" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files);
        }}
      >
        <input
          ref={input}
          type="file"
          accept={csv ? `${XLSX},.csv,text/csv` : XLSX}
          multiple={multiple}
          hidden
          onChange={(e) => {
            take(e.target.files);
            e.target.value = "";
          }}
        />
        <span className="fr-drop-ic" aria-hidden="true"><FileSpreadsheet size={24} /></span>
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <button type="button" className="fr-btn is-main" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <><Loader2 size={17} className="mo-spin" /> Reading…</> : <><UploadCloud size={17} /> {files.length ? (multiple ? "Add another file" : "Use another file") : multiple ? "Choose files" : "Choose file"}</>}
        </button>
      </div>
      {(files.length > 0 || notes.some(Boolean)) && (
        <p className="fr-notes">
          {files.map((f, i) => <b key={i}>{f}</b>)}
          {notes.filter(Boolean).map((n) => <span key={n}>{n}</span>)}
        </p>
      )}
    </div>
  );
}

export function Totals({ items }) {
  return <dl className="fr-totals">{items.map((x) => <div key={x.l} className={x.warn ? "is-warn" : ""}><dt>{x.l}</dt><dd>{x.v}</dd></div>)}</dl>;
}

// rows: [{ order, article, currentStatus, note, to, tone, odd }]
export function Review({ title, hint, tone, rows, picked, onPick, action, busy, onApply, extra, days, contact, onVerify, trackUrl }) {
  const ids = rows.map((m) => m.order["Order ID"]);
  const n = ids.filter((id) => picked.includes(id)).length;
  const all = n === ids.length;
  const line = (m) => {
    const oid = m.order["Order ID"];
    const on = picked.includes(oid);
    const phone = String(m.order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    return (
      <li key={oid} className={`fr-row${on ? " on" : ""}${m.odd ? " is-odd" : ""}`}>
        <label>
          <input type="checkbox" checked={on} onChange={() => onPick(on ? picked.filter((x) => x !== oid) : [...picked, oid])} />
          <span className="fr-who">
            <b>{m.order["Customer Name"] || "No name"}</b>
            <small>{[`#${String(oid).slice(-6)}`, m.note].filter(Boolean).join(" · ")}</small>
          </span>
          <span className="fr-flow">
            <span>{m.currentStatus}</span>
            <ArrowRight size={15} aria-label="changes to" />
            <b className={`is-${m.tone || tone || "good"}`}>{m.to}</b>
          </span>
        </label>
        <span className="fr-links">
          {m.article && (
            <a href={trackUrl(m.article)} target="_blank" rel="noopener noreferrer" title="Copies the ID and opens India Post" onClick={(e) => onVerify(e, m.article)}>
              {m.article} <ExternalLink size={13} />
            </a>
          )}
          {contact && phone.length === 10 && (
            <>
              <button type="button" onClick={() => contact(m.order, phone)}><FaWhatsapp size={15} /> Ask to collect</button>
              <a href={`tel:+91${phone}`}><Phone size={14} /> Call</a>
            </>
          )}
        </span>
      </li>
    );
  };
  return (
    <section className={`fr-sec is-${tone || "good"}`}>
      <header>
        <div>
          <h2>{title} <b>{rows.length}</b></h2>
          {hint && <p>{hint}</p>}
        </div>
        <div className="fr-acts">
          <label className="fr-all">
            <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = n > 0 && !all; }} onChange={() => onPick(all ? picked.filter((x) => !ids.includes(x)) : [...new Set([...picked, ...ids])])} />
            All
          </label>
          {extra}
          {action && (
            <button type="button" className={`fr-btn ${tone === "bad" ? "is-bad" : "is-main"}`} disabled={busy || !n} onClick={onApply}>
              {busy ? <Loader2 size={16} className="mo-spin" /> : <Check size={16} />} {action(n)}
            </button>
          )}
        </div>
      </header>
      {(days ? days(rows) : [{ label: "", items: rows }]).map((d) => (
        <div key={d.label} className="fr-day">
          {d.label && <h3>{d.label} <span>{d.items.length}</span></h3>}
          <ul>{d.items.map(line)}</ul>
        </div>
      ))}
    </section>
  );
}
export { plural };
