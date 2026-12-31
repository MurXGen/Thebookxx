// Vehicle sounds for the order page, made in the browser (no sound files).
// Loaded only when the browser allows sound; it fades in over about 3 seconds.

// Two seconds of soft noise that loops without a click.
function noise(ctx, tint) {
  const n = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let low = 0;
  for (let i = 0; i < n; i += 1) {
    const w = Math.random() * 2 - 1;
    low += (w - low) * tint;
    d[i] = low;
  }
  const fade = Math.floor(ctx.sampleRate * 0.1);
  for (let i = 0; i < fade; i += 1) {
    const k = i / fade;
    d[i] = d[i] * k + d[n - fade + i] * (1 - k);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopEnd = (n - fade) / ctx.sampleRate;
  return src;
}

const LOUD = 0.36; // gentle: it plays without being asked
const LOUD_FAST = 0.55;

// kind: "truck" | "train" | "fly". Returns { rush, inside, hush, horn, stop }.
// ctx is passed in by the caller (made inside the tap, as phones require).
export function startVehicle(ctx, kind, { inside = false } = {}) {
  const out = ctx.createGain();
  const muffle = ctx.createBiquadFilter();
  muffle.type = "lowpass";
  const door = ctx.createGain(); // shut while the scene is out of sight
  muffle.connect(out).connect(door).connect(ctx.destination);
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.setTargetAtTime(LOUD, ctx.currentTime, 0.9);
  const live = [];
  const speed = []; // [param, normal, fast]
  const to = (node, gain) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    node.connect(g).connect(muffle);
    return g;
  };
  const filter = (type, f, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const run = (n) => {
    n.start();
    live.push(n);
    return n;
  };
  const osc = (type, f, fast) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    speed.push([o.frequency, f, fast]);
    return run(o);
  };
  let clack = 0;
  let pace = 1;

  if (kind === "truck") {
    // A diesel engine: a low tone that throbs, with road noise under it
    const engine = filter("lowpass", 260, 1.2);
    osc("sawtooth", 47, 74).connect(engine);
    osc("sawtooth", 70.8, 111).connect(engine);
    const g = to(engine, 0.34);
    const depth = ctx.createGain();
    depth.gain.value = 0.1;
    osc("sine", 11.7, 18).connect(depth).connect(g.gain);
    const road = filter("bandpass", 420, 0.5);
    run(noise(ctx, 0.25)).connect(road);
    to(road, 0.55);
  } else if (kind === "train") {
    // Rolling rumble, and wheels over the rail joints: ta-tak … ta-tak
    const roll = filter("lowpass", 240);
    run(noise(ctx, 0.12)).connect(roll);
    to(roll, 1.5);
    const air = filter("bandpass", 900, 0.4);
    run(noise(ctx, 0.4)).connect(air);
    to(air, 0.12);
    const hit = (at, f, v) => {
      const src = noise(ctx, 0.6);
      const b = filter("bandpass", f, 3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(v, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
      src.connect(b).connect(g).connect(muffle);
      src.start(at);
      src.stop(at + 0.13);
    };
    let next = ctx.currentTime + 0.3;
    const tick = () => {
      while (next < ctx.currentTime + 0.5) {
        hit(next, 330, 1.5);
        hit(next + 0.13 / pace, 260, 1.2);
        next += 0.92 / pace;
      }
    };
    clack = setInterval(tick, 200);
    if (ctx.startRendering) for (let i = 0; i < 8; i += 1) { hit(next, 330, 1.5); hit(next + 0.13, 260, 1.2); next += 0.92; }
  } else {
    // Jet: wide roar with a thin turbine note
    const roar = filter("lowpass", 520);
    speed.push([roar.frequency, 520, 950]);
    run(noise(ctx, 0.3)).connect(roar);
    to(roar, 0.95);
    to(osc("sine", 1180, 1500), 0.012);
    to(osc("triangle", 92, 118), 0.1);
  }

  const glide = (param, v, t = 0.35) => param.setTargetAtTime(v, ctx.currentTime, t);
  const api = {
    rush(on) {
      pace = on ? 1.7 : 1;
      speed.forEach(([p, a, b]) => glide(p, on ? b : a));
      glide(out.gain, on ? LOUD_FAST : LOUD);
    },
    hush(on) {
      glide(door.gain, on ? 0 : 1, on ? 0.15 : 0.5);
    },
    inside(on) {
      glide(muffle.frequency, on ? 420 : 9000, 0.12);
    },
    // A short toot: two notes for the truck, a longer chord for the train
    horn() {
      if (kind === "fly") return;
      const at = ctx.currentTime;
      const len = kind === "train" ? 0.9 : 0.32;
      (kind === "train" ? [277, 349, 415] : [392, 494]).forEach((f) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const b = filter("lowpass", 1500);
        o.type = "sawtooth";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(0.09, at + 0.03);
        g.gain.setValueAtTime(0.09, at + len);
        g.gain.exponentialRampToValueAtTime(0.0001, at + len + 0.18);
        o.connect(b).connect(g).connect(out);
        o.start(at);
        o.stop(at + len + 0.2);
      });
    },
    stop() {
      clearInterval(clack);
      glide(out.gain, 0, 0.12);
      setTimeout(() => {
        live.forEach((n) => n.stop());
        out.disconnect();
      }, 550);
    },
  };
  muffle.frequency.value = inside ? 420 : 9000;
  return api;
}
