// tracking.thebookx.in/go/… — a TheBookX preview card for every link we send
// customers, then straight on to the store page (see src/lib/goLinks.js).
// Served by the Vercel (admin) build only; the store build 404s it.
import { notFound } from "next/navigation";
import { goDestination } from "@/lib/goLinks";
import { readOrderRowById } from "@/lib/serverSheets";
import { placedFromOrderId } from "@/lib/deliveryEta";
import GoRedirect from "./GoRedirect";

const one = (v) => (Array.isArray(v) ? v[0] : v);
const first = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const books = (str) =>
  String(str || "")
    .split("\n")
    .map((l) => (l.match(/\d+\.\s([^|]+)/) || [])[1]?.trim())
    .filter(Boolean);

// Order card details, only when the phone in the link matches the order.
async function orderCard(id, p) {
  if (!/^ORD\d{6,}$/i.test(id || "") || !/^\d{10}$/.test(p || "")) return null;
  const row = await readOrderRowById(String(id).toUpperCase());
  if (!row) return null;
  const ph = String(row["Phone Number"] || "").replace(/\D/g, "").slice(-10);
  if (ph !== p) return null;
  const list = books(row["Books List"]);
  return {
    name: first(row["Customer Name"]),
    book: list[0] || "",
    more: Math.max(0, list.length - 1),
    total: Math.round(num(row["Total Amount"])),
    status: String(row["Order Status"] || "").trim(),
    when: placedFromOrderId(id),
  };
}

async function cardFor(k, id, q) {
  if (k === "o") {
    const c = await orderCard(id, one(q.p));
    const title = c
      ? `${c.name ? `${c.name}, your` : "Your"} TheBookX order${c.status ? ` · ${c.status}` : ""}`
      : "Your TheBookX order";
    const desc = c?.book
      ? `${c.book}${c.more ? ` and ${c.more} more` : ""}. Tap to see your order.`
      : "Tap to see your order, bill and tracking.";
    const og = new URLSearchParams({ k: "o" });
    if (c) {
      if (c.book) og.set("b", c.book.slice(0, 80));
      if (c.more) og.set("m", String(c.more));
      if (c.total) og.set("a", String(c.total));
      if (c.status) og.set("s", c.status);
      if (c.name) og.set("n", c.name.slice(0, 24));
      if (c.when) og.set("t", String(Math.round(c.when / 60000)));
    }
    if (one(q.pay) === "online") og.set("pay", "1");
    return { title, desc, og };
  }
  if (k === "w") {
    const a = Math.round(num(one(q.a)));
    return {
      title: a > 0 ? `₹${a.toLocaleString("en-IN")} added to your TheBookX wallet` : "Your TheBookX wallet",
      desc: "Use it on your next order. Tap to see your balance.",
      og: new URLSearchParams(a > 0 ? { k: "w", a: String(a) } : { k: "w" }),
    };
  }
  if (k === "b") {
    const n = Math.round(num(one(q.n)));
    const a = Math.round(num(one(q.a)));
    const og = new URLSearchParams({ k: "b" });
    if (n) og.set("n", String(n));
    if (a) og.set("a", String(a));
    return {
      title: n ? `${n === 1 ? "Your book is" : `Your ${n} books are`} saved in your bag` : "Your TheBookX bag is saved",
      desc: "One tap brings your bag back. Checkout takes under a minute.",
      og,
    };
  }
  if (k === "s") {
    return { title: "New books are in at TheBookX", desc: "Books from ₹1 · Cash on Delivery · Free delivery from ₹249.", og: new URLSearchParams({ k: "s" }) };
  }
  if (k === "r") {
    return { title: "How were your books?", desc: "Rate your TheBookX order. It takes 30 seconds.", og: new URLSearchParams({ k: "r" }) };
  }
  return { title: "Your TheBookX orders", desc: "Every order, your wallet and tracking in one place.", og: new URLSearchParams({ k: "p" }) };
}

export async function generateMetadata({ params, searchParams }) {
  const { k, id } = await params;
  const q = (await searchParams) || {};
  const { title, desc, og } = await cardFor(k, one(id), q);
  const images = [{ url: `/go/og?${og}`, width: 1200, height: 630, alt: title }];
  return {
    metadataBase: new URL(process.env.NODE_ENV === "production" ? "https://tracking.thebookx.in" : "http://localhost:3000"),
    title,
    description: desc,
    robots: { index: false, follow: false },
    openGraph: { title, description: desc, siteName: "TheBookX", type: "website", images },
    twitter: { card: "summary_large_image", title, description: desc, images },
  };
}

export default async function GoPage({ params, searchParams }) {
  if (process.env.NODE_ENV === "production" && process.env.SITE_ROLE !== "admin") notFound();
  const { k, id } = await params;
  if (!["o", "w", "r", "p", "b", "s"].includes(k)) notFound();
  const q = (await searchParams) || {};
  const to = goDestination(k, { id: one(id), p: one(q.p), pay: one(q.pay), shared: one(q.shared) });
  return <GoRedirect to={to} />;
}
