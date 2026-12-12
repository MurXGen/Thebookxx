// Shared UPI-app launch helpers used by the checkout QR modal and the
// order-page "Pay online" QR. Tapping an app copies our real UPI ID and opens
// that app; if it isn't installed we fall back to the Play Store (Android) or
// App Store (iOS), and on desktop we open the store page in a new tab.

export const UPI_APPS = [
  {
    key: "paytm",
    label: "Paytm",
    pkg: "net.one97.paytm",
    ios: "paytmmp://",
    storeIos: "https://apps.apple.com/in/app/id473941634",
  },
  {
    key: "phonepe",
    label: "PhonePe",
    pkg: "com.phonepe.app",
    ios: "phonepe://",
    storeIos: "https://apps.apple.com/in/app/id1170055821",
  },
  {
    key: "gpay",
    label: "Google Pay",
    pkg: "com.google.android.apps.nbu.paisa.user",
    ios: "gpay://",
    storeIos: "https://apps.apple.com/in/app/id1193357041",
  },
  {
    key: "bhim",
    label: "BHIM",
    pkg: "in.org.npci.upiapp",
    ios: "bhim://",
    storeIos: "https://apps.apple.com/in/app/id1200315258",
    more: true,
  },
  {
    key: "cred",
    label: "CRED",
    pkg: "com.dreamplug.androidapp",
    ios: "credpay://",
    storeIos: "https://apps.apple.com/in/app/id1428580080",
    more: true,
  },
];

// Copy the UPI ID to the clipboard (no app launch).
export function copyUpiId(upiId) {
  if (typeof navigator === "undefined") return;
  try {
    navigator.clipboard?.writeText(String(upiId || ""));
  } catch {}
}

// Ask the browser for notification permission (once, inside a tap) so the
// "UPI ID copied" reminder can show while they're in their UPI app. Called when
// the ID is copied at checkout, before the app opens: a prompt raised as the
// app launches gets dismissed. Silently does nothing on browsers without it
// (e.g. iPhone Safari outside the installed app) or once they've answered.
export function askNotifyPermission() {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    const r = Notification.requestPermission();
    if (r && r.catch) r.catch(() => {});
  } catch {}
}

// Map a human label ("Paytm" / "PhonePe" / "Google Pay" / "GPay") to its meta.
export function upiAppByName(name) {
  const n = String(name || "").toLowerCase();
  if (n.includes("paytm")) return UPI_APPS[0];
  if (n.includes("phonepe") || n.includes("phone pe")) return UPI_APPS[1];
  if (n.includes("google") || n.includes("gpay") || n.includes("g pay"))
    return UPI_APPS[2];
  if (n.includes("bhim")) return UPI_APPS[3];
  if (n.includes("cred")) return UPI_APPS[4];
  return null; // "Other UPI apps" / unknown → no specific app
}

// Draw and auto-download a clean, branded UPI QR card (like real UPI apps) so
// the shopper can scan it from their gallery after switching to a UPI app.
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Result of the last QR download attempt: "pending" | "ok" | "failed".
// Browsers can't tell us if the shopper cancelled a save dialog, only whether
// the file was produced and handed to the browser.
let qrResult = "pending";
export const lastQrResult = () => qrResult;
function reportQr(ok) {
  qrResult = ok ? "ok" : "failed";
  try {
    window.dispatchEvent(new CustomEvent("tbx:qr-download", { detail: { ok } }));
  } catch {
    /* ignore */
  }
}

