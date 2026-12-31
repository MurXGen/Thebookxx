"use client";
import "./NewYear.styles.css";
import { useEffect, useRef, useState } from "react";

const MIDNIGHT = Date.parse("2027-01-01T00:00:00+05:30");
const two = (n) => String(n).padStart(2, "0");
const DAY = 86400;

// The time left in words: days, then hours and minutes, then minutes and seconds
function left(s) {
  if (s > DAY) return `${Math.ceil(s / DAY)} days`;
  if (s >= 3600) return `${Math.floor(s / 3600)} h ${two(Math.floor((s % 3600) / 60))} min`;
  if (s > 60) return `${Math.floor(s / 60)} min ${two(s % 60)} sec`;
  return `${s} sec`;
}
// The clock in the banner: hours, minutes, seconds
const parts = (s) => [
  ...(s >= DAY ? [[Math.floor(s / DAY), "d"]] : []),
  [two(Math.floor((s % DAY) / 3600)), "h"],
  [two(Math.floor((s % 3600) / 60)), "m"],
  [two(s % 60), "s"],
];
// How much of 2026 is crossed out: up to the middle of the 6, and through the
// rest of it during the last day
const cutAt = (s) => (s <= 0 ? 1 : 0.97 - 0.13 * Math.min(1, s / DAY));

// Until the last minute: 2026 being crossed out, 2027 waiting at the edge, and
// a quiet line with the time (s is null until it may show).
function Crossing({ s, cut }) {
  return (
    <div className={`ny-in ny-cross${s ? " on" : ""}`}>
      <div className="ny-sky" aria-hidden="true">
        <span className="ny-sun" />
      </div>
      <div className="ny-say">
        <p>
          <b>2026 is nearly done</b>
          {s ? (
            <span className="ny-time" key="time">
              2027 in{" "}
              <em>
                {parts(s).map(([n, u]) => (
                  <i key={u}>{n}<small>{u}</small></i>
                ))}
              </em>
            </span>
          ) : (
            <span className="ny-time" key="first">
              2027 in <em>{["h", "m", "s"].map((u) => <i key={u}>--<small>{u}</small></i>)}</em>
            </span>
          )}
        </p>
      </div>
      <div className="ny-stage" aria-hidden="true">
        <span className="ny-wait">2027</span>
        <span className="ny-cut" style={{ "--cut": cut }}>
          2026
        </span>
      </div>
    </div>
  );
}

// The last 60 seconds, big. Three, two, one: one slam each.
function Seconds({ s }) {
  const step = s > 10 ? "" : s > 3 ? " ten" : " three";
  return (
    <div className={`ny-in ny-count${step}`} style={{ "--n": s }}>
      <div className="ny-sky" aria-hidden="true">
        <span className="ny-sun" />
      </div>
      <div className="ny-say">
        <p>
          <b>{step ? "Count with us" : "Get ready"}</b>
          <span>{step ? "Louder!" : "The last minute of 2026."}</span>
        </p>
      </div>
      <div className="ny-stage" aria-hidden="true">
        {s <= 3 && <span className="ny-ring" key={`r${s}`} />}
        <div className="ny-units">
          {[...String(s)].map((d, i, all) => (
            // A new key replays the drop, so only the digit that changed moves
            <i key={`${all.length - i}${d}`}>{d}</i>
          ))}
        </div>
      </div>
    </div>
  );
}

// After midnight, until the scene is here (or if it can't load)
const Still = () => (
  <div className="ny-in">
    <div className="ny-sky" aria-hidden="true">
      <span className="ny-sun" />
    </div>
    <div className="ny-say">
      <p>
        <b>Happy New Year</b>
        <span>New chapter, new books.</span>
      </p>
    </div>
    <div className="ny-stage" aria-hidden="true">
      <div className="ny-units">2027</div>
    </div>
  </div>
);

const WAIT = 1500; // after midnight: the page loads in peace, then the scene plays
const loadScene = () => import("./NewYearScene");
const buzz = (p) => {
  try {
    navigator.vibrate?.(p);
  } catch {}
};

