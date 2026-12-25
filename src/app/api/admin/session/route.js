// Admin sign-in. GET → { ok } · POST { code, remember } → cookie · DELETE → sign out.
import { adminConfigured, codeMatches, isAdmin, sessionCookie, clearCookie } from "@/lib/adminAuth";
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(request) {
  return Response.json({ ok: isAdmin(request) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request) {
  // Already signed in (merchant links ask on every order): no try counted.
  const signedIn = isAdmin(request);
  if (!signedIn) {
    const rl = rateLimit(`admin-login:${clientIp(request)}`, { limit: 8, windowMs: 10 * 60000 });
    if (!rl.allowed) return tooMany(rl.retryAfter);
  }
  if (!adminConfigured()) {
    console.error("[admin] ADMIN_CODE is missing (or under 8 characters) on this host");
    return Response.json({ ok: false, error: "not-configured" }, { status: 503 });
  }
  const body = await request.json().catch(() => ({}));
  if (!codeMatches(body?.code)) return Response.json({ ok: false, error: "wrong-code" }, { status: 403 });
  if (signedIn && body?.remember !== true) return Response.json({ ok: true }); // keep the longer sign-in
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(body?.remember === true) } });
}

export async function DELETE() {
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearCookie() } });
}
