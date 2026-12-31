"use client";
// Top of the order page: a full-width evening scene for where the parcel is,
// the one answer people open the page for ("2–4 days"), and a glass card with
// the route and the five steps. Pictures and clips: public/order (3D, made in
// order-render; one phone cut and one wide cut of each).
import "./OrderHero.styles.css";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Clock3, House, Package, Plane, TrainFront, Truck, Volume2, VolumeX, X } from "lucide-react";

const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
const PHONE = "(max-width: 599px)";
const watch = (q) => [
  (fn) => {
    const m = window.matchMedia(q);
    m.addEventListener("change", fn);
    return () => m.removeEventListener("change", fn);
  },
  () => window.matchMedia(q).matches,
  () => null, // not known while the page is built on the server
];
const usePhone = () => useSyncExternalStore(...PHONE_Q);
const useCalm = () => useSyncExternalStore(...CALM_Q);
const PHONE_Q = watch(PHONE);
const CALM_Q = watch("(prefers-reduced-motion: reduce)");

// A picture in the cut that fits the screen; only that one is downloaded.
const Pic = ({ file, single, onLoad, ...rest }) => (
  <picture {...rest}>
    {!single && <source media={PHONE} srcSet={`/order/${file}-phone.webp`} />}
    <img src={single ? `/order/${file}.webp` : `/order/${file}-wide.webp`} alt="" onLoad={onLoad} />
  </picture>
);

// The moving view. Its first frame shows at once, the clip fades in over it.
function Clip({ name, fast }) {
  const phone = usePhone();
  const calm = useCalm();
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [seen, setSeen] = useState(false); // the first frame has loaded: fade in from the clouds
  const still = phone === null || calm || (typeof navigator !== "undefined" && navigator.connection?.saveData);
  const src = still ? null : `/order/${name}-${phone ? "phone" : "wide"}.mp4`;

  // Rest while it is off the screen
  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.05 });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = fast ? 2.2 : 1;
  }, [fast, on, src]);

  return (
    <div className={`oh-world oh-clip${seen ? " seen" : ""}`}>
      <Pic file={name} onLoad={() => setSeen(true)} />
      {src && <video key={src} ref={ref} className={on ? "on" : ""} src={src} muted loop playsInline autoPlay preload="auto" disablePictureInPicture onPlaying={() => setOn(true)} />}
    </div>
  );
}

// Dusk sky with clouds drifting by: shown while the order loads, and under
// every moving scene until its first frame is in.
const Sky = () => (
  <div className="oh-stage oh-sky" aria-hidden="true">
    {["d", "e", "f", "g"].map((k) => <Pic key={k} single file="cloud" className={`oh-cloud ${k}`} />)}
  </div>
);

const Bone = ({ w, h }) => <i className="oh-bone" style={{ width: w, height: h }} />;

export function OrderHeroLoading() {
  return (
    <section className="od-hero" role="status" aria-busy="true" aria-label="Loading your order">
      <Sky />
      <span className="oh-shade" aria-hidden="true" />
      <div className="oh-in" aria-hidden="true">
        <div className="oh-top oh-bones">
          <Bone w={104} h={32} />
          <Bone w={128} h={18} />
          <Bone w={208} h={56} />
          <Bone w={168} h={18} />
        </div>
        <div className="oh-glass oh-bones">
          <div className="oh-bone-row"><Bone w={92} h={22} /><Bone w={76} h={22} /></div>
          <div className="oh-bone-row"><Bone w={112} h={14} /><Bone w={64} h={14} /></div>
          <div className="oh-bone-row oh-bone-dots">{[0, 1, 2, 3, 4].map((k) => <Bone key={k} w={24} h={24} />)}</div>
          <Bone w="100%" h={12} />
        </div>
      </div>
    </section>
  );
}

