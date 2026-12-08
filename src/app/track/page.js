// tracking.thebookx.in → /track?id=<Order ID> (host rewrite in next.config).
// Served by the Vercel (admin) build only; the store build 404s it.
import { Suspense } from "react";
import { notFound } from "next/navigation";
import TrackClient from "./TrackClient";
import "./track.css";

export const metadata = {
  title: "Track your order · TheBookX",
  description: "See where your TheBookX parcel is on its way from Mumbai.",
  robots: { index: false, follow: false },
};

export default function TrackPage() {
  if (process.env.NODE_ENV === "production" && process.env.SITE_ROLE !== "admin") notFound();
  return (
    <Suspense fallback={null}>
      <TrackClient />
    </Suspense>
  );
}
