// "Too many tries" message, shown the moment one of our own API routes answers
// 429 (its click limit). Called from the site-wide fetch hook in ClickFeedback,
// so every button and page gets it without its own code.

import { showToast, updateToast, dismissToast } from "@/context/ToastContext";

export const LIMIT_TOAST_ID = "limit";

// Calls the shopper never asked for: being limited there needs no message.
const SILENT =
  /^\/api\/(views|utm|live-activity|live-orders|ping|abandoned-cart|timers|pincodes|push|book-visibility|order-email|app|admin)\b/;

const bodyOf = (init) => {
  try {
    return typeof init?.body === "string" ? JSON.parse(init.body) || {} : {};
  } catch {
    return {};
  }
};

function wanted(input, init, tapped) {
  let url;
  try {
    url = new URL(typeof input === "string" ? input : input?.url || String(input), location.href);
  } catch {
    return false;
  }
  if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return false;
  if (SILENT.test(url.pathname) || init?.keepalive) return false;
  // The payment screen re-checks the order by itself every few seconds.
  if (url.pathname === "/api/order" && !tapped) return false;
  // The offers list loads by itself with the page.
  if (url.pathname === "/api/coupons" && url.searchParams.get("cartValue") === "0") return false;
  const { action } = bodyOf(init);
  // A new order still goes through another way (the Google Form), so it isn't blocked.
  if (url.pathname === "/api/order-write" && action === "append") return false;
  if (url.pathname === "/api/coupons" && action === "redeem") return false;
  return true;
}

const waitText = (s) =>
  s > 90
    ? `Please try again in ${Math.ceil(s / 60)} minutes.`
    : `Please try again in ${s} second${s === 1 ? "" : "s"}.`;

let timer = null;

function start(seconds) {
  const end = Date.now() + seconds * 1000;
  clearInterval(timer);
  showToast(waitText(seconds), "warning", {
    id: LIMIT_TOAST_ID,
    title: "Too many tries",
    duration: 0,
  });
  timer = setInterval(() => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left <= 0) {
      clearInterval(timer);
      dismissToast(LIMIT_TOAST_ID);
    } else {
      updateToast(LIMIT_TOAST_ID, { message: waitText(left) });
    }
  }, 1000);
}

/** Look at a finished request; when it hit a limit, tell the shopper. */
export function noteLimit(res, input, init, tapped) {
  if (res?.status !== 429 || !wanted(input, init, tapped)) return;
  const s = Number(res.headers.get("Retry-After"));
  start(Number.isFinite(s) && s > 0 ? Math.ceil(s) : 60);
}
