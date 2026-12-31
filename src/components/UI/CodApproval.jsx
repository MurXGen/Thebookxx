"use client";
// Cash on Delivery above the limit.
//   CodLimitSheet  "COD isn't available above ₹999": switch to ₹99 now, or ask
//   CodRequest     full screen: check the bill → waiting for the team → no
// The yes / no comes from Telegram or Manage Orders (see utils/codPending).
import "./CodApproval.css";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Banknote, Check, Clock3, MapPin, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { WA_NUMBER } from "@/lib/offerTimer";
import { optImg } from "@/lib/optImg";
import { askCodAnswer, codScreen } from "@/utils/codPending";

const rs = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

function useNoScroll(onEsc) {
  const esc = useRef(onEsc);
  useEffect(() => {
    esc.current = onEsc;
  });
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e) => e.key === "Escape" && esc.current?.();
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = was;
      window.removeEventListener("keydown", key);
    };
  }, []);
}

export function CodLimitSheet({ limit, advance, atDoor, fee, onAdvance, onAsk, onClose }) {
  const calm = useReducedMotion();
  useNoScroll(onClose);
  return createPortal(
    <div className="cda cda-back" onClick={onClose}>
      <motion.div
        className="cda-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cda-h"
        initial={calm ? false : { y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="cda-x" onClick={onClose} aria-label="Close" data-no-busy>
          <X size={22} />
        </button>
        <h2 id="cda-h">
          Cash on Delivery isn&apos;t available for orders <span className="cda-mark">above {rs(limit - 1)}</span>
        </h2>
        <p>Pay {rs(advance)} now instead, and the rest when your books arrive.</p>
        <div className="cda-split">
          <span>
            <b>{rs(advance)}</b> now
          </span>
          <i aria-hidden="true">+</i>
          <span>
            <b>{rs(atDoor)}</b> at your door
          </span>
        </div>
        {fee > 0 && (
          <p className="cda-save">
            <Check size={18} strokeWidth={3} aria-hidden="true" /> No COD fee, you save {rs(fee)}
          </p>
        )}
        <button type="button" className="cda-main" onClick={onAdvance} data-no-busy>
          Switch to {rs(advance)} now <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
        </button>
        <button type="button" className="cda-alt" onClick={onAsk} data-no-busy>
          I still want Cash on Delivery
          <small>We check your order and approve it first</small>
        </button>
      </motion.div>
    </div>,
    document.body,
  );
}

function Bill({ bill }) {
  const rows = [
    ["Books", rs(bill.subtotal)],
    bill.offer > 0 && [bill.offerLabel || "Offer", `−${rs(bill.offer)}`, "less"],
    bill.couponDiscount > 0 && [`Coupon${bill.coupon ? ` ${bill.coupon}` : ""}`, `−${rs(bill.couponDiscount)}`, "less"],
    bill.wallet > 0 && ["Wallet used", `−${rs(bill.wallet)}`, "less"],
    ["Standard delivery", bill.deliveryStd > 0 ? `+${rs(bill.deliveryStd)}` : "Free", bill.deliveryStd > 0 ? "" : "less"],
    bill.handling > 0 && ["Handling & Care", `+${rs(bill.handling)}`],
    bill.bookmarkQty > 0 && [`Bookmarks × ${bill.bookmarkQty}`, bill.bookmarkCharge > 0 ? `+${rs(bill.bookmarkCharge)}` : "Free", bill.bookmarkCharge > 0 ? "" : "less"],
    bill.packOn && ["Safe packaging", bill.packCharge > 0 ? `+${rs(bill.packCharge)}` : "Free", bill.packCharge > 0 ? "" : "less"],
    bill.walletTopUp > 0 && ["Wallet top-up", `+${rs(bill.walletTopUp)}`],
    bill.codFee > 0 && ["COD fee", `+${rs(bill.codFee)}`],
  ].filter(Boolean);
  return (
    <dl className="cda-bill">
      {rows.map(([k, v, c]) => (
        <div key={k} className={c || undefined}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
      <div className="total">
        <dt>Pay at your door</dt>
        <dd>{rs(bill.total)}</dd>
      </div>
    </dl>
  );
}

/** stage: "check" (before asking) | "wait" | "no". order: { oid, phone, name, books, bill, address } */
export function CodRequest({ stage, order, advance = 99, dropped = [], onSend, onAnswer, onAdvance, onLater, onClose }) {
  const back = stage === "wait" ? onLater : onClose;
  useNoScroll(back);
  const answer = useRef(onAnswer);
  useEffect(() => {
    answer.current = onAnswer;
  });
  useEffect(() => {
    codScreen.open = true;
    return () => {
      codScreen.open = false;
    };
  }, []);
  // Every 5s at first, then every 15s; at once when they come back to the page.
  const { oid, phone } = order;
  useEffect(() => {
    if (stage !== "wait" || !oid) return;
    let timer;
    let off = false;
    const from = Date.now();
    const look = async () => {
      clearTimeout(timer);
      const a = document.hidden ? "wait" : await askCodAnswer(oid, phone);
      if (off) return;
      if (a !== "wait") return answer.current?.(a);
      clearTimeout(timer);
      timer = setTimeout(look, Date.now() - from < 180000 ? 5000 : 15000);
    };
    const seen = () => !document.hidden && look();
    timer = setTimeout(look, 5000);
    document.addEventListener("visibilitychange", seen);
    return () => {
      off = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [stage, oid, phone]);

  const { books = [], bill, address, name } = order;
  const wa = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
    [
      stage === "no" ? "Hi TheBookX, I need help with my order." : "Hi TheBookX, please approve Cash on Delivery for my order.",
      "",
      `*Order ID:* ${oid}`,
      name ? `*Name:* ${name}` : "",
      `*Pay at door:* ${rs(bill.total)}`,
      "",
      ...books.map((b) => `• ${b.name}${b.qty > 1 ? ` × ${b.qty}` : ""}`),
    ]
      .filter((l, i) => l || i === 1 || i === 5)
      .join("\n"),
  )}`;

  return createPortal(
    <div className="cda cda-page" role="dialog" aria-modal="true" aria-labelledby="cda-t">
      <header>
        <button type="button" onClick={back} aria-label="Back" data-no-busy>
          <ArrowLeft size={25} />
        </button>
        <b>Cash on Delivery</b>
      </header>
      <div className="cda-scroll">
        <section className={`cda-top is-${stage}`} aria-live="polite">
          {stage !== "check" && (
            <span className="cda-ic" aria-hidden="true">
              {stage === "wait" ? <Clock3 size={38} /> : <X size={38} strokeWidth={2.6} />}
            </span>
          )}
          <h2 id="cda-t">
            {stage === "check" ? (
              <>
                Confirm your <span className="cda-mark">COD order</span>
              </>
            ) : stage === "wait" ? (
              <>
                Waiting for <span className="cda-mark">approval</span>
              </>
            ) : (
              "Cash on Delivery isn't possible for this order"
            )}
          </h2>
          <p>
            {stage === "check"
              ? "Check your bill, then send it to us. We place the order as soon as we approve it."
              : stage === "wait"
                ? "We got your request. Keep this page open. Your order is placed as soon as we approve it."
                : `Your books are still in your bag. Pay ${rs(advance)} now and the rest at your door.`}
          </p>
          {stage === "wait" && (
            <ol className="cda-steps">
              <li className="done">
                <i>
                  <Check size={17} strokeWidth={3.2} />
                </i>
                Request sent
              </li>
              <li className="now">
                <i />
                We check it
              </li>
              <li>
                <i />
                Order placed
              </li>
            </ol>
          )}
        </section>
        {stage !== "no" && (
          <section className="cda-in">
            {dropped.length > 0 && stage === "check" && (
              <p className="cda-note">{dropped.join(" and ")} {dropped.length > 1 ? "are" : "is"} not available with Cash on Delivery, so we removed {dropped.length > 1 ? "them" : "it"}.</p>
            )}
            <h3>
              {books.reduce((n, b) => n + (b.qty || 1), 0)} {books.reduce((n, b) => n + (b.qty || 1), 0) === 1 ? "book" : "books"}
            </h3>
            <ul className="cda-books">
              {books.map((b) => (
                <li key={b.id}>
                  <img src={optImg(b.image, 44)} alt="" width={44} height={64} loading="lazy" />
                  <span>
                    {b.name}
                    {b.qty > 1 && <small> × {b.qty}</small>}
                  </span>
                  <b>{rs(b.price * (b.qty || 1))}</b>
                </li>
              ))}
            </ul>
            <Bill bill={bill} />
            {address && (
              <p className="cda-addr">
                <MapPin size={20} aria-hidden="true" />
                <span>
                  <b>{name}</b>
                  {address}
                </span>
              </p>
            )}
            {stage === "wait" && <p className="cda-oid">Order ID {oid}</p>}
          </section>
        )}
      </div>
      <footer>
        {stage === "check" ? (
          <button type="button" className="cda-main" onClick={onSend} data-no-busy>
            <Banknote size={21} aria-hidden="true" /> Send for approval
          </button>
        ) : (
          <>
            <button type="button" className={stage === "no" ? "cda-main" : "cda-alt"} onClick={onAdvance} data-no-busy>
              {stage === "no" ? `Pay ${rs(advance)} now` : `Don't want to wait? Pay ${rs(advance)} now`}
              {stage === "no" && <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />}
            </button>
            <div className="cda-two">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                <FaWhatsapp size={21} aria-hidden="true" /> Message us
              </a>
              <button type="button" onClick={stage === "no" ? onClose : onLater} data-no-busy>
                {stage === "no" ? "Close" : "Check later"}
              </button>
            </div>
          </>
        )}
      </footer>
    </div>,
    document.body,
  );
}
