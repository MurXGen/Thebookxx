// Netlify scheduled function — every half hour from 4:30 AM to midnight IST: the Reading
// Tracker's daily reminder, for readers who picked that time.
// Calls /api/push/daily?slot=reading with PUSH_CRON_SECRET. Published deploys only.

export default async () => {
  const base = process.env.URL || "https://www.thebookx.in";
  const secret = process.env.PUSH_CRON_SECRET || "";
  if (!secret) return new Response("PUSH_CRON_SECRET missing", { status: 500 });
  const res = await fetch(`${base}/api/push/daily?slot=reading`, {
    method: "POST",
    headers: { "x-cron-secret": secret },
  });
  const text = await res.text();
  console.log("push-reading", res.status, text.slice(0, 300));
  return new Response(text, { status: res.status });
};

export const config = { schedule: "0,30 0-18,23 * * *" };