// Fine dust floating through the lamp light in the still scenes. Slow, each
// speck on its own path; it rests while off the screen or in a hidden tab.
function Dust() {
  const calm = useCalm();
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!ctx) return undefined;
    let W = 0;
    let H = 0;
    let raf = 0;
    let last = 0;
    let t = Math.random() * 100;
    const rnd = (a, b) => a + Math.random() * (b - a);
    // near specks are bigger, softer and quicker than the far ones
    const specks = Array.from({ length: c.clientWidth < 600 ? 72 : 120 }, () => {
      const z = Math.random() ** 2.2;
      return { x: Math.random(), y: Math.random(), z, r: 0.7 + z * 2.6, vx: -rnd(3, 7) * (0.5 + z), vy: -rnd(0.6, 3) * (0.5 + z), sway: rnd(4, 14), sp: rnd(0.12, 0.34), ph: rnd(0, 6.28), tw: rnd(0.25, 0.7), a: rnd(0.55, 1) * (1 - z * 0.4) };
    });
    // one soft round speck, drawn once and reused
    const dot = document.createElement("canvas");
    dot.width = dot.height = 32;
    const g = dot.getContext("2d");
    const q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    q.addColorStop(0, "rgba(255, 222, 176, 1)");
    q.addColorStop(0.35, "rgba(255, 200, 140, .7)");
    q.addColorStop(1, "rgba(255, 180, 110, 0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 32, 32);
    const paint = (dt) => {
      t += dt;
      ctx.clearRect(0, 0, W, H);
      for (const s of specks) {
        s.x += (s.vx * dt) / W;
        s.y += (s.vy * dt) / H;
        if (s.x < -0.05) s.x += 1.1;
        if (s.y < -0.05) s.y += 1.1;
        const x = s.x * W + Math.sin(t * s.sp + s.ph) * s.sway;
        const y = s.y * H + Math.cos(t * s.sp * 0.8 + s.ph * 1.7) * s.sway * 0.7;
        // the lamp is on the right; specks fade in and out as they turn, and at the edges
        const light = 0.45 + 0.55 * Math.min(1, Math.max(0, x / W));
        const edge = Math.min(1, (s.x + 0.05) * 9, (1.05 - s.x) * 9, (s.y + 0.05) * 9, (1.05 - s.y) * 9);
        ctx.globalAlpha = Math.max(0, s.a * light * edge * (0.68 + 0.32 * Math.sin(t * s.tw + s.ph * 3)));
        const d = s.r * 4.2;
        ctx.drawImage(dot, x - d / 2, y - d / 2, d, d);
      }
    };
    const size = () => {
      const k = Math.min(2, window.devicePixelRatio || 1);
      W = c.clientWidth;
      H = c.clientHeight;
      c.width = Math.round(W * k);
      c.height = Math.round(H * k);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      if (W && H) paint(0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    const tick = (now) => {
      if (W && H) paint(Math.min(0.05, (now - (last || now)) / 1000)); // no jump after a pause
      last = now;
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (e.isIntersecting && !calm) raf = requestAnimationFrame(tick);
    });
    io.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [calm]);
  return <canvas ref={ref} className="oh-dust" />;
}

const SpeedLines = ({ at }) => (
  <span className={`oh-fast oh-fast-${at}`}>
    {[0, 1, 2, 3, 4, 5, 6].map((k) => <i key={k} />)}
  </span>
);

// Only when the parcel is out for delivery: a map pin for home, as far away as the trip still is: small and high on the
// horizon at first, lower and bigger as the parcel gets close.
const HomePin = ({ at, home, away, Icon = House }) => (
  <div className="oh-pinned">
    <span className={`oh-pin oh-pin-${at}`}>
      <Icon size={18} strokeWidth={2.4} />
      <span>
        <b>{home}</b>
        {away && <small>{away}</small>}
      </span>
    </span>
  </div>
);

// How high the plane is: up over the first third of the trip, above the clouds
// in the middle, coming down to home over the last quarter.
const UP = 0.34;
const DOWN = 0.76;
const flightOf = (trip) => {
  if (trip < UP) return { clip: "low", alt: trip / UP, tilt: -5 };
  if (trip < DOWN) return { clip: "high", alt: 1, tilt: 9 };
  return { clip: "low", alt: Math.max(0, (0.97 - trip) / (0.97 - DOWN)), tilt: 21 };
};

function Scene({ scene, view, home, away, trip, fast, rush, long }) {
  const truck = scene === "truck";
  const fly = scene === "fly";
  const train = scene === "train";
  const flight = fly ? flightOf(trip) : null;
  const clip = truck ? view : train ? "train" : fly ? flight.clip : "";
  const vars = { "--near": trip.toFixed(3), ...(fly && { "--alt": flight.alt.toFixed(3), "--tilt": `${flight.tilt}deg` }) };
  return (
    <div className={`oh-stage oh-at-${scene}${long ? " long" : ""}`} style={vars} aria-hidden="true">
      {clip ? <Clip key={clip} name={clip} fast={rush} /> : <div className="oh-world"><Pic file={scene} /><Dust /></div>}
      {(fast || rush) && !train && view !== "in" && <SpeedLines at={scene} />}
      {clip && home && <HomePin at={scene} home={home} away={away} />}
      {fly && (
        <>
          {flight.clip === "high" && <Pic single file="cloud" className="oh-cloud b" />}
          <div className="oh-jet">
            <Pic single file="jet" />
          </div>
          {flight.clip === "high" && <Pic single file="cloud" className="oh-cloud c" />}
        </>
      )}
      {truck && view === "in" && (
        <div className="oh-room">
          <Pic file="cab" />
          <Pic file="wheel" className="oh-wheel" />
        </div>
      )}
      {train && <div className="oh-room oh-coach"><Pic file="coach" /></div>}
    </div>
  );
}

