// Manage Orders → orders sheet. The browser used to post straight to the Apps
// Script, whose address anyone could read in the page code; it now comes here,
// and only a signed-in admin gets through. Same form fields as before.
import { isAdmin, denyAdmin } from "@/lib/adminAuth";
import { APPSCRIPT_ORDER_URL } from "@/lib/serverSheets";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ACTIONS = new Set(["append", "create", "update", "delete", "trackingbulk"]);

export async function POST(request) {
  if (!isAdmin(request)) return denyAdmin();
  const body = new URLSearchParams(await request.text());
  if (!ACTIONS.has(String(body.get("action") || "").toLowerCase()))
    return Response.json({ ok: false, error: "invalid action" }, { status: 400 });
  try {
    const res = await fetch(APPSCRIPT_ORDER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const script = await res.json().catch(() => null);
    return Response.json(script || { ok: res.ok }, { status: res.ok ? 200 : 502 });
  } catch {
    return Response.json({ ok: false, error: "sheet unreachable" }, { status: 502 });
  }
}
