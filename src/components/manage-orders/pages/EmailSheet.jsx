"use client";
/* eslint-disable react-hooks/refs, react-hooks/purity, react-hooks/immutability -- the page owns these refs and state */
// Pick and send an email.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import {
  ChevronDown, ChevronRight, Mail, Pencil, Send, Sparkles,
} from "lucide-react";
import Loader2 from "@/components/manage-orders/LineLoader";

export default function EmailSheet({ p }) {
  const {
    emailSentLog, emailStatusTemplates, emailTplOpen, emailTplOrder, emailingOrder,
    pendingPickerChannel, phaseOf, sendStatusEmailTemplate, setEmailTplOpen, setEmailTplOrder,
    setWaPickerOrder, splitLeadEmoji,
  } = p;
  return (
    <AdminSheet className="mo-emailtpl-modal" title={`Email ${String(emailTplOrder["Customer Name"] || "").trim().split(/\s+/)[0] || "customer"}`} sub={`${String(emailTplOrder["Email"] || "").trim() || "No email on file"} · #${String(emailTplOrder["Order ID"] || "").slice(-6)} · ${emailTplOrder["Order Status"] || "Processing"}`} icon={<Mail />} size="s" busy={emailingOrder !== ""} onClose={() => emailingOrder === "" && setEmailTplOrder(null)}>
      
      {(() => {
        const o = emailTplOrder;
        const oid = String(o["Order ID"] || "");
        const ph = phaseOf(o);
        const tracked = !!String(o["Shipping ID"] || "").trim();
        const st = String(o["Order Status"] || "").toLowerCase();
        // Scenario picks: what to send for where this order is now.
        const suggestKeys =
          ph === "confirm"
            ? ["confirm", "about"]
            : ph === "ofd"
              ? ["ofd"]
              : ph === "delivered" || ph === "closed"
                ? ["delivered", "review"]
                : ph === "transit"
                  ? ["transit", "transit_eta", "early"]
                  : tracked
                    ? ["shipped", "transit_eta"]
                    : /pack/.test(st)
                      ? ["packed", "about"]
                      : ["confirm", "packed", "about"];
        const all = emailStatusTemplates(o);
        const picks = suggestKeys.map((k) => all.find((t) => t.key === k)).filter(Boolean);
        const rest = all.filter((t) => !suggestKeys.includes(t.key));
        const sent = emailSentLog[oid] || {};
        const ago = (ts) => {
          const m = Math.round((Date.now() - ts) / 60000);
          return m < 60 ? `${Math.max(1, m)}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
        };
        const openKey = emailTplOpen ?? picks[0]?.key ?? null;
        const busy = emailingOrder !== "";
        const row = (tpl) => {
          const [emo, label] = splitLeadEmoji(tpl.label);
          const open = openKey === tpl.key;
          return (
            <div key={tpl.key} className={`mo-et-row${open ? " open" : ""}`}>
              <button
                type="button"
                className="mo-et-row-h"
                aria-expanded={open}
                onClick={() => setEmailTplOpen(open ? "" : tpl.key)}
              >
                <span className="mo-et-emo" aria-hidden="true">{emo}</span>
                <span className="mo-et-t">
                  <b>{label}</b>
                  {!open && <small>{tpl.subheading}</small>}
                </span>
                {sent[tpl.key] && <span className="mo-et-sent">Sent {ago(sent[tpl.key])}</span>}
                <ChevronDown size={16} className="mo-et-chev" />
              </button>
              {open && (
                <div className="mo-et-body">
                  <div className="mo-et-preview">
                    <span className="mo-et-pv-h">{tpl.heading}</span>
                    <p>{tpl.subheading}</p>
                    <span className="mo-et-pv-f">
                      Order summary{tracked ? " · tracking link" : ""} · bill included
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mo-et-send"
                    disabled={busy}
                    onClick={() => sendStatusEmailTemplate(o, tpl)}
                  >
                    {emailingOrder === tpl.key ? (
                      <>
                        <Loader2 size={15} className="mo-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        <Send size={15} /> {sent[tpl.key] ? "Send again" : "Send email"}
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        };
        return (
          <>
            
            <div className="mo-et-list">
              {picks.length > 0 && (
                <div className="mo-et-group">
                  <Sparkles size={12} /> Suggested now
                </div>
              )}
              {picks.map(row)}
              <div className="mo-et-group">All templates</div>
              {rest.map(row)}
              <button
                type="button"
                className="mo-et-custom"
                onClick={() => {
                  const ord = emailTplOrder;
                  setEmailTplOrder(null);
                  pendingPickerChannel.current = "email";
                  setWaPickerOrder(ord);
                }}
              >
                <Pencil size={15} /> Write your own email
                <ChevronRight size={15} className="mo-et-chev" />
              </button>
            </div>
          </>
        );
      })()}
    </AdminSheet>
  );
}
