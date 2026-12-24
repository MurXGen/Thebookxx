"use client";

// Settings → Scan orders: a packing line on one phone.
//   1. Scan the order barcode on the address label (exact order ID only).
//   2. (optional) Scan the India Post tracking barcode.
//   3. Tick the books as they go in, weight (one tap), size (prefilled like
//      the Dispatch card) → Save.
//   4. Straight back to scanning the next parcel.
// The camera stays on for the whole session: no closing and reopening
// between steps. Saves go to the same on-phone queue as the Dispatch cards;
// the shipment bar at the bottom pushes them to the sheet when you choose.

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ScanLine, Check, X, Package, Truck, AlertTriangle, Printer, Timer, ChevronRight, Zap, Keyboard, SkipForward,
} from "lucide-react";
import "./ScanOrders.css";

const TRK_KEY = "mo_scan_with_tracking";
const LOG_KEY = "mo_scan_log";
const TRK_RE = /^[A-Z]{2}\d{9}[A-Z]{2}$/; // India Post article number, e.g. EE123456789IN
const digits = (s) => String(s || "").replace(/[^\d]/g, "");
const last4 = (oid) => digits(oid).slice(-4) || String(oid || "").slice(-4);
const timeOf = (ms) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const clean = (raw) => String(raw || "").trim().toUpperCase().replace(/\s+/g, "");

// The order for a scanned code: the full order ID, exactly. No guessing.
export function findOrderByCode(orders, raw) {
  const code = clean(raw);
  if (!code) return null;
  return orders.find((o) => clean(o["Order ID"]) === code) || null;
}

// ── Feedback: a different sound and buzz for each outcome ──
let audioCtx = null;
const tone = (freqs, { dur = 0.09, type = "sine", gap = 0.02, vol = 0.2 } = {}) => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = audioCtx || new Ctx();
    let t = audioCtx.currentTime;
    freqs.forEach((fq) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = fq;
      o.connect(g);
      g.connect(audioCtx.destination);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.start(t);
      o.stop(t + dur + 0.01);
      t += dur + gap;
    });
  } catch {}
};
const buzz = (p) => {
  try {
    navigator.vibrate?.(p);
  } catch {}
};
export const cue = {
  order: () => (tone([660, 990]), buzz(50)), // found the order: rising two-note
  tracking: () => (tone([1180], { dur: 0.12 }), buzz([40, 40, 40])), // tracking read: one high note, double buzz
  saved: () => (tone([523, 659, 784], { dur: 0.07, gap: 0.01 }), buzz(90)), // saved: quick chord
  error: () => (tone([220, 180], { dur: 0.16, type: "square", vol: 0.12 }), buzz([180, 70, 180])), // wrong / not found
};

// The on-screen frame mapped onto the video (object-fit: cover, and any CSS
// zoom on the video: getBoundingClientRect includes the transform). The crop is
// scaled so the barcode gets ~1100 px across, never shrunk. With `boost`, it is
// also turned grey and contrast-stretched: India Post stickers are small, glossy
// and low-contrast, and that's what zxing misses on iPhones.
function roi(video, frame, canvas, boost = false) {
  if (!video || !frame || !canvas || video.readyState < 2) return null;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const vR = video.getBoundingClientRect();
  const fR = frame.getBoundingClientRect();
  const k = Math.max(vR.width / vw, vR.height / vh);
  const ox = (vR.width - vw * k) / 2;
  const oy = (vR.height - vh * k) / 2;
  const sx = Math.max(0, (fR.left - vR.left - ox) / k);
  const sy = Math.max(0, (fR.top - vR.top - oy) / k);
  const sw = Math.max(1, Math.min(fR.width / k, vw - sx));
  const sh = Math.max(1, Math.min(fR.height / k, vh - sy));
  const up = Math.min(3, Math.max(1, 1100 / sw));
  canvas.width = Math.round(sw * up);
  canvas.height = Math.round(sh * up);
  const cx = canvas.getContext("2d", { willReadFrequently: true });
  cx.imageSmoothingEnabled = up > 1;
  cx.imageSmoothingQuality = "high";
  cx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  if (boost) {
    const img = cx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < d.length; i += 16) {
      const g = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10;
      if (g < lo) lo = g;
      if (g > hi) hi = g;
    }
    const span = Math.max(24, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      const g = (((d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 - lo) * 255) / span;
      d[i] = d[i + 1] = d[i + 2] = g < 0 ? 0 : g > 255 ? 255 : g;
    }
    cx.putImageData(img, 0, 0);
  }
  return canvas;
}

