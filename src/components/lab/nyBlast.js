// The midnight blast: confetti cannons and fireworks drawn on one canvas over
// the page. Taps go straight through it and it removes itself when it's done.
const COLOURS = ["#ff8400", "#1f1408", "#ffb066", "#12855a", "#ff5a1f", "#ffc24a"];
const any = (a, b) => a + Math.random() * (b - a);
const colour = () => COLOURS[(Math.random() * COLOURS.length) | 0];
let live = null; // only one canvas at a time

/** x, y: where it starts (viewport px). small: just a handful, for a tap. */
export function nyBlast({ x, y, small = false }) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (live) {
    if (small) return live.pop(x, y);
    live.stop();
  }
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d");
  if (!c) return;
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  cv.width = W * dpr;
  cv.height = H * dpr;
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999";
  document.body.append(cv);
  c.scale(dpr, dpr);

  const power = Math.min(1.25, Math.max(0.8, H / 800));
  const paper = [], sparks = [], rockets = [];
  const fling = (n, px, py, from, to, min, max) => {
    for (let i = 0; i < n; i++) {
      const a = any(from, to), v = any(min, max) * power;
      paper.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: any(6, 11), h: any(9, 16), dot: Math.random() < 0.25, r: any(0, 6), vr: any(-9, 9), f: any(0, 6), c: colour(), t: 0, end: any(3, 5) });
    }
  };
  const burst = (px, py, size) => {
    const a = colour(), b = colour(), n = W < 700 ? 34 : 48;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2, v = (i % 2 ? any(210, 260) : any(330, 390)) * size;
      sparks.push({ x: px, y: py, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, c: i % 2 ? a : b, t: 0, end: any(0.9, 1.4) });
    }
  };
  const rocket = () => rockets.push({ x: any(W * 0.08, W * 0.92), y: H + 10, to: any(H * 0.12, H * 0.55), c: colour(), size: any(0.7, 1.15) * (W < 700 ? 0.75 : 1) });
  const cannons = (n) => {
    fling(n, -5, H * 0.92, -1.45, -0.75, 650, 1350);
    fling(n, W + 5, H * 0.92, Math.PI + 0.75, Math.PI + 1.45, 650, 1350);
  };

  const many = W < 700 ? 1 : 1.6;
  const plan = [];
  const at = (t, run) => plan.push([t, run]);
  if (small) fling(26, x, y, -2.7, -0.45, 220, 620);
  else {
    at(0, () => (fling(120 * many, x, y, 0, Math.PI * 2, 200, 1000), burst(x, y, 1.6), cannons(45 * many)));
    for (let t = 0.25; t < 4.6; t += 0.36) at(t, rocket);
    at(1.1, () => cannons(35 * many));
    at(2.4, () => cannons(35 * many));
    // the finale
    at(5, () => (cannons(50 * many), burst(W * 0.2, H * 0.3, 1.2), burst(W * 0.8, H * 0.26, 1.2)));
    at(5.25, () => burst(W * 0.5, H * 0.42, 1.7));
  }

  let clock = 0, last = performance.now(), frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    cv.remove();
    live = null;
  };
  const draw = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    clock += dt;
    while (plan.length && plan[0][0] <= clock) plan.shift()[1]();
    c.clearRect(0, 0, W, H);

    for (let i = rockets.length; i--; ) {
      const r = rockets[i];
      r.y -= H * 1.5 * dt;
      c.strokeStyle = r.c;
      c.lineWidth = 3.5;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(r.x, r.y);
      c.lineTo(r.x, r.y + 34);
      c.stroke();
      if (r.y <= r.to) {
        burst(r.x, r.y, r.size);
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length; i--; ) {
      const s = sparks[i], slow = Math.exp(-2.6 * dt);
      s.t += dt;
      if (s.t > s.end) {
        sparks.splice(i, 1);
        continue;
      }
      s.vx *= slow;
      s.vy = s.vy * slow + 130 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      c.globalAlpha = Math.min(1, (s.end - s.t) * 2.2);
      c.strokeStyle = s.c;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(s.x - s.vx * 0.075, s.y - s.vy * 0.075);
      c.stroke();
    }
    for (let i = paper.length; i--; ) {
      const p = paper[i], slow = Math.exp(-1.5 * dt);
      p.t += dt;
      if (p.t > p.end || p.y > H + 30) {
        paper.splice(i, 1);
        continue;
      }
      p.vx *= slow;
      p.vy = p.vy * slow + 620 * dt;
      p.x += (p.vx + Math.sin(p.t * 4 + p.f) * 26) * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      c.save();
      c.globalAlpha = Math.min(1, (p.end - p.t) * 2);
      c.translate(p.x, p.y);
      c.rotate(p.r);
      c.scale(1, Math.cos(p.t * 8 + p.f)); // flutter
      c.fillStyle = p.c;
      if (p.dot) {
        c.beginPath();
        c.arc(0, 0, p.w / 2, 0, 7);
        c.fill();
      } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.restore();
    }
    c.globalAlpha = 1;
    if (plan.length || paper.length || sparks.length || rockets.length) frame = requestAnimationFrame(draw);
    else stop();
  };
  live = { stop, pop: (px, py) => paper.length < 260 && fling(26, px, py, -2.7, -0.45, 220, 620) };
  frame = requestAnimationFrame(draw);
  return stop;
}