// The New Year banner on the homepage, at the very top: 2026 being crossed out
// with the time left to midnight (India time), then the last minute, 3-2-1, the
// blast, and from then on the 2027 scene. before: was it still 2026 when the server made the page?
export default function NewYear({ before = true }) {
  const box = useRef(null);
  // s: seconds left, null while the first look stands
  const [now, setNow] = useState({ s: null, cut: 0, over: !before, boom: false, run: 0 });
  const [Scene, setScene] = useState(null);

  useEffect(() => {
    // On this computer only: /?ny=75 starts the countdown 75 seconds before
    // midnight, without the wait. /?ny=0 shows it after midnight.
    const test = process.env.NODE_ENV !== "production" ? new URLSearchParams(location.search).get("ny") : null;
    const end = test ? Date.now() + Number(test) * 1000 : MIDNIGHT;
    let timer;
    let last = null;
    let asked = false;
    const fetchScene = () => {
      if (asked) return;
      asked = true;
      loadScene()
        .then((m) => setScene(() => m.default))
        .catch(() => (asked = false)); // no signal: "Happy New Year 2027" stands still
    };
    const tick = () => {
      clearTimeout(timer);
      const ms = end - Date.now();
      const s = Math.max(0, Math.ceil(ms / 1000));
      if (s <= 300) fetchScene();
      // Watched the last seconds? Then blast. Opened later: the usual scene.
      const boom = s === 0 && last !== null && last <= 3 && !document.hidden;
      last = s;
      setNow((v) => (v.s === s ? v : { ...v, s, cut: cutAt(s), over: s === 0, boom }));
      if (s > 0) timer = setTimeout(tick, (ms % 1000 || 1000) + 8);
    };
    const back = () => !document.hidden && last && tick();
    document.addEventListener("visibilitychange", back);
    const rest = end - Date.now();
    // The line starts crossing 2026 out as soon as the page is ready
    const first = requestAnimationFrame(() => setNow((v) => ({ ...v, over: rest <= 0, cut: cutAt(rest / 1000) })));
    // The countdown starts at once
    const wait = test || rest > 0 ? 0 : Math.max(0, WAIT - performance.now());
    timer = setTimeout(tick, wait);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(first);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const { s, cut, over, boom, run } = now;

  useEffect(() => {
    if (!boom) return;
    const el = box.current;
    const r = el.querySelector(".ny-stage").getBoundingClientRect();
    if (r.bottom < 0) return; // scrolled past it: leave the page alone
    let stop;
    let gone = false;
    buzz([90, 50, 90, 50, 260]);
    if (matchMedia("(prefers-reduced-motion: no-preference)").matches)
      el.nextElementSibling?.animate(
        [0, -9, 8, -6, 4, -2, 0].map((y, i) => ({ transform: y ? `translate(${i % 2 ? 4 : -4}px, ${y}px)` : "none" })),
        { duration: 620, easing: "ease-out" },
      );
    loadScene()
      .then((m) => {
        if (!gone) stop = m.nyBlast({ x: r.left + r.width / 2, y: Math.min(r.top + r.height / 2, innerHeight * 0.55) }); // y: still in sight when the banner is further down
      })
      .catch(() => {});
    return () => {
      gone = true;
      stop?.();
    };
  }, [boom, run]);

  useEffect(() => {
    if (s > 0 && s <= 3) buzz(60);
  }, [s]);

  const tap = async (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    // A key press has no position: use the middle
    const x = e.clientX || r.left + r.width / 2;
    const y = e.clientY || r.top + r.height / 2;
    const m = await loadScene().catch(() => null);
    if (!m) return;
    if (!over) return m.nyBlast({ x, y, small: true });
    setScene(() => m.default);
    setNow((v) => ({ ...v, s: 0, boom: true, run: v.run + 1 }));
  };

  return (
    <section
      ref={box}
      className={`ny${s === 0 && boom ? " boom" : ""}${s > 0 && s <= 3 ? " hot" : ""}`}
aria-label={over ? "Happy New Year 2027" : s ? `New Year countdown: 2027 in ${left(s)}` : "2026 is nearly done"}
    >
      <button type="button" className="ny-btn" onClick={tap} aria-label={over ? "Play the New Year blast" : "Throw some confetti"} data-no-busy />
      {over ? s === 0 && Scene ? <Scene key={run} /> : <Still /> : s && s <= 60 ? <Seconds s={s} /> : <Crossing s={s} cut={cut} />}
    </section>
  );
}