// iPhones can't zoom or macro-focus from the browser, and Pro models can't
// focus closer than ~15 cm, so small tracking barcodes come out blurry.
// A 2x on-screen zoom lets the phone be held further back, in focus.
const IS_IOS =
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

// ── Camera: one stream for the whole session, decoding only when asked ──
function useScanCamera({ on, decoding, onCode }) {
  const videoRef = useRef(null);
  const frameRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const readerRef = useRef(null);
  const busyRef = useRef(false);
  const decodingRef = useRef(decoding);
  const onCodeRef = useRef(onCode);
  const [state, setState] = useState({ ready: false, error: "", torch: false, canTorch: false });

  useEffect(() => {
    decodingRef.current = decoding;
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    if (!on) return undefined;
    let cancelled = false;
    let timer = null;
    (async () => {
      try {
        const [{ BrowserMultiFormatReader }, zx] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        const hints = new Map();
        hints.set(zx.DecodeHintType.TRY_HARDER, true);
        hints.set(zx.DecodeHintType.POSSIBLE_FORMATS, [zx.BarcodeFormat.CODE_128, zx.BarcodeFormat.CODE_39]);
        readerRef.current = new BrowserMultiFormatReader(hints);
        const stream = await navigator.mediaDevices.getUserMedia({
          // 1080p: twice the pixels per bar of 720p, which dense tracking
          // barcodes need. Phones that can't give less.
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current;
        v.srcObject = stream;
        await v.play().catch(() => {});
        const track = stream.getVideoTracks?.()[0];
        const caps = track?.getCapabilities?.() || {};
        const canTorch = !!caps.torch;
        if (caps.focusMode?.includes?.("continuous")) {
          try {
            await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
          } catch {}
        }
        let torch = false;
        if (canTorch) {
          try {
            await track.applyConstraints({ advanced: [{ torch: true }] });
            torch = true;
          } catch {}
        }
        if (cancelled) return;
        setState({ ready: true, error: "", torch, canTorch });
        // Decode the framed box ~8 times a second, only while asked to.
        // Every other frame gets the grey, contrast-stretched pass.
        let tick = 0;
        timer = setInterval(() => {
          if (!decodingRef.current || busyRef.current) return;
          tick += 1;
          const cv = roi(v, frameRef.current, canvasRef.current, tick % 2 === 0);
          if (!cv) return;
          busyRef.current = true;
          try {
            const r = readerRef.current?.decodeFromCanvas(cv);
            if (r) onCodeRef.current?.(clean(r.getText()));
          } catch {
            /* nothing readable this frame */
          } finally {
            busyRef.current = false;
          }
        }, 110);
      } catch (e) {
        if (cancelled) return;
        setState((s) => ({
          ...s,
          error:
            e?.name === "NotAllowedError"
              ? "Camera permission denied. Allow camera access and try again."
              : e?.name === "NotFoundError"
                ? "No camera found on this device."
                : "Couldn't start the camera. Make sure the page is on https.",
        }));
      }
    })();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      try {
        streamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {}
      streamRef.current = null;
      readerRef.current = null;
    };
  }, [on]);

  const toggleTorch = async () => {
    try {
      const track = streamRef.current?.getVideoTracks?.()[0];
      if (!track) return;
      const next = !state.torch;
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setState((s) => ({ ...s, torch: next }));
    } catch {}
  };
  return [{ videoRef, frameRef, canvasRef }, { ...state, toggleTorch }];
}

export default function ScanOrders({
  orders = [], defaultsOf, estimateWeight, kindOf, coverOf, onSave, onLabels, labelCount = 0,
}) {
  const [withTrk, setWithTrk] = useState(() => {
    try {
      return localStorage.getItem(TRK_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [log, setLog] = useState(() => {
    try {
      const l = JSON.parse(sessionStorage.getItem(LOG_KEY) || "[]");
      return Array.isArray(l) ? l : [];
    } catch {
      return [];
    }
  });
  const [session, setSession] = useState(false);
  const [mode, setMode] = useState("order"); // order | tracking | parcel
  const [cur, setCur] = useState(null);
  const [f, setF] = useState({ t: "", w: "", l: "", b: "", h: "" });
  const [packed, setPacked] = useState({}); // book index → ticked
  const [flash, setFlash] = useState(null); // { kind: ok|bad, text, at }
  const [trkWarn, setTrkWarn] = useState("");
  const [typeTrk, setTypeTrk] = useState(false);
  // On-screen zoom for the tracking step (2x by default on iPhones).
  const [trkZoom, setTrkZoom] = useState(IS_IOS ? 2 : 1);
  const ignoreRef = useRef({ code: "", until: 0 }); // the label still in view right after a read
  const wRef = useRef(null);
  const reScanRef = useRef(false); // tracking re-scan from the parcel form: keep what's typed

  const toggleTrk = (on) => {
    setWithTrk(on);
    try {
      localStorage.setItem(TRK_KEY, on ? "1" : "0");
    } catch {}
  };
  const pushLog = (e) =>
    setLog((l) => {
      const n = [e, ...l.filter((x) => x.oid !== e.oid)].slice(0, 80);
      try {
        sessionStorage.setItem(LOG_KEY, JSON.stringify(n));
      } catch {}
      return n;
    });
  const say = (kind, text) => setFlash({ kind, text, at: Date.now() });
  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(t);
  }, [flash]);

  const toParcel = (order, t = "") => {
    const d = defaultsOf(order);
    setF({ t: t || d.t || "", w: d.d.w || "", l: d.d.l || "22", b: d.d.b || "16", h: d.d.h || "2" });
    setPacked({});
    setMode("parcel");
  };

  const onCode = (code) => {
    if (!code) return;
    const ig = ignoreRef.current;
    if (code === ig.code && Date.now() < ig.until) return;
    ignoreRef.current = { code, until: Date.now() + 2500 }; // don't re-read the same label at once
    if (mode === "order") {
      const order = findOrderByCode(orders, code);
      if (!order) {
        cue.error();
        say("bad", TRK_RE.test(code) ? "That's a tracking barcode. Scan the order barcode first." : `No order is exactly ${code}.`);
        return;
      }
      cue.order();
      setCur(order);
      setTrkWarn("");
      setTypeTrk(false);
      if (withTrk) {
        say("ok", `#${last4(order["Order ID"])} ${order["Customer Name"] || ""} · now the tracking barcode`);
        setMode("tracking");
      } else toParcel(order);
      return;
    }
    if (mode === "tracking" && cur) {
      if (code === clean(cur["Order ID"])) return; // this parcel's own order label: keep waiting
      if (findOrderByCode(orders, code)) {
        cue.error();
        say("bad", "That's another order's barcode. Scan the India Post one.");
        return;
      }
      cue.tracking();
      setTrkWarn(TRK_RE.test(code) ? "" : `${code} doesn't look like an India Post number (e.g. EE123456789IN). Check it.`);
      // Back from the parcel form to re-scan: keep what was typed there.
      if (reScanRef.current) {
        reScanRef.current = false;
        setF((x) => ({ ...x, t: code }));
        setMode("parcel");
        return;
      }
      toParcel(cur, code);
    }
  };

  const [camRefs, cam] = useScanCamera({ on: session, decoding: session && mode !== "parcel", onCode });
  // The session is portalled to <body> (the console's containers trap fixed
  // children under the header / shipment bar). Lock page scroll meanwhile.
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (!session) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [session]);
  const { videoRef, frameRef, canvasRef } = camRefs;

  const startSession = () => {
    setDark(!!document.querySelector(".my-orders-page.mo-dark"));
    setCur(null);
    setMode("order");
    setFlash(null);
    setSession(true);
  };
  const endSession = () => {
    setSession(false);
    setCur(null);
    setMode("order");
  };
  const nextParcel = () => {
    setCur(null);
    setTrkWarn("");
    setMode("order");
  };

  const save = () => {
    if (!cur) return;
    const v = { t: clean(f.t), w: digits(f.w), l: digits(f.l), b: digits(f.b), h: digits(f.h) };
    if (!v.w && !v.t) {
      cue.error();
      wRef.current?.focus();
      return;
    }
    onSave(cur, v);
    pushLog({ oid: cur["Order ID"], name: cur["Customer Name"] || "", t: v.t, w: v.w, at: Date.now() });
    cue.saved();
    say("ok", `#${last4(cur["Order ID"])} saved · scan the next order`);
    ignoreRef.current = { code: clean(cur["Order ID"]), until: Date.now() + 4000 };
    nextParcel();
  };

  // Weight chips: the estimate, the last saved, and the most used today.
  const weightChips = useMemo(() => {
    if (!cur) return [];
    const out = [];
    const est = Number(estimateWeight(cur)) || 0;
    if (est) out.push({ w: String(est), label: `~${est} g`, hint: "estimate" });
    const lastW = log.find((x) => x.w)?.w;
    if (lastW && lastW !== String(est)) out.push({ w: lastW, label: `${lastW} g`, hint: "last" });
    const freq = {};
    log.forEach((x) => {
      if (x.w) freq[x.w] = (freq[x.w] || 0) + 1;
    });
    Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .map(([w]) => w)
      .filter((w) => !out.some((c) => c.w === w))
      .slice(0, 3)
      .forEach((w) => out.push({ w, label: `${w} g`, hint: "often" }));
    return out.slice(0, 5);
  }, [cur, log, estimateWeight]);

  const seen = cur ? log.find((x) => x.oid === cur["Order ID"]) : null;
  const kind = cur ? kindOf(cur, f.w, f.t) : null;
  const books = cur ? cur.parsedBooks || [] : [];
  const nBooks = books.reduce((n, b) => n + (Number(b.quantity) || 1), 0);
  const tickN = books.filter((_, i) => packed[i]).length;
  const status = cur ? String(cur["Order Status"] || cur.status || "") : "";
  const badStatus = /cancel|reject|deliver|return|refund/i.test(status);
  const today = useMemo(() => {
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    return log.filter((x) => x.at >= t0.getTime());
  }, [log]);

  return (
    <div className="so-page">
      <section className="so-hero">
        <button type="button" className="so-go" onClick={startSession}>
          <span className="so-go-ic"><ScanLine size={30} /></span>
          <b>{today.length ? "Start scanning again" : "Start scanning"}</b>
          <small>The camera stays on: order → {withTrk ? "tracking → " : ""}weight → next</small>
        </button>
        <label className="so-check">
          <input type="checkbox" checked={withTrk} onChange={(e) => toggleTrk(e.target.checked)} />
          <span>
            <b>Also scan tracking IDs</b>
            <small>After each order, scan the India Post barcode on the same parcel</small>
          </span>
        </label>
      </section>

      {onLabels && (
        <button type="button" className="so-labels" onClick={onLabels}>
          <Printer size={17} />
          <span>
            <b>Labels with barcode</b>
            <small>{labelCount ? `${labelCount} in the dispatch queue · black & white PDF` : "Add orders to the dispatch queue first"}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      )}

      <section className="so-log">
        <h3>
          <Timer size={15} /> Scanned today <em>{today.length}</em>
        </h3>
        {today.length ? (
          <ul>
            {today.map((x) => (
              <li key={x.oid}>
                <span className="so-log-id">#{last4(x.oid)}</span>
                <span className="so-log-main">
                  <b>{x.name || x.oid}</b>
                  <small>{[x.w && `${x.w} g`, x.t].filter(Boolean).join(" · ") || "Saved"}</small>
                </span>
                <span className="so-log-at">{timeOf(x.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="so-empty">Nothing yet. Saved parcels show here and wait in the bar below until you push them.</p>
        )}
      </section>

      {/* ── Scan session: camera on top the whole time, step panel below ── */}
      {session && typeof document !== "undefined" && createPortal(
        <div className={`my-orders-page mo-glass so-portal${dark ? " mo-dark" : ""}`}>
        <div className={`so-sess m-${mode}`} role="dialog" aria-modal="true" aria-label="Scan orders">
          <div className="so-cam">
            <video
              ref={videoRef}
              playsInline
              muted
              style={mode === "tracking" && trkZoom > 1 ? { transform: `scale(${trkZoom})` } : undefined}
            />
            <canvas ref={canvasRef} hidden />
            <div ref={frameRef} className={`so-frame${flash?.kind === "ok" ? " ok" : flash?.kind === "bad" ? " bad" : ""}`} aria-hidden="true">
              {mode !== "parcel" && <span className="so-laser" />}
            </div>
            <div className="so-cam-top">
              <span className="so-cam-step">
                {mode === "order" ? "Scan order barcode" : mode === "tracking" ? "Scan tracking barcode" : cur ? `Packing #${last4(cur["Order ID"])}` : "Packing"}
                <span className="so-steps" aria-hidden="true">
                  {[
                    ["order", "Order"],
                    ...(withTrk ? [["tracking", "Tracking"]] : []),
                    ["parcel", "Pack"],
                  ].map(([k, l], i, arr) => {
                    const at = arr.findIndex(([x]) => x === mode);
                    return (
                      <i key={k} className={i < at ? "done" : i === at ? "on" : ""}>
                        {i < at ? <Check size={10} strokeWidth={3} /> : null}
                        {l}
                      </i>
                    );
                  })}
                </span>
              </span>
              <span className="so-cam-n">{today.length} today</span>
              {mode === "tracking" && cam.ready && (
                <button
                  type="button"
                  className={`so-cam-btn so-zoom${trkZoom > 1 ? " on" : ""}`}
                  onClick={() => setTrkZoom((z) => (z > 1 ? 1 : 2))}
                  aria-label={trkZoom > 1 ? "Zoom out" : "Zoom in"}
                >
                  {trkZoom > 1 ? "2×" : "1×"}
                </button>
              )}
              {cam.canTorch && (
                <button type="button" className={`so-cam-btn${cam.torch ? " on" : ""}`} onClick={cam.toggleTorch} aria-label="Flashlight">
                  <Zap size={17} />
                </button>
              )}
              <button type="button" className="so-cam-btn" onClick={endSession} aria-label="Stop scanning">
                <X size={18} />
              </button>
            </div>
            {!cam.ready && !cam.error && (
              <div className="so-cam-load" role="status">
                <span className="so-spin" aria-hidden="true" />
                <b>Starting camera…</b>
                <small>Allow camera access if your phone asks</small>
              </div>
            )}
            {cam.error && <p className="so-cam-msg bad">{cam.error}</p>}
            <AnimatePresence>
              {flash && (
                <motion.p
                  key={flash.at}
                  className={`so-flash ${flash.kind}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {flash.kind === "ok" ? <Check size={15} /> : <AlertTriangle size={15} />} {flash.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          <div className="so-panel">
            {mode === "order" && (
              <div className="so-step">
                <b>Point at the order barcode on the label</b>
                <small>It must match the full order ID.{withTrk ? " Then scan the tracking barcode." : ""}</small>
              </div>
            )}

            {mode === "tracking" && cur && (
              <div className="so-step">
                <div className="so-cur">
                  <span className="so-sh-l4">#{last4(cur["Order ID"])}</span>
                  <span className="so-sh-who">
                    <b>{cur["Customer Name"] || "Customer"}</b>
                    <small>{[cur["City"], `${nBooks} book${nBooks === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</small>
                  </span>
                </div>
                <b>Now the India Post tracking barcode</b>
                <small>Hold the phone about 20 cm away, so the barcode is sharp and fills the box.</small>
                <div className="so-step-acts">
                  <button type="button" className="so-btn" onClick={() => { setTypeTrk(true); if (reScanRef.current) { reScanRef.current = false; setMode("parcel"); } else toParcel(cur); }}>
                    <Keyboard size={15} /> Type it
                  </button>
                  <button type="button" className="so-btn" onClick={() => { if (reScanRef.current) { reScanRef.current = false; setMode("parcel"); } else toParcel(cur); }}>
                    <SkipForward size={15} /> No tracking yet
                  </button>
                  <button type="button" className="so-btn ghost" onClick={nextParcel}>Wrong order</button>
                </div>
              </div>
            )}

            {mode === "parcel" && cur && (
              <div
                className="so-form"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    save();
                  }
                }}
              >
                <div className="so-cur">
                  <span className="so-sh-l4">#{last4(cur["Order ID"])}</span>
                  <span className="so-sh-who">
                    <b>{cur["Customer Name"] || "Customer"}</b>
                    <small>{[cur["City"], status].filter(Boolean).join(" · ")}</small>
                  </span>
                  <button type="button" className="so-x" onClick={nextParcel} aria-label="Skip this order">
                    <X size={18} />
                  </button>
                </div>
                {badStatus && <p className="so-alert warn"><AlertTriangle size={14} /> <span>This order is <b>{status}</b>. Check before packing.</span></p>}
                {seen && <p className="so-alert warn"><AlertTriangle size={14} /> <span>Already saved at {timeOf(seen.at)}{seen.t ? ` with ${seen.t}` : ""}. Saving again replaces it.</span></p>}
                {trkWarn && <p className="so-alert warn"><AlertTriangle size={14} /> <span>{trkWarn}</span></p>}

                {/* Pack check: tap each book as it goes in */}
                {books.length > 0 && (
                  <div className="so-pack">
                    <div className="so-pack-h">
                      <b>Pack check · tap each book as it goes in</b>
                      <em className={tickN === books.length ? "done" : ""}>{tickN}/{books.length}</em>
                    </div>
                    <div className="so-covers">
                      {books.map((b, i) => {
                        const img = coverOf?.(b.name);
                        const on = !!packed[i];
                        return (
                          <button key={i} type="button" className={`so-cover${on ? " on" : ""}`} aria-pressed={on} onClick={() => setPacked((p) => ({ ...p, [i]: !p[i] }))}>
                            <span className="so-cover-img">
                              {img ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={img} alt="" />
                              ) : (
                                <span className="so-cover-ph">{b.name}</span>
                              )}
                              {Number(b.quantity) > 1 && <i className="so-cover-q">×{b.quantity}</i>}
                              <span className="so-cover-tick"><Check size={22} strokeWidth={3} /></span>
                            </span>
                            <small>{b.name}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="so-row">
                  <label className={`so-f so-w${digits(f.w) ? "" : " need"}`}>
                    <span>Weight</span>
                    <span className="so-box">
                      <input ref={wRef} inputMode="numeric" value={f.w} placeholder="grams" onChange={(e) => setF((x) => ({ ...x, w: digits(e.target.value) }))} />
                      <em>g</em>
                    </span>
                  </label>
                  <label className="so-f so-s">
                    <span>Size · cm</span>
                    <span className="so-box">
                      {["l", "b", "h"].map((k, i) => (
                        <span key={k} className="so-dim">
                          {i > 0 && <i>×</i>}
                          <input inputMode="numeric" aria-label={["Length", "Breadth", "Height"][i]} value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: digits(e.target.value) }))} />
                        </span>
                      ))}
                    </span>
                  </label>
                </div>
                {weightChips.length > 0 && (
                  <div className="so-chips" role="group" aria-label="Quick weight">
                    {weightChips.map((c) => (
                      <button key={c.w + c.hint} type="button" className={f.w === c.w ? "on" : ""} onClick={() => setF((x) => ({ ...x, w: c.w }))}>
                        {c.label} <em>{c.hint}</em>
                      </button>
                    ))}
                  </div>
                )}
                <label className="so-f">
                  <span>Tracking ID</span>
                  <span className="so-box">
                    <input
                      autoFocus={typeTrk}
                      value={f.t}
                      placeholder={withTrk ? "Scan with the button, or type" : "Type if you have it"}
                      autoCapitalize="characters"
                      onChange={(e) => setF((x) => ({ ...x, t: clean(e.target.value) }))}
                    />
                    <button
                      type="button"
                      aria-label="Scan tracking barcode"
                      onClick={() => {
                        reScanRef.current = true;
                        setMode("tracking");
                      }}
                    >
                      <ScanLine size={16} />
                    </button>
                  </span>
                </label>
                {kind && (
                  <p className={`so-kind ${kind.k}`}>
                    {kind.k === "speed" ? <Truck size={14} /> : <Package size={14} />}
                    <b>{kind.k === "speed" ? "Speed Post" : "Contractual"}</b> <em>{kind.why}</em>
                  </p>
                )}
                <div className="so-sh-foot">
                  {books.length > 0 && tickN < books.length && (
                    <p className="so-foot-warn">
                      <AlertTriangle size={13} /> {books.length - tickN} book{books.length - tickN === 1 ? "" : "s"} not ticked in the pack check
                    </p>
                  )}
                  <button type="button" className="so-btn" onClick={nextParcel}>Skip</button>
                  <button type="button" className="so-btn primary" onClick={save} disabled={!digits(f.w) && !f.t.trim()}>
                    <Check size={17} /> Save &amp; scan next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
