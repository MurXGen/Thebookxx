// Netlify scheduled function — 2:00 PM IST every day: the latest open order, "Track your order" → the order page.
// Calls /api/push/daily?slot=orders with PUSH_CRON_SECRET. Published deploys only.

export default async () => {
  const base = process.env.URL || "https://www.thebookx.in";
  const secret = process.env.PUSH_CRON_SECRET || "";
  if (!secret) return new Response("PUSH_CRON_SECRET missing", { status: 500 });
  const res = await fetch(`${base}/api/push/daily?slot=orders`, {
    method: "POST",
    headers: { "x-cron-secret": secret },
  });
  const text = await res.text();
  console.log("push-orders", res.status, text.slice(0, 300));
  return new Response(text, { status: res.status });
};

// 08:30 UTC = 2:00 PM IST.
export const config = { schedule: "30 8 * * *" };
