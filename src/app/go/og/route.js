// Share picture for /go links, in the same style as the tracking-link card
// (src/app/track/og): cream background, TheBookX on top, one big line, and an
// orange progress bar at the bottom.
import { ImageResponse } from "next/og";

const BG = "#fff7ed";
const INK = "#1c1917";
const MUTED = "#57534e";
const SOFT = "#78716c";
const ORANGE = "#ea580c";
const TRACK = "#e7e5e4";

// Order status → where it sits on Placed → Delivered.
function stageOf(st) {
  const s = String(st || "").toLowerCase();
  if (/cancel|reject|return|rto|refund/.test(s)) return { pos: 0, label: st, stop: true };
  if (/deliver(ed)?\b/.test(s) && !/out for/.test(s)) return { pos: 100, label: "Delivered" };
  if (/out for/.test(s)) return { pos: 85, label: "Out for delivery" };
  if (/ship|transit|dispatch|booked|in post/.test(s)) return { pos: 62, label: st };
  if (/pack/.test(s)) return { pos: 38, label: "Packed" };
  if (/process|confirm|accept/.test(s)) return { pos: 18, label: "Confirmed" };
  if (/unconfirm|pending|hold/.test(s)) return { pos: 6, label: st };
  return { pos: 18, label: st || "Placed" };
}

// The built-in font has no ₹, so cards with an amount pull a Noto Sans subset
// (every character on the card) from Google Fonts; if that fails, "Rs.".
async function rupeeFont(text) {
  try {
    const chars = [...new Set(`₹${text}0123456789.,·+ `)].join("");
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400&text=${encodeURIComponent(chars)}`, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36" },
      })
    ).text();
    const url = css.match(/src:\s*url\(([^)]+)\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

const fit = (t, big = 112) => (t.length > 34 ? 60 : t.length > 24 ? 72 : t.length > 16 ? 92 : big);

function Bar({ pos, left, right, grey = false }) {
  const end = { display: "flex", position: "absolute", top: -11, width: 34, height: 34, borderRadius: 17, border: `6px solid ${BG}` };
  const fill = grey ? "#a8a29e" : ORANGE;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", position: "relative", height: 12, borderRadius: 6, background: TRACK }}>
        <div style={{ display: "flex", width: `${pos}%`, height: 12, borderRadius: 6, background: fill }} />
        <div style={{ ...end, left: 0, background: fill }} />
        <div style={{ ...end, right: 0, background: pos >= 100 ? fill : "#a8a29e" }} />
        {pos > 0 && pos < 100 ? (
          <div style={{ display: "flex", position: "absolute", left: `${pos}%`, top: -24, marginLeft: -30, width: 60, height: 60, borderRadius: 30, background: fill, border: `8px solid ${BG}`, boxShadow: "0 4px 16px rgba(0,0,0,.25)" }} />
        ) : null}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 30, fontSize: 32, color: MUTED }}>
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  );
}

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const k = q.get("k") || "p";
  const inr = (n) => `\u20b9${Number(n).toLocaleString("en-IN")}`;
  let corner = "";
  let small = "";
  let big = "";
  let sub = "";
  let bar = null;

  if (k === "o") {
    const st = stageOf(q.get("s"));
    const t = Number(q.get("t")) * 60000;
    corner = t
      ? `Ordered ${new Date(t).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" })}`
      : "Your order";
    const n = q.get("n");
    small = q.get("pay") ? "Your order is ready to pay" : `${n ? `${n}, your` : "Your"} order${q.get("s") ? ` · ${st.label}` : ""}`;
    big = (q.get("b") || "Your TheBookX order").slice(0, 60);
    const more = Number(q.get("m")) || 0;
    const a = Number(q.get("a")) || 0;
    sub = [more ? `+ ${more} more book${more === 1 ? "" : "s"}` : "", a ? inr(a) : ""].filter(Boolean).join(" · ");
    bar = st.stop ? <Bar pos={100} left="Placed" right={st.label} grey /> : <Bar pos={q.get("s") ? st.pos : 18} left="Placed" right="Delivered" />;
  } else if (k === "w") {
    const a = Number(q.get("a")) || 0;
    corner = "Wallet";
    small = a ? "Added to your wallet" : "Your TheBookX wallet";
    big = a ? inr(a) : "Your wallet";
    sub = "Use it on your next order";
    bar = <Bar pos={100} left="Added" right="Ready to use" />;
  } else if (k === "b") {
    const n = Number(q.get("n")) || 0;
    const a = Number(q.get("a")) || 0;
    corner = "Your bag";
    small = "Saved for you";
    big = n ? `${n} book${n === 1 ? "" : "s"} in your bag` : "Your bag is waiting";
    sub = a ? `${inr(a)} · checkout in under a minute` : "Checkout in under a minute";
    bar = <Bar pos={70} left="In your bag" right="Ordered" />;
  } else if (k === "s") {
    corner = "Shop";
    small = "New books are in";
    big = "Books from \u20b91";
    sub = "Cash on Delivery · Free delivery from \u20b9249";
    bar = <Bar pos={50} left="Mumbai" right="You" />;
  } else if (k === "r") {
    corner = "Reviews";
    small = "How were your books?";
    big = "Rate your order";
    sub = "Takes 30 seconds";
    bar = <Bar pos={100} left="Ordered" right="Delivered" />;
  } else {
    corner = "Your account";
    small = "Every order in one place";
    big = "Your orders";
    sub = "Track parcels, bills and wallet";
    bar = <Bar pos={50} left="Mumbai" right="You" />;
  }

  // Swap in the ₹ font only when the card shows an amount.
  const texts = [corner, small, big, sub];
  let fonts;
  if (texts.some((x) => x.includes("\u20b9"))) {
    const data = await rupeeFont(texts.join(" ") + " Placed Delivered Added Ready to use TheBookX");
    if (data) fonts = [{ name: "NotoRupee", data, weight: 400, style: "normal" }];
    else [corner, small, big, sub] = texts.map((x) => x.replace(/\u20b9/g, "Rs. "));
  }
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: BG, color: INK, fontFamily: fonts ? "NotoRupee, sans-serif" : "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34 }}>
          <b>TheBookX</b>
          <span style={{ color: SOFT }}>{corner}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 44, color: MUTED }}>{small}</span>
          <span style={{ fontSize: fit(big), fontWeight: 700, lineHeight: 1.1, letterSpacing: -2 }}>{big}</span>
          {sub ? <span style={{ fontSize: 44, color: MUTED, marginTop: 8 }}>{sub}</span> : null}
        </div>
        {bar}
      </div>
    ),
    { width: 1200, height: 630, ...(fonts ? { fonts } : {}), headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
