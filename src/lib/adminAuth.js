// SERVER-ONLY admin sign-in. Never import from a client component.
//
// The code lives only in the env var ADMIN_CODE (Vercel for Manage Orders,
// Netlify for the merchant links on the store, .env.local on this computer).
// A correct code gets a signed, httpOnly cookie that page scripts can't read;
// every admin action checks that cookie here. Changing ADMIN_CODE signs every
// device out. No code set (or a short one) = nobody gets in.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

const COOKIE = "tbx_admin";
const MIN_LEN = 8;
const DAY = 86400;
const SESSION_S = DAY / 2; // 12 hours
const REMEMBER_S = 30 * DAY;

const secret = () => {
  const c = String(process.env.ADMIN_CODE || "").trim();
  return c.length >= MIN_LEN ? c : "";
};
export const adminConfigured = () => !!secret();

const same = (a, b) => {
  const h = (v) => createHash("sha256").update(String(v)).digest();
  return timingSafeEqual(h(a), h(b));
};
const sign = (exp) => createHmac("sha256", secret()).update(`tbx-admin|${exp}`).digest("base64url");

export const codeMatches = (code) => {
  const s = secret();
  return !!s && same(String(code || "").trim(), s);
};

export function isAdmin(request) {
  if (!secret()) return false;
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)tbx_admin=(\d{10,12})\.([\w-]{20,})/);
  if (!m || Number(m[1]) * 1000 < Date.now()) return false;
  return same(m[2], sign(m[1]));
}

const cookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${
    process.env.NODE_ENV === "production" ? "; Secure" : ""
  }`;
export function sessionCookie(remember) {
  const life = remember ? REMEMBER_S : SESSION_S;
  const exp = Math.floor(Date.now() / 1000) + life;
  return cookie(`${exp}.${sign(exp)}`, life);
}
export const clearCookie = () => cookie("", 0);

export const denyAdmin = () =>
  Response.json({ ok: false, success: false, error: "unauthorized" }, { status: 401 });