export function downloadUpiQr({
  amount = 0,
  upiId = "",
  payeeName = "TheBookX",
  advance = false,
  qrSrc = "/books/uskillbook.png",
} = {}) {
  if (typeof document === "undefined") return;

  const render = (img) => {
    const S = 2; // 2x for a crisp export
    const W = 560;
    const H = 720;
    const c = document.createElement("canvas");
    c.width = W * S;
    c.height = H * S;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(S, S);

    // Card background + subtle border
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#e9eaee";
    ctx.lineWidth = 2;
    roundRect(ctx, 6, 6, W - 12, H - 12, 26);
    ctx.stroke();

    // Dark header ("PAYING TO / TheBookX" + amount)
    ctx.save();
    roundRect(ctx, 30, 30, W - 60, 92, 16);
    ctx.clip();
    ctx.fillStyle = "#0e1013";
    ctx.fillRect(30, 30, W - 60, 92);
    ctx.restore();

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "600 12px Poppins, system-ui, sans-serif";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("PAYING TO", 50, 62);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 24px Poppins, system-ui, sans-serif";
    ctx.fillText(payeeName, 50, 96);

    ctx.textAlign = "right";
    ctx.fillStyle = "#34d399";
    ctx.font = "800 26px Poppins, system-ui, sans-serif";
    ctx.fillText(`₹${amount}`, W - 50, 82);
    if (advance) {
      ctx.fillStyle = "#fb8500";
      ctx.font = "700 11px Poppins, system-ui, sans-serif";
      ctx.fillText("ADVANCE", W - 50, 102);
    }
    ctx.textAlign = "left";

    // "Scan & pay"
    ctx.fillStyle = "#6b7280";
    ctx.font = "600 14px Poppins, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Scan & pay with any UPI app", W / 2, 160);

    // QR
    const qr = 320;
    const qx = (W - qr) / 2;
    const qy = 188;
    // white frame
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#f0f1f4";
    roundRect(ctx, qx - 14, qy - 14, qr + 28, qr + 28, 18);
    ctx.fill();
    ctx.stroke();
    try {
      ctx.drawImage(img, qx, qy, qr, qr);
    } catch {}

    // UPI id
    ctx.fillStyle = "#111827";
    ctx.font = "600 15px Poppins, system-ui, sans-serif";
    ctx.fillText(upiId, W / 2, qy + qr + 54);

    // Footer brand line
    ctx.fillStyle = "#9ca3af";
    ctx.font = "700 13px Poppins, system-ui, sans-serif";
    ctx.fillText("BHIM  ·  UPI  ·  GPay  ·  PhonePe  ·  Paytm", W / 2, H - 70);
    ctx.fillStyle = "#c2410c";
    ctx.font = "800 16px Poppins, system-ui, sans-serif";
    ctx.fillText("TheBookX", W / 2, H - 40);
    ctx.textAlign = "left";

    c.toBlob((blob) => {
      if (!blob) return reportQr(false);
      try {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "thebookx-upi-qr.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        reportQr(true);
      } catch {
        reportQr(false);
      }
    }, "image/png");
  };

  qrResult = "pending";
  const img = new Image();
  img.onload = () => {
    try {
      render(img);
    } catch {
      reportQr(false);
    }
  };
  img.onerror = () => {
    // Fallback: just download the raw QR asset.
    try {
      const a = document.createElement("a");
      a.href = qrSrc;
      a.download = "thebookx-upi-qr.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      reportQr(true);
    } catch {
      reportQr(false);
    }
  };
  img.src = qrSrc;
}

// Name the shopper will see in their UPI app for our UPI ID.
export const UPI_PAYEE_NAMES = "Uskillbook or Murthy";

// A phone notification shown as the UPI app opens, so the shopper sees the
// copied UPI ID, the name to expect and the exact amount while in that app.
// Only when notifications are already allowed (asking here would stop the
// app from opening).
export function notifyUpiPay() {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted" || !navigator.serviceWorker) return;
    // Use the site worker if it's set up; register it if notifications were
    // allowed some other way (e.g. Chrome settings) so this still shows.
    navigator.serviceWorker
      .getRegistration()
      .then((r) => r || navigator.serviceWorker.register("/service-worker.js"))
      .then(() => navigator.serviceWorker.ready)
      .then((reg) =>
        // Plain order wording only: no "Pay ₹…", amount or UPI ID, which
        // Chrome's on-device check flags as "Possible spam".
        reg.showNotification("Your TheBookX order", {
          body: `UPI ID copied. Paste it in your UPI app, it shows as ${UPI_PAYEE_NAMES}. Tap here to return to your order.`,
          icon: "/icon-black-192.png",
          badge: "/icon-black-192.png",
          tag: "tbx-upi-pay",
          renotify: true,
          data: { url: window.location.href, focusOnly: true },
        }),
      )
      .catch(() => {});
  } catch {}
}

// Copy the UPI ID, then open the app (with store fallback). Returns true if a
// specific app was launched, false when only the id was copied (generic).
export function launchUpiApp(app, upiId, amount = 0) {
  if (typeof window === "undefined") return false;
  try {
    navigator.clipboard?.writeText(String(upiId || ""));
  } catch {}
  notifyUpiPay(upiId, amount);

  if (!app) return false; // generic "Other UPI apps" — id copied, nothing to open

  const UA = navigator.userAgent || "";
  const isAndroid = /android/i.test(UA);
  const isIOS = /iphone|ipad|ipod/i.test(UA);
  const play = `https://play.google.com/store/apps/details?id=${app.pkg}`;

  try {
    if (isAndroid) {
      // Opens the app, or the Play Store if it isn't installed.
      window.location.assign(
        `intent://#Intent;package=${app.pkg};S.browser_fallback_url=${encodeURIComponent(
          play,
        )};end`,
      );
    } else if (isIOS) {
      // Try the app scheme; if nothing takes over, send them to the App Store.
      const started = Date.now();
      setTimeout(() => {
        if (!document.hidden && Date.now() - started < 1600) {
          window.location.assign(app.storeIos);
        }
      }, 1200);
      window.location.assign(app.ios);
    } else {
      // Desktop — no app to open; show the store page instead.
      window.open(play, "_blank", "noopener,noreferrer");
    }
  } catch {}
  return true;
}
