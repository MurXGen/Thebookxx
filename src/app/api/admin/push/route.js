// Admin device alerts (Manage Orders → Settings → Notifications). Saves the
// device's push subscription as a row in the "Web Push" tab with a Device ID
// starting "adm_" and every customer topic off, so customer broadcasts and
// reminders never reach it. /api/admin/push-check sends to these rows.
// POST { action: "subscribe" | "off", deviceId, subscription? }  (x-admin-code)

import { isValidAdminCode } from "@/lib/adminCode";
import { pushRowAppend, pushRowUpdate, pushRowExists, PUSH_TOPIC_KEYS } from "@/lib/webPushServer";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!isValidAdminCode(request.headers.get("x-admin-code")))
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  let b;
  try {
    b = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }
  const deviceId = String(b?.deviceId || "").trim();
  if (!/^adm_[a-z0-9_-]{6,60}$/i.test(deviceId))
    return Response.json({ ok: false, error: "bad device" }, { status: 400 });

  const now = new Date().toISOString();
  if (b.action === "off") {
    const r = await pushRowUpdate(deviceId, { Status: "off", "Updated At": now });
    return Response.json({ ok: r?.success !== false });
  }
  if (b.action !== "subscribe") return Response.json({ ok: false, error: "bad action" }, { status: 400 });

  const sub = b.subscription;
  if (!sub || typeof sub !== "object" || !/^https:\/\//.test(String(sub.endpoint || "")))
    return Response.json({ ok: false, error: "bad subscription" }, { status: 400 });

  const data = {
    "Device ID": deviceId,
    Name: "Admin",
    Status: "active",
    Subscription: JSON.stringify(sub),
    "Updated At": now,
  };
  PUSH_TOPIC_KEYS.forEach((k) => (data[`Pref ${k}`] = "off"));
  const exists = await pushRowExists(deviceId);
  const r = exists ? await pushRowUpdate(deviceId, data) : await pushRowAppend({ ...data, "Created At": now });
  return Response.json({ ok: r?.success !== false });
}
