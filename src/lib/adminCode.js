// Browser side of the admin sign-in. The code itself is checked on the server
// (lib/adminAuth, env var ADMIN_CODE) and never appears in the site's files.

// Kept so panels that still read it find nothing; the cookie does the work.
export const ADMIN_CODE_KEY = "admin_code";

/** → { ok } or { ok: false, message } to show the person signing in. */
export async function adminSignIn(code, remember = false) {
  try {
    const r = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: String(code || "").trim(), remember }),
    });
    if (r.ok) return { ok: true };
    if (r.status === 429) return { ok: false, message: "Too many tries. Please wait a few minutes" };
    if (r.status === 503) return { ok: false, message: "Admin code isn't set on this site yet (ADMIN_CODE)" };
    return { ok: false, message: "Incorrect code" };
  } catch {
    return { ok: false, message: "Couldn't reach the server. Try again" };
  }
}

export async function adminSignedIn() {
  const r = await fetch("/api/admin/session", { cache: "no-store" });
  return !!(await r.json()).ok;
}

export const adminSignOut = () => fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
