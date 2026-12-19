"use client";
// People go straight on to the store page; link-preview bots (which don't run
// scripts) read the card from the page's metadata instead.
import { useEffect } from "react";

export default function GoRedirect({ to }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return (
    <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24, fontFamily: "inherit", color: "#57534e" }}>
      <p style={{ textAlign: "center", margin: 0 }}>
        Opening TheBookX…
        <br />
        <a href={to} style={{ color: "#ea580c", fontWeight: 600 }}>Tap here if it doesn&apos;t open</a>
      </p>
    </main>
  );
}