// The vehicle's sound: on by default, fading in gently. Browsers stay silent until the
// customer has touched the page once, so if it can't start now it starts at their first tap.
// The button turns it off, and that choice is remembered.
const SOUND_KEY = "tbx_order_sound";
const soundWanted = () => {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
};
const TAPS = ["pointerup", "touchend", "click", "keydown"];

function useSound(kind, inside, rush, box, ready) {
  const [want, setWant] = useState(soundWanted);
  const [on, setOn] = useState(false); // really playing
  const snd = useRef(null);
  const start = useRef(null);
  useEffect(() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!want || !ready || !AC) return undefined;
    let c = null;
    let gone = false;
    let begun = false;
    let seen = true;
    let nap = 0;
    // Fades out when the scene is scrolled away or the tab is hidden, and back in after
    const sync = () => {
      if (!begun) return;
      clearTimeout(nap);
      const hear = seen && !document.hidden;
      snd.current?.hush(!hear);
      if (hear) c.resume().catch(() => {});
      else nap = setTimeout(() => c.suspend().catch(() => {}), 700);
    };
    const deaf = () => TAPS.forEach((t) => window.removeEventListener(t, wake, true));
    const play = () => {
      if (gone || begun || c.state !== "running") return;
      begun = true;
      deaf();
      import("./vehicleSound").then(({ startVehicle }) => {
        if (gone) return;
        snd.current = startVehicle(c, kind, { inside: box.current?.dataset.view === "in" });
        setOn(true);
        sync();
      }, () => {});
    };
    function wake(e) {
      if (e?.target?.closest?.(".oh-sound")) return; // the button starts it itself
      c = c || new AC();
      c.resume().then(play, () => {});
    }
    start.current = () => wake();
    TAPS.forEach((t) => window.addEventListener(t, wake, true));
    if (navigator.userActivation?.hasBeenActive !== false) wake();
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.05 });
    if (box.current) io.observe(box.current);
    document.addEventListener("visibilitychange", sync);
    return () => {
      gone = true;
      deaf();
      clearTimeout(nap);
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      start.current = null;
      snd.current?.stop();
      snd.current = null;
      setOn(false);
      if (c) setTimeout(() => c.close().catch(() => {}), 600);
    };
  }, [want, kind, box, ready]);
  useEffect(() => { snd.current?.rush(rush); }, [rush]);
  useEffect(() => { snd.current?.inside(inside); }, [inside]);
  const toggle = () => {
    try {
      localStorage.setItem(SOUND_KEY, on ? "off" : "on");
    } catch {}
    if (!on && want) start.current?.();
    else setWant(!on);
  };
  return { on, toggle, horn: () => snd.current?.horn() };
}

// Drag to look around, press and hold to go faster, tap for the horn. The page still scrolls:
// only sideways moves are ours.
function useLook(ref, live, onTap) {
  const tap = useRef(onTap);
  useEffect(() => { tap.current = onTap; });
  const [rush, setRush] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !live) return undefined;
    let at = 0;
    let to = 0;
    let raf = 0;
    let hold = 0;
    let from = null;
    const draw = () => {
      at += (to - at) * 0.14;
      el.style.setProperty("--look", at.toFixed(4));
      raf = Math.abs(to - at) > 0.002 ? requestAnimationFrame(draw) : 0;
    };
    const go = (x) => {
      to = Math.max(-1, Math.min(1, x));
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      clearTimeout(hold);
      setRush(false);
      if (from) go(0);
      from = null;
    };
    const down = (e) => {
      if (e.button || e.target.closest("button, a")) return;
      from = { x: e.clientX, y: e.clientY, at: to, t: e.timeStamp };
      hold = setTimeout(() => setRush(true), 260);
    };
    const move = (e) => {
      if (from) go(from.at + ((from.x - e.clientX) / el.clientWidth) * (e.pointerType === "mouse" ? 2.4 : 2.8));
      else if (e.pointerType === "mouse") go((e.clientX / el.clientWidth - 0.5) * 1.1);
    };
    const leave = () => {
      stop();
      go(0);
    };
    const menu = (e) => e.pointerType === "touch" && e.preventDefault();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("contextmenu", menu);
    const up = (e) => {
      if (from && e.timeStamp - from.t < 260 && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 8) tap.current?.();
      stop();
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
    return () => {
      clearTimeout(hold);
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("contextmenu", menu);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
    };
  }, [ref, live]);
  return rush;
}

