"use client";
import "./NewYearScene.styles.css";
export { nyBlast } from "./nyBlast";

// Loaded only when it is about to play (see NewYear.jsx), so it costs the page
// load nothing.

// How each digit of 2026 leaves: distance, height of its arc, turns
const OLD = [["2", "78vw", "-.75em", "560deg"], ["0", "92vw", "-1.05em", "-420deg"], ["2", "70vw", "-.4em", "720deg"], ["6", "86vw", "-.9em", "380deg"]];
const COLOURS = ["var(--brand-500)", "var(--brand-900)", "var(--brand-300)", "#12855a"];
// Fixed patterns, so the server and the phone draw the same pieces
const rnd = (i, k) => (((Math.sin((i + 1) * k) * 43758.5453) % 1) + 1) % 1;
const piece = (i, x, up, down) => ({
  width: 7 + Math.round(rnd(i, 3.1) * 4),
  height: i % 3 ? 13 : 8,
  borderRadius: i % 3 ? 2 : "50%",
  background: COLOURS[(i >> 1) % 4],
  "--x": `${x.toFixed(1)}em`,
  "--up": `${up.toFixed(1)}em`,
  "--down": `${down.toFixed(1)}em`,
  "--r": `${Math.round((rnd(i, 5.3) - 0.5) * 1400)}deg`,
  "--late": `${Math.round(rnd(i, 9.7) * 160)}ms`,
});
// The landing: two poppers, one at each side of 2027
const CONFETTI = Array.from({ length: 52 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  return { left: side < 0 ? "0%" : "100%", ...piece(i, side * (rnd(i, 12.9) * 17 - 3), -3 - rnd(i, 78.2) * 9, 5 + rnd(i, 37.7) * 9) };
});
// The kick: a blast that follows 2026 out
const BLAST = Array.from({ length: 30 }, (_, i) => piece(i, rnd(i, 12.9) * 24 - 3, -1.5 - rnd(i, 78.2) * 7, 3 + rnd(i, 37.7) * 6));

// Fireworks: place in the stripe, size, start, colour
const SKY = [
  ["11%", "38%", 1.15, 0, "var(--brand-500)"],
  ["89%", "34%", 1.25, 0.28, "#12855a"],
  ["18%", "68%", 0.85, 0.75, "var(--brand-900)"],
  ["82%", "70%", 0.9, 1.05, "var(--brand-500)"],
  ["4%", "78%", 0.8, 1.45, "#12855a"],
  ["96%", "80%", 0.85, 1.7, "var(--brand-900)"],
];
const RAYS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const at = (d) => [Math.cos(a) * d, Math.sin(a) * d].map((n) => +n.toFixed(1));
  const far = i % 2 ? 36 : 45;
  return { a: at(11), b: at(far), dot: at(far + 5) };
});
const Firework = ({ x, y, size, at, colour }) => (
  <span className="ny-fw" style={{ left: x, top: y, color: colour, "--s": size, "--at": `${at}s` }}>
    <i />
    <svg viewBox="-52 -52 104 104">
      {RAYS.map((l, i) => (
        <g key={i}>
          <line x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]} pathLength="1" />
          <circle cx={l.dot[0]} cy={l.dot[1]} r={i % 2 ? 2.4 : 3.2} />
        </g>
      ))}
    </svg>
  </span>
);

const BANG = "M50 2 58 32 84 14 68 42 98 50 68 58 84 86 58 68 50 98 42 68 16 86 32 58 2 50 32 42 16 14 42 32Z";
// A string of crackers on the floor, going off from 2027 outwards
const CRACKERS = Array.from({ length: 14 }, (_, i) => {
  const k = i >> 1;
  return { left: `calc(50% ${i % 2 ? "+" : "-"} (1.5em + ${(k * 0.27).toFixed(2)}em))`, "--k": k, "--s": (0.7 + rnd(i, 4.4) * 0.6).toFixed(2), color: COLOURS[[0, 3, 1][k % 3]] };
});

const Lines = ({ className }) => (
  <svg className={className} viewBox="0 0 34 60" fill="none">
    <path d="M10 14 30 4" />
    <path d="M4 31h24" />
    <path d="M10 47 30 57" />
  </svg>
);

// 2027 itself. On arrival it runs in, its 7 kicks 2026 out and it lands to
// fireworks; at midnight and on a tap (class "boom") it slams straight in.
export default function NewYearScene() {
  return (
    <div className="ny-in">
      <div className="ny-sky" aria-hidden="true">
        <span className="ny-sun" />
        {SKY.map(([x, y, size, at, colour]) => (
          <Firework key={x} x={x} y={y} size={size} at={at} colour={colour} />
        ))}
      </div>
      <div className="ny-say">
        <p className="ny-bye" aria-hidden="true">
          <b>Bye bye, 2026</b>
          <span>Thanks for all the stories.</span>
        </p>
        <p className="ny-hi">
          <b>Happy New Year</b>
          <span>New chapter, new books.</span>
        </p>
      </div>
      <div className="ny-stage" aria-hidden="true">
        <div className="ny-old">
          {OLD.map(([d, x, h, r], i) => (
            <i key={i} style={{ "--x": x, "--h": h, "--r": r }}>
              <b>{d}</b>
            </i>
          ))}
        </div>
        <div className="ny-new">
          {["2", "0", "2", "7"].map((d, i) => (
            <i key={i} style={{ "--i": 3 - i }}>
              <b>{d}</b>
            </i>
          ))}
          <Lines className="ny-ln l" />
          <Lines className="ny-ln r" />
          <span className="ny-pop">
            {CONFETTI.map((s, i) => (
              <i key={i} style={s} />
            ))}
          </span>
        </div>
        <span className="ny-ring" />
        <svg className="ny-hit" viewBox="0 0 100 100">
          <path d={BANG} />
        </svg>
        <span className="ny-pop ny-blast">
          {BLAST.map((c, i) => (
            <i key={i} style={c} />
          ))}
        </span>
        {CRACKERS.map((c, i) => (
          <svg key={i} className="ny-crk" viewBox="0 0 100 100" style={c}>
            <path d={BANG} />
          </svg>
        ))}
      </div>
    </div>
  );
}
