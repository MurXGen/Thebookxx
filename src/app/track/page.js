// tracking.thebookx.in → /track?id=<Order ID> (host rewrite in next.config).
// Served by the Vercel (admin) build only; the store build 404s it.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { TRACK_SITE, readPlaceParams } from "@/lib/parcelPlace";
import TrackClient from "./TrackClient";
import "./track.css";

const HEADLINE = {
  booked: (p) => `Your order is at ${p}`,
  left: (p) => `Your order has left ${p}`,
  transit: (p) => `Your order has reached ${p}`,
  out: () => "Your order is out for delivery",
  hold: (p) => `Your order is waiting at ${p}`,
  delivered: () => "Your order has been delivered",
};

// A link with a place (?at=…) gets its own title and picture when it's shared
// on WhatsApp or anywhere else.
export async function generateMetadata({ searchParams }) {
  const q = (await searchParams) || {};
  const one = (k) => (Array.isArray(q[k]) ? q[k][0] : q[k]);
  const p = readPlaceParams(one);
  const title = p ? HEADLINE[p.kind](p.at) : "Track your order · TheBookX";
  const description = p ? "Tap to see it on the map." : "See where your TheBookX parcel is on its way from Mumbai.";
  const pic = new URLSearchParams(p ? { at: p.at, ev: p.kind, ...(p.when ? { t: String(Math.round(p.when / 60000)) } : {}) } : {});
  const images = [{ url: `/track/og?${pic}`, width: 1200, height: 630, alt: title }];
  return {
    metadataBase: new URL(process.env.NODE_ENV === "production" ? TRACK_SITE : "http://localhost:3000"),
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, siteName: "TheBookX", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default function TrackPage() {
  if (process.env.NODE_ENV === "production" && process.env.SITE_ROLE !== "admin") notFound();
  return (
    <Suspense fallback={null}>
      <TrackClient />
    </Suspense>
  );
}