// big: [[text, small?], …], the small parts are set smaller ("2–4" days)
// tone: "" moving, "wait" something is pending, "bad" cancelled or failed
export default function OrderHero({ scene, status, badge, kicker, big, sub, from, to, home = "", fromSub, toSub, steps, reached, done, tone = "", fast, trip = 0, km = 0, ready = true }) {
  const end = steps.length - 1;
  const Now = tone === "bad" ? X : tone === "wait" ? Clock3 : scene === "fly" ? Plane : scene === "train" ? TrainFront : reached ? Truck : Package;
  const half = 50 / steps.length; // the line runs from the first dot's middle to the last's
  const box = useRef(null);
  const [view, setView] = useState("out");
  const live = scene === "truck" || scene === "train" || scene === "fly";
  const horn = useRef(null);
  const rush = useLook(box, live, () => horn.current?.());
  const sound = useSound(scene, view === "in", rush, box, live && ready);
  useEffect(() => { horn.current = sound.horn; });
  const long = big.map((b) => b[0]).join(" ").length > 7; // "Tomorrow", "19–43 hours"
  const left = km * (1 - trip);
  const away = !km ? "" : left < 3 ? "Very near" : `${(left > 100 ? Math.round(left / 10) * 10 : Math.round(left)).toLocaleString("en-IN")} km away`;
  return (
    <section ref={box} data-view={view} className={`od-hero${live ? " live" : ""}${rush ? " rush" : ""}`}>
      {live && <Sky />}
      {(ready || !live) && <Scene scene={scene} view={view} home={home} away={away} trip={trip} fast={fast} rush={rush} long={long} />}
      <span className="oh-shade" aria-hidden="true" />
      <div className="oh-in">
        <div className="oh-top">
          <div className="oh-chips">
            <span className={`oh-chip ${done ? "done" : tone}`}>
              {done ? <Check size={15} strokeWidth={3.5} aria-hidden="true" /> : <i aria-hidden="true" />}
              {status}
            </span>
          </div>
          <p className="oh-kick">
            {badge && (
              <>
                {badge} ·{" "}
              </>
            )}
            {kicker}
          </p>
          <p className={`oh-big${long ? " long" : ""}`}>
            {big.map(([text, small]) => (small ? <small key={text}> {text}</small> : <b key={text}>{text}</b>))}
          </p>
          <p className="oh-sub">{sub}</p>
          {live && home && away && <p className="oh-read">{home}: {away}</p>}
        </div>
        <div className="oh-foot">
          {live && (
            <div className="oh-tools">
              {scene === "truck" && (
                <button type="button" onClick={() => setView(view === "in" ? "out" : "in")}>
                  {view === "in" ? "Outside view" : "Inside view"}
                </button>
              )}
              <button type="button" className="oh-sound" aria-pressed={sound.on} aria-label="Sound" onClick={sound.toggle}>
                {sound.on ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
              </button>
            </div>
          )}
        <div className="oh-glass">
          <div className={`oh-ends${(to || "").length > 11 ? " long" : ""}`}>
            <p>
              <b>{from}</b>
              <span>{fromSub}</span>
            </p>
            <p>
              <b>{to}</b>
              <span>{toSub}</span>
            </p>
          </div>
          <div className="oh-line">
            <span className="oh-track" style={{ left: `${half}%`, right: `${half}%` }}>
              <i style={{ width: `${(reached / end) * 100}%` }} />
            </span>
            <ol aria-label="Order progress" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
              {steps.map((label, k) => (
                <li key={label} className={`${k <= reached ? "on" : ""}${k === reached ? " now" : ""}`} aria-current={k === reached ? "step" : undefined}>
                  <span className="oh-dot">
                    {k === reached && !done ? <Now size={16} aria-hidden="true" /> : k <= reached ? <Check size={13} strokeWidth={4} aria-hidden="true" /> : null}
                  </span>
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
