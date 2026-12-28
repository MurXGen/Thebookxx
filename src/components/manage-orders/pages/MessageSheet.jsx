"use client";
// Pick and send a WhatsApp message or email.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, Mail, Pencil, Send, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { goOrder, goOrders } from "@/lib/goLinks";
import { TP_KEY, isDeliveredOrder, phone10Of } from "@/utils/trustpilotAsk";

export default function MessageSheet({ p }) {
  const {
    bookKey, booksUnavailableMessage, deleteWaTemplate, emailBody, emailMessages, emailSubject,
    markTpAsked, openGmailCompose, openWhatsApp, pickChecked, saveWaTemplate, setEmailBody,
    setEmailSubject, setShowWaTplForm, setWaPickerChannel, setWaPickerOrder, setWaSel,
    setWaTplBody, setWaTplTitle, showWaTplForm, tpAsked, waMessages, waPickerChannel,
    waPickerOrder, waSel, waTemplates, waTplBody, waTplTitle,
  } = p;
  return (
    <AdminSheet className="wa-picker-modal" title={`Message ${waPickerOrder["Customer Name"] || "customer"}`} sub={waPickerChannel === "email" ? `${String(waPickerOrder["Email"] || "").trim() || "No email on file"} · pick one, then send from your mail app.` : `+91 ${waPickerOrder["Phone Number"]} · pick one, then send on WhatsApp.`} icon={waPickerChannel === "email" ? <Mail /> : <FaWhatsapp />} onClose={() => setWaPickerOrder(null)}>
      

      {/* Channel toggle — WhatsApp or Email */}
      <div className="wa-channel-tabs">
        <button
          type="button"
          className={`wa-channel-tab${waPickerChannel === "wa" ? " on" : ""}`}
          onClick={() => {
            setWaPickerChannel("wa");
            setWaSel(null);
          }}
        >
          <FaWhatsapp size={15} /> WhatsApp
        </button>
        <button
          type="button"
          className={`wa-channel-tab${waPickerChannel === "email" ? " on" : ""}`}
          onClick={() => {
            setWaPickerChannel("email");
            const em = emailMessages(waPickerOrder);
            setWaSel(em[0]?.key || null);
            setEmailSubject(em[0]?.subject || "");
            setEmailBody(em[0]?.body || "");
          }}
        >
          <Mail size={15} /> Email
        </button>
      </div>

      {/* ===== Email mode ===== */}
      {waPickerChannel === "email" &&
        (() => {
          const custEmail = String(waPickerOrder["Email"] || "").trim();
          const emOpts = emailMessages(waPickerOrder);
          const selKey = waSel || emOpts[0]?.key;
          return (
            <>
              <div className="support-reasons">
                {emOpts.map((o) => {
                  const on = o.key === selKey;
                  return (
                    <div
                      key={o.key}
                      role="button"
                      tabIndex={0}
                      className={`support-reason${on ? " active" : ""}`}
                      title={o.subject}
                      onClick={() => {
                        setWaSel(o.key);
                        setEmailSubject(o.subject);
                        setEmailBody(o.body);
                      }}
                      onKeyDown={(e) =>
                        (e.key === "Enter" || e.key === " ") &&
                        (setWaSel(o.key),
                        setEmailSubject(o.subject),
                        setEmailBody(o.body))
                      }
                    >
                      <span
                        className={`support-reason-radio${on ? " on" : ""}`}
                      >
                        {on && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="wa-reason-label">{o.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Editable subject + body for the picked template */}
              <div className="wa-custom wa-email-edit">
                <label className="wa-email-lbl">Subject</label>
                <input
                  className="admin-input"
                  placeholder="Email subject"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
                <label className="wa-email-lbl">Body</label>
                <textarea
                  className="admin-input wa-custom-input"
                  rows={8}
                  placeholder="Email body… (line breaks are kept)"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                />
              </div>

              {!custEmail && (
                <p className="wa-email-missing">
                  No email saved for this order — ask the customer to add
                  one on their order page first.
                </p>
              )}

              <div className="support-actions">
                <button
                  type="button"
                  className="sec-big-btn support-wa"
                  disabled={!custEmail || !emailBody.trim()}
                  onClick={() => {
                    if (!custEmail) return;
                    openGmailCompose(
                      custEmail,
                      emailSubject,
                      emailBody.replace(/\s+$/, ""),
                    );
                    setWaPickerOrder(null);
                  }}
                >
                  <Mail size={16} /> Send email
                </button>
              </div>
            </>
          );
        })()}

      {/* ===== WhatsApp mode ===== */}
      {waPickerChannel === "wa" &&
        (() => {
        // One flat, selectable list (support-sheet style): stage
        // messages, then a "Books unavailable" option when some titles
        // aren't picked, then "Send order details", then saved templates.
        const oid = waPickerOrder["Order ID"];
        const wpBooks = waPickerOrder.parsedBooks || [];
        const unpicked = wpBooks.filter(
          (_b, i) => !pickChecked[bookKey(oid, i)],
        );
        const nm = String(waPickerOrder["Customer Name"] || "")
          .replace(/\s*\(unconfirmed\)\s*/i, "")
          .trim();
        const phone10 = String(waPickerOrder["Phone Number"] || "")
          .replace(/\D/g, "")
          .slice(-10);
        const detailUrl = goOrder(oid, phone10);
        const detailsMsg = `Hi${
          nm ? " " + nm.split(" ")[0] : ""
        } 👋 Thanks for shopping with TheBookX!\n\n🔗 Your order details: ${detailUrl}\n👤 All your orders: ${goOrders(phone10)}\n\n— Team TheBookX 📚`;

        // "Ask for email" only when the order has none — and then first.
        const hasMail = !!String(waPickerOrder["Email"] || "").trim();
        const tpAskedAt = tpAsked[phone10Of(waPickerOrder)];
        const waAll = waMessages(waPickerOrder)
          .filter((m) => m.key !== "askemail" || !hasMail)
          .map((m) =>
            m.key === TP_KEY
              ? {
                  ...m,
                  label:
                    m.label +
                    (tpAskedAt
                      ? ` · asked ${new Date(tpAskedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                      : isDeliveredOrder(waPickerOrder)
                        ? ""
                        : " · not delivered yet"),
                }
              : m,
          );
        // Trustpilot sits second: in view without scrolling, while the
        // first message stays the one picked by default.
        const waRest = waAll.filter((m) => m.key !== "askemail" && m.key !== TP_KEY);
        const opts = [
          ...waAll.filter((m) => m.key === "askemail"),
          ...waRest.slice(0, 1),
          ...waAll.filter((m) => m.key === TP_KEY),
          ...waRest.slice(1),
        ].map((m) => ({
          key: m.key,
          label: m.label,
          text: m.text,
        }));
        if (unpicked.length > 0) {
          opts.push({
            key: "unavail",
            label: `Books unavailable (${unpicked.length})`,
            text: booksUnavailableMessage(
              waPickerOrder,
              unpicked.map((b) => b.name),
            ),
            warn: true,
          });
        }
        opts.push({
          key: "details",
          label: "Send order details",
          text: detailsMsg,
        });
        waTemplates.forEach((t, i) => {
          opts.push({
            key: `tpl-${i}`,
            label: t.title,
            text: t.text,
            tplIndex: i,
          });
        });

        const selKey = waSel || opts[0]?.key;
        const selOpt =
          opts.find((o) => o.key === selKey) || opts[0] || null;

        return (
          <>
            <div className="support-reasons">
              {opts.map((o) => {
                const on = o.key === selKey;
                return (
                  <div
                    key={o.key}
                    role="button"
                    tabIndex={0}
                    className={`support-reason${on ? " active" : ""}${
                      o.warn ? " wa-reason-warn" : ""
                    }`}
                    title={o.text}
                    onClick={() => setWaSel(o.key)}
                    onKeyDown={(e) =>
                      (e.key === "Enter" || e.key === " ") &&
                      setWaSel(o.key)
                    }
                  >
                    <span
                      className={`support-reason-radio${on ? " on" : ""}`}
                    >
                      {on && <Check size={12} strokeWidth={3} />}
                    </span>
                    <span className="wa-reason-label">
                      {o.label}
                      {on && <small>{o.text}</small>}
                    </span>
                    {o.tplIndex != null && (
                      <button
                        type="button"
                        className="wa-reason-del"
                        title="Delete template"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteWaTemplate(o.tplIndex);
                          setWaSel(null);
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="support-actions">
              <button
                type="button"
                className="sec-big-btn support-wa"
                disabled={!selOpt}
                onClick={() => {
                  if (!selOpt) return;
                  openWhatsApp(
                    waPickerOrder["Phone Number"],
                    selOpt.text,
                  );
                  if (selOpt.key === TP_KEY) markTpAsked([phone10Of(waPickerOrder)]);
                  setWaPickerOrder(null);
                }}
              >
                <FaWhatsapp size={17} /> Send on WhatsApp
              </button>
              <button
                type="button"
                className={`sec-big-btn${showWaTplForm ? " active" : ""}`}
                onClick={() => setShowWaTplForm((s) => !s)}
              >
                <Pencil size={16} /> Custom
              </button>
            </div>
          </>
        );
      })()}

      {/* Custom message — type & send now, or save as a reusable
          template (title becomes its button label). */}
      {waPickerChannel === "wa" && showWaTplForm && (
        <div className="wa-custom">
          <input
            className="admin-input"
            placeholder="Title (shown as the button label)"
            autoFocus
            value={waTplTitle}
            onChange={(e) => setWaTplTitle(e.target.value)}
          />
          <textarea
            className="admin-input wa-custom-input"
            placeholder="Type your message… (line breaks are kept)"
            value={waTplBody}
            rows={5}
            onChange={(e) => setWaTplBody(e.target.value)}
          />
          <div className="wa-custom-row">
            <button
              type="button"
              className="sec-big-btn"
              disabled={!waTplBody.trim()}
              onClick={() => {
                openWhatsApp(
                  waPickerOrder["Phone Number"],
                  waTplBody.replace(/\s+$/, ""),
                );
                setWaPickerOrder(null);
              }}
            >
              <Send size={15} /> Send now
            </button>
            <button
              type="button"
              className="pri-big-btn"
              disabled={!waTplTitle.trim() || !waTplBody.trim()}
              onClick={saveWaTemplate}
            >
              <Check size={15} /> Save template
            </button>
          </div>
        </div>
      )}
    </AdminSheet>
  );
}
