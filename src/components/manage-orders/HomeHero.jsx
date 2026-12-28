"use client";

// First thing on each Home tab. Phones get one big number to switch or swipe
// through; computers get the same numbers side by side.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "framer-motion";

// A hero number that counts to its new value when live data changes (a new
// sale), with a short "+N" bubble. Text values (book names) just swap.
export function LiveNum({ text }) {
  const m = /^([^\d]*?)([\d,]+(?:\.\d+)?)(.*)$/.exec(String(text));
  const target = m ? parseFloat(m[2].replace(/,/g, "")) : null;
  const dec = m && m[2].includes(".") ? 1 : 0;
  const [anim, setAnim] = useState(null); // value while counting, else null
  const [bump, setBump] = useState(null);
  const prev = useRef(target);
  const prefix = m?.[1] || "";
  useEffect(() => {
    const from = prev.current;
    prev.current = target;
    if (target == null || from == null || from === target) return undefined;
    const diff = target - from;
    const raf = requestAnimationFrame(() =>
      setBump({ id: Date.now(), up: diff > 0, txt: `${diff > 0 ? "+" : "−"}${prefix.includes("₹") ? "₹" : ""}${Math.abs(diff).toLocaleString("en-IN", { maximumFractionDigits: dec })}` }),
    );
    const c = animate(from, target, {
      duration: 1.2,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setAnim(v),
      onComplete: () => setAnim(null),
    });
    const t = setTimeout(() => setBump(null), 2600);
    return () => {
      cancelAnimationFrame(raf);
      c.stop();
      clearTimeout(t);
    };
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m) return text;
  const n = anim == null ? target : anim;
  return (
    <span className={`live-num${bump ? (bump.up ? " is-up" : " is-down") : ""}`}>
      {m[1]}
      {n.toLocaleString("en-IN", { minimumFractionDigits: dec, maximumFractionDigits: dec })}
      {m[3]}
      <AnimatePresence>
        {bump && (
          <motion.em
            key={bump.id}
            className={`live-bump ${bump.up ? "up" : "down"}`}
            initial={{ opacity: 0, y: 8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            {bump.txt}
          </motion.em>
        )}
      </AnimatePresence>
    </span>
  );
}

export function TabHero({ kicker, range, items, label }) {
  const [i, setI] = useState(0);
  const list = items.filter(Boolean);
  if (!list.length) return null;
  const m = list[Math.min(i, list.length - 1)];
  const step = (d) => setI((x) => (x + d + list.length) % list.length);
  return (
    <>
      <section className="mh-hero tab-hero" aria-label={label || kicker}>
        <div className="mh-hero-in">
          <p className="mh-greet">{kicker}</p>
          <p className="mh-range">{range}</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={m.label}
              className="mh-num"
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.35}
              onDragEnd={(e, info) => {
                if (info.offset.x < -40) step(1);
                else if (info.offset.x > 40) step(-1);
              }}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className={`mh-big${m.text ? " is-text" : ""}`}>
                {m.text ? m.value : <LiveNum text={m.value} />}
                {m.unit && <span> {m.unit}</span>}
              </p>
              {m.sub && <p className="mh-sub">{m.sub}</p>}
              {m.delta && <p className={`tab-hero-delta ${m.delta.tone}`}>{m.delta.text}</p>}
            </motion.div>
          </AnimatePresence>
          <div className="mh-pills" role="tablist" aria-label="Metric">
            {list.map((x, j) => (
              <button key={x.label} type="button" role="tab" aria-selected={j === i} className={`mh-pill${j === i ? " on" : ""}`} onClick={() => setI(j)}>
                {j === i && (
                  <motion.span layoutId={`th-pill-${kicker}`} className="mh-pill-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
                )}
                <span>{x.label}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
      <dl className="hm-stats" aria-label={label || kicker}>
        {list.map((x) => (
          <div key={x.label}>
            <dt>{x.label}</dt>
            <dd className={x.text ? "is-text" : ""} title={x.text ? x.value : undefined}>
              {x.value}
              {x.unit && !x.text ? <small> {x.unit}</small> : null}
            </dd>
            {x.sub && <p>{x.sub}</p>}
            {x.delta && <p className={`hm-delta ${x.delta.tone}`}>{x.delta.text}</p>}
          </div>
        ))}
      </dl>
    </>
  );
}
