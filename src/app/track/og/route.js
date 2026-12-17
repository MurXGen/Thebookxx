// Share picture for tracking links: "Your order has reached <place>".
import { ImageResponse } from "next/og";
import { readPlaceParams } from "@/lib/parcelPlace";

const SMALL = {
  booked: "Your order is at",
  left: "Your order has left",
  transit: "Your order has reached",
  out: "Out for delivery from",
  hold: "Your order is waiting at",
  delivered: "Your order was delivered in",
};
const POS = { booked: 0, left: 12, transit: 50, out: 82, hold: 82, delivered: 100 };

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  const p = readPlaceParams((k) => q.get(k));
  const [name, ...rest] = p ? p.at.split(",") : ["Where's my parcel?"];
  const state = rest.join(",").trim();
  const pos = p ? POS[p.kind] : 50;
  const mumbai = /^mumbai$/i.test(name.trim());
  const x = mumbai && p?.kind !== "left" ? 0 : pos;
  const when = p?.when
    ? new Date(p.when).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
    : "";
  const end = { display: "flex", position: "absolute", top: -11, width: 34, height: 34, borderRadius: 17, border: "6px solid #fff7ed" };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#fff7ed", color: "#1c1917" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34 }}>
          <b>TheBookX</b>
          <span style={{ color: "#78716c" }}>{when || "Order tracking"}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 44, color: "#57534e" }}>{p ? SMALL[p.kind] : "Order tracking"}</span>
          <span style={{ fontSize: name.length > 22 ? 76 : name.length > 14 ? 96 : 124, fontWeight: 700, lineHeight: 1.1, letterSpacing: -2 }}>{name.trim()}</span>
          {state ? <span style={{ fontSize: 44, color: "#57534e", marginTop: 8 }}>{state}</span> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", position: "relative", height: 12, borderRadius: 6, background: "#e7e5e4" }}>
            <div style={{ display: "flex", width: `${x}%`, height: 12, borderRadius: 6, background: "#ea580c" }} />
            <div style={{ ...end, left: 0, background: "#ea580c" }} />
            <div style={{ ...end, right: 0, background: x === 100 ? "#ea580c" : "#a8a29e" }} />
            {x > 0 && x < 100 ? (
              <div style={{ display: "flex", position: "absolute", left: `${x}%`, top: -24, marginLeft: -30, width: 60, height: 60, borderRadius: 30, background: "#ea580c", border: "8px solid #fff7ed", boxShadow: "0 4px 16px rgba(0,0,0,.25)" }} />
            ) : null}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 30, fontSize: 32, color: "#57534e" }}>
            <span>Mumbai</span>
            <span>You</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } },
  );
}
