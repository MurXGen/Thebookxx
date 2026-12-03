"use client";

// Admin alerts on this device: new orders to confirm and team notes to
// review. Turned on from Settings → Preferences. While the console is open
// (also in a background tab) it checks the sheet and shows a system
// notification; tapping it opens that order / the notes page.

const ON_KEY = "mo_notify_on";
const SEEN_ORDERS_KEY = "mo_notify_seen_orders";
const SEEN_NOTES_KEY = "mo_notify_seen_notes";
const REMIND_KEY = "mo_notify_notes_remind_at";

export const NOTES_REMIND_MS = 4 * 3600 * 1000; // open-notes reminder cadence

export function notifySupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notifyPermission() {
  return notifySupported() ? Notification.permission : "unsupported";
}

export function isNotifyOn() {
  try {
    return notifyPermission() === "granted" && localStorage.getItem(ON_KEY) === "1";
  } catch {
    return false;
  }
}

export function setNotifyOff() {
  try {
    localStorage.setItem(ON_KEY, "0");
  } catch {}
}

async function swRegistration() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) reg = await navigator.serviceWorker.register("/service-worker.js");
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((r) => setTimeout(() => r(reg), 3000)),
    ]);
  } catch {
    return null;
  }
}

// Must be called from a tap. → "granted" | "denied" | "default" | "unsupported"
export async function enableNotify() {
  if (!notifySupported()) return "unsupported";
  let perm = Notification.permission;
  if (perm === "default") {
    try {
      perm = await Notification.requestPermission();
    } catch {
      perm = Notification.permission;
    }
  }
  if (perm !== "granted") return perm;
  try {
    localStorage.setItem(ON_KEY, "1");
  } catch {}
  await showAdminNotification({
    title: "Notifications are on",
    body: "You'll get an alert for each new order and for team notes to review.",
    tag: "mo-notify-on",
  });
  return "granted";
}

// onOpen(url) handles the tap in-page (no reload) when the page can.
export async function showAdminNotification({ title, body, url, tag }, onOpen) {
  if (notifyPermission() !== "granted") return false;
  const opts = {
    body: body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: tag || undefined,
    renotify: !!tag,
    data: { url: url || window.location.pathname, urls: {} },
  };
  // Desktop browsers: a page notification, so the tap can open the order
  // without reloading the console.
  try {
    const n = new Notification(title, opts);
    n.onclick = () => {
      try {
        window.focus();
      } catch {}
      n.close();
      if (url) onOpen ? onOpen(url) : (window.location.href = url);
    };
    return true;
  } catch {
    // Android Chrome only allows notifications through the service worker;
    // its notificationclick handler opens data.url.
  }
  const reg = await swRegistration();
  if (!reg?.showNotification) return false;
  try {
    await reg.showNotification(title, opts);
    return true;
  } catch {
    return false;
  }
}

const readSet = (k) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "null");
    return Array.isArray(v) ? new Set(v.map(String)) : null;
  } catch {
    return null;
  }
};
const writeSet = (k, set) => {
  try {
    localStorage.setItem(k, JSON.stringify([...set].slice(-3000)));
  } catch {}
};

// Returns the items not seen before and records all as seen. The first call
// on a device only sets the baseline (nothing is reported).
function diffSeen(key, ids) {
  const seen = readSet(key);
  const now = ids.map(String).filter(Boolean);
  if (!seen) {
    writeSet(key, new Set(now));
    return [];
  }
  const fresh = now.filter((id) => !seen.has(id));
  if (fresh.length) {
    fresh.forEach((id) => seen.add(id));
    writeSet(key, seen);
  }
  return fresh;
}

export const newOrderIds = (ids) => diffSeen(SEEN_ORDERS_KEY, ids);
export const newNoteIds = (ids) => diffSeen(SEEN_NOTES_KEY, ids);

export function notesReminderDue() {
  try {
    const at = Number(localStorage.getItem(REMIND_KEY) || 0);
    return Date.now() - at >= NOTES_REMIND_MS;
  } catch {
    return false;
  }
}
export function markNotesReminded() {
  try {
    localStorage.setItem(REMIND_KEY, String(Date.now()));
  } catch {}
}
