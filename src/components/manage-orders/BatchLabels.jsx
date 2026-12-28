"use client";
// Labels for a list of order IDs: paste them (or take the dispatch queue),
// untick what isn't needed, download.
import { useMemo } from "react";
import { Check, Download, ExternalLink, Loader2, Send } from "lucide-react";
import BookCoverImg from "@/components/BookCoverImg";
import "./FileReview.css";

export default function BatchLabels({ value, onChange, ids, orders, off, onOff, queue, bookImage, onOpen, onDownload, onShare, sharing, shared }) {
  const { found, missing } = useMemo(() => {
    const byId = new Map(orders.map((o) => [String(o["Order ID"] || "").trim().toUpperCase(), o]));
    const uniq = [...new Set(ids)];
    return { found: uniq.map((id) => byId.get(id)).filter(Boolean), missing: uniq.filter((id) => !byId.has(id)) };
  }, [orders, ids]);
  const picked = found.filter((o) => !off.includes(o["Order ID"]));
  const all = picked.length === found.length;
  return (
    <div className="fr">
      <div className="bl-in">
        <p>Paste order IDs in any form, or a shared link. Every order found is ticked, ready to download.</p>
        <textarea rows={4} aria-label="Order IDs" placeholder="ORD1789…, ORD1789…" value={value} onChange={(e) => onChange(e.target.value)} />
        <div className="bl-acts">
          {queue.length > 0 && (
            <button type="button" className="fr-btn" onClick={() => onChange([...new Set([...ids, ...queue])].join("\n"))}><Send size={16} /> Add dispatch queue ({queue.length})</button>
          )}
          {ids.length > 0 && (
            <button type="button" className="fr-btn" disabled={sharing} onClick={onShare}>
              {sharing ? <Loader2 size={16} className="mo-spin" /> : shared ? <Check size={16} /> : <ExternalLink size={16} />} {sharing ? "Making the link…" : shared ? "Link copied" : "Copy link to this list"}
            </button>
          )}
          {value.trim() && <button type="button" className="fr-btn is-quiet" onClick={() => onChange("")}>Clear</button>}
        </div>
      </div>
      {missing.length > 0 && <p className="fr-notes"><b>{missing.length === 1 ? "1 ID isn't" : `${missing.length} IDs aren't`} in the orders:</b> <span>{missing.join(", ")}</span></p>}
      {value.trim() && !found.length && !missing.length && <p className="fr-notes">No order IDs in that text yet. They start with ORD.</p>}
      {found.length > 0 && (
        <section className="fr-sec">
          <header>
            <div>
              <h2>Orders <b>{found.length}</b></h2>
              <p>{all ? "All ticked" : `${picked.length} ticked`}. Tap a name to see the whole order.</p>
            </div>
            <div className="fr-acts">
              <label className="fr-all">
                <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !all; }} onChange={() => onOff(all ? found.map((o) => o["Order ID"]) : [])} /> All
              </label>
              <button type="button" className="fr-btn" disabled={!picked.length} onClick={() => onDownload(picked, "png")}>PNG</button>
              <button type="button" className="fr-btn is-main" disabled={!picked.length} onClick={() => onDownload(picked, "pdf")}><Download size={16} /> {picked.length} label{picked.length === 1 ? "" : "s"} PDF</button>
            </div>
          </header>
          <ul className="bl-list">
            {found.map((o) => {
              const oid = o["Order ID"];
              const on = !off.includes(oid);
              const books = o.parsedBooks || [];
              const cod = /cash|cod/i.test(o["Payment Type"] || "");
              return (
                <li key={oid}>
                  <input type="checkbox" checked={on} aria-label={`Label for ${o["Customer Name"] || oid}`} onChange={() => onOff(on ? [...off, oid] : off.filter((x) => x !== oid))} />
                  {books[0] && <span className="bl-cover"><BookCoverImg src={bookImage(books[0].name)} name={books[0].name} thumb /></span>}
                  <button type="button" className="bl-open" onClick={() => onOpen(o)}>
                    <b>{o["Customer Name"] || "No name"}</b>
                    <small>#{String(oid).slice(-6)} · {o["City"] || o["Phone Number"]}</small>
                    <small>{o["Order Status"] || "No status"}</small>
                  </button>
                  <span className="bl-amt"><b>₹{o.revenue}</b>{cod ? "COD" : "Paid"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
