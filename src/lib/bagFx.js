// "Into the bag" animation: a small shopping bag pops up just above the
// WhatsApp button, the cover glides over from wherever the shopper tapped,
// drops in, and the bag slips away to the cart icon. Plain DOM + Web Animations
// (transform/opacity only). It never covers the page or takes a tap, and adds
// made in a row share one bag.

const K = 0.46; // size of the bag on screen, against its drawing (176 x 214)
const BAG_W = 176 * K;
const BAG_H = 214 * K;
const MOUTH = 72 * K; // the mouth's front edge
const MID_X = 82 * K; // centre of the mouth, where covers go in
const BOOK_W = 76 * K;
const BOOK_H = 110 * K;
const MAX_BOOKS = 3; // covers shown for a combo
const TAP_FRESH_MS = 3000;
// Pages where books are added for the shopper, or they are already in the bag.
const SKIP_PATHS = /^\/(bag|order|quick-order|p|profile|manage-orders)(\/|$)/;

const GLIDE_MS = 640;
const DROP_MS = 300;
const STAGGER_MS = 170;
const STAY_MS = 480;

let lastTap = null;
let queue = [];
let live = null; // the bag on screen, while it still accepts books

const PEEK = 40 * K; // how much of the cover shows above the bag

// Time until the bag leaves for the cart icon (0 when nothing is playing).
export function bagFxLeft() {
  if (queue.length) return (Math.min(queue.length, MAX_BOOKS) - 1) * STAGGER_MS + GLIDE_MS + DROP_MS + STAY_MS;
  return live ? Math.max(0, live.endsAt - Date.now()) : 0;
}

// Remember the last tap so we know the add came from the shopper, and where.
export function watchTaps() {
  const onClick = (e) => {
    lastTap = { el: e.target, x: e.clientX, y: e.clientY, at: Date.now() };
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}

export function bagFx(book) {
  if (typeof window === "undefined" || !book) return;
  if (!lastTap || Date.now() - lastTap.at > TAP_FRESH_MS) return;
  if (SKIP_PATHS.test(window.location.pathname)) return;
  if (!document.body.animate) return;
  // Combos add several books in one go: collect them, then play once.
  if (!queue.length) {
    setTimeout(() => {
      const list = queue;
      queue = [];
      try {
        play(list);
      } catch (_) {}
    }, 0);
  }
  if (!queue.some((b) => b.id === book.id)) queue.push(book);
}

const onScreen = (r) =>
  r.width > 20 &&
  r.height > 20 &&
  r.bottom > 0 &&
  r.right > 0 &&
  r.top < window.innerHeight &&
  r.left < window.innerWidth;

function tapPoint() {
  const { el, x, y } = lastTap;
  if (x || y) return { el, x, y };
  const r = el?.getBoundingClientRect?.(); // keyboard "click"
  return r?.width
    ? { el, x: r.left + r.width / 2, y: r.top + r.height / 2 }
    : { el, x: window.innerWidth / 2, y: window.innerHeight };
}

// The book's own cover on the page: the one on the card that was tapped, else
// the biggest one showing (book page), else the tap itself.
function startFrom(book, tap) {
  let best = null;
  let bestScore = -1;
  let card = tap.el;
  for (let i = 0; i < 7 && card && card !== document.body; i += 1) {
    if (card.querySelector?.("img")) break;
    card = card.parentElement;
  }
  if (book.image) {
    document.querySelectorAll("img").forEach((img) => {
      let src = img.currentSrc || img.src || "";
      try {
        src = decodeURIComponent(src);
      } catch (_) {}
      if (!src.includes(book.image)) return;
      const rect = img.getBoundingClientRect();
      if (!onScreen(rect)) return;
      const score = rect.width * rect.height + (card?.contains(img) ? 1e9 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { rect, src: img.currentSrc || img.src };
      }
    });
  }
  if (best) return best;
  const w = 40;
  const h = 58;
  return {
    rect: { left: tap.x - w / 2, top: tap.y - h / 2, width: w, height: h },
    src: book.image ? `/_next/image?url=${encodeURIComponent(book.image)}&w=160&q=75` : "",
  };
}

const div = (parent, css) => {
  const el = document.createElement("div");
  el.style.cssText = css;
  parent.appendChild(el);
  return el;
};

// A paper carrier seen slightly from the left: front face, folded side panel,
// dark inside, cotton rope handles. BACK is drawn behind the covers, FRONT over
// them, which is what makes a cover look like it goes *into* the bag.
const svg = (body) =>
  `<svg width="${BAG_W}" height="${BAG_H}" viewBox="0 0 176 214" fill="none" style="display:block;overflow:visible;transform-origin:${MID_X}px 96%;will-change:transform">${body}</svg>`;
// Kraft paper, flat folds, the logo as in the navbar.
const BACK = svg(`
<defs><radialGradient id="bfx-ks"><stop stop-color="#1f1206" stop-opacity=".26"/><stop offset=".6" stop-color="#1f1206" stop-opacity=".12"/><stop offset="1" stop-color="#1f1206" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="90" cy="206" rx="92" ry="10" fill="url(#bfx-ks)"/>
<path d="M14 72 44 58H160V74L128 88H14Z" fill="#9c4f00"/>
<path d="M68 62C66 8 122 8 120 62" stroke="#1f1206" stroke-width="3.4" stroke-linecap="round"/>`);
const FRONT = svg(`
<path d="M128 72 160 58V190L128 206Z" fill="#f2b677"/>
<path d="M144 65V198L128 206V72Z" fill="#e9a45c"/>
<path d="M14 72H128V206H14Z" fill="#ffd3a5"/>
<path d="M14 72H128V90H14Z" fill="#ffdfbe"/>
<circle cx="45" cy="81" r="2.8" fill="#1f1206"/><circle cx="97" cy="81" r="2.8" fill="#1f1206"/>
<path d="M45 81C41 18 101 18 97 81" stroke="#1f1206" stroke-width="3.4" stroke-linecap="round"/>
<g style="font-family:var(--lab-display),system-ui,sans-serif" font-size="19" font-weight="700" fill="#1f1206">
<text x="93" y="152" text-anchor="end" letter-spacing="-.6">TheBook</text>
<path d="M95.5 135.5 112 134.5 110.5 157 94 158Z" fill="#fb8500"/>
<text x="103" y="152" text-anchor="middle">X</text></g>`);
// Marker strokes that flick out as the cover lands
const TICKS = [
  [-104, -30, -58], [-112, 6, -84], [-88, -62, -34],
  [112, -34, 58], [120, 2, 84], [96, -66, 34],
];

function flick(bag, delay) {
  bag.ticks?.remove();
  bag.ticks = div(bag.stage, `position:absolute;left:${bag.x}px;top:${bag.top + MOUTH}px`);
  TICKS.forEach(([x, y, r]) => {
    const t = div(bag.ticks, `position:absolute;left:${x * K - 2}px;top:${y * K - 6}px;width:4px;height:12px;background:#fb8500;clip-path:polygon(0 4%,100% 0,88% 100%,8% 94%);opacity:0`);
    const at = (d, s) => `rotate(${r}deg) translateY(${d}px) scaleY(${s})`;
    t.animate(
      [
        { transform: at(7, 0.2), opacity: 0 },
        { transform: at(0, 1), opacity: 1, offset: 0.35 },
        { transform: at(-2, 1), opacity: 1, offset: 0.6 },
        { transform: at(-6, 0.2), opacity: 0 },
      ],
      { duration: 460, delay, easing: "ease-out", fill: "both" },
    );
  });
}

// Just above the WhatsApp button, or the same corner on pages without one.
function spot() {
  const wa = [...document.querySelectorAll(".hd-fabs, .pdp-dock")].map((e) => e.getBoundingClientRect()).find(onScreen);
  const right = wa ? Math.min(wa.right, window.innerWidth - 12) : window.innerWidth - 16;
  return { left: right - BAG_W - 6, top: (wa ? wa.top : window.innerHeight - 150) - BAG_H - 12 };
}

function openBag(still) {
  const root = div(
    document.body,
    "position:fixed;inset:0;z-index:2147482900;pointer-events:none;overflow:hidden;contain:strict",
  );
  root.className = "bag-fx";
  root.setAttribute("aria-hidden", "true");
  const { left, top } = spot();
  const at = `position:absolute;left:${left}px;top:${top}px;width:${BAG_W}px;height:${BAG_H}px;transform-origin:${MID_X}px 96%;will-change:transform,opacity;`;

  const stage = div(root, `position:absolute;inset:0;transform-origin:${left + MID_X}px ${top + BAG_H / 2}px;will-change:transform,opacity`);
  const back = div(stage, at);
  back.innerHTML = BACK;
  const front = div(stage, `${at}z-index:3;`);
  front.innerHTML = FRONT;

  [back, front].forEach((el) =>
    el.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(22px) scale(.8)" },
            { opacity: 1, offset: 0.45 },
            { opacity: 1, transform: "none" },
          ],
      { duration: still ? 160 : 460, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
    ),
  );
  // The first book brings in the cart bar, which lifts the button: move up with it.
  const bag = { root, stage, still, back, front, top, x: left + MID_X, count: 0, timer: 0, dips: [], up: 0 };
  root.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)";
  bag.follow = setInterval(() => {
    const up = Math.min(0, Math.round(spot().top - top));
    if (up === bag.up) return;
    bag.up = up;
    root.style.transform = `translateY(${up}px)`;
  }, 80);
  return bag;
}

function dropBook(bag, from, delay) {
  const { rect, src } = from;
  const el = div(
    bag.stage,
    `position:absolute;z-index:4;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border-radius:4px;overflow:hidden;background:#f3f4f6;box-shadow:0 14px 26px -10px rgba(31,18,6,.4);will-change:transform,opacity`,
  );
  if (src) {
    const img = document.createElement("img");
    img.src = src;
    img.alt = "";
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block";
    el.appendChild(img);
  }
  const scale = Math.min(BOOK_W / rect.width, BOOK_H / rect.height);
  const lean = [-4, 5, 0][bag.count % 3];
  const shift = [0, 6, -6][bag.count % 3];
  const dx = bag.x + shift - (rect.left + rect.width / 2);
  const dyFor = (y) => y - (rect.top + rect.height / 2);
  const above = dyFor(bag.top + 26 * K - BOOK_H / 2);
  const inside = dyFor(bag.top + MOUTH + BOOK_H / 2 - PEEK);
  const pose = (x, y, s, r) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
  // Arc: lifts first, then travels.
  const lift = Math.min(0, above) - 26;

  el.animate(
    [
      { transform: pose(0, 0, 1, 0), opacity: delay ? 0 : 1, easing: "cubic-bezier(.3,0,.3,1)" },
      { transform: pose(dx * 0.55, above * 0.62 + lift * 0.22, (1 + scale) / 2, lean * 1.4), opacity: 1, offset: 0.4, easing: "cubic-bezier(.2,.4,.3,1)" },
      { transform: pose(dx, above, scale, lean), opacity: 1, offset: GLIDE_MS / (GLIDE_MS + DROP_MS), easing: "cubic-bezier(.55,0,.9,.6)" },
      { transform: pose(dx, inside, scale * 0.94, lean), opacity: 1 },
    ],
    { duration: GLIDE_MS + DROP_MS, delay, fill: "both" },
  );
  // Travels in front of the bag, then slips behind its front face to go in.
  setTimeout(() => {
    el.style.zIndex = 2;
  }, delay + GLIDE_MS - 40);
  bag.count += 1;
}

// Where the bag goes: the Cart tab (phones), else the cart icon in the header.
const cartIcon = () =>
  ["[data-bag-target]", "#cart-fly-target", 'a[href="/bag"]']
    .flatMap((sel) => [...document.querySelectorAll(sel)])
    .find((el) => onScreen(el.getBoundingClientRect()));

function closeBag(bag) {
  if (live === bag) live = null;
  clearInterval(bag.follow);
  const icon = bag.still ? null : cartIcon();
  const done = () => {
    bag.root.remove();
    icon?.animate(
      [{ transform: "none" }, { transform: "scale(1.14)", offset: 0.4 }, { transform: "none" }],
      { duration: 340, easing: "ease-out" },
    );
  };
  let to = bag.still ? "none" : "translateY(16px) scale(.8)";
  if (icon) {
    const r = icon.getBoundingClientRect();
    const x = r.left + r.width / 2 - bag.x;
    const y = r.top + r.height / 2 - (bag.top + bag.up + BAG_H / 2);
    to = `translate(${x}px,${y}px) scale(.26)`;
  }
  // The covers are inside the bag by now, so everything moves as one.
  bag.stage.animate(
    [
      { transform: "none", opacity: 1 },
      { opacity: 1, offset: 0.7 },
      { transform: to, opacity: 0 },
    ],
    { duration: icon ? 480 : 320, easing: "cubic-bezier(.5,0,.6,.6)", fill: "both" },
  );
  // Timer, not onfinish: it also clears up in a background tab.
  setTimeout(done, icon ? 480 : 320);
}

function play(list) {
  const still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const tap = tapPoint();
  const starts = list.slice(0, MAX_BOOKS).map((b) => startFrom(b, tap));
  const bag = live || openBag(still);
  live = bag;
  window.dispatchEvent(new Event("bag-fx"));

  let landed = still ? 160 : 0;
  if (!still) {
    starts.forEach((from, i) => {
      const delay = i * STAGGER_MS;
      dropBook(bag, from, delay);
      landed = delay + GLIDE_MS + DROP_MS;
    });
    // The bag takes the weight as the last cover lands. Runs on the artwork,
    // not its wrapper: two transforms on one element can't run on the GPU.
    bag.dips.forEach((a) => a.cancel());
    bag.dips = [bag.back, bag.front].map((b) =>
      b.firstElementChild.animate(
        [
          { transform: "none" },
          { transform: "translateY(3px) scale(1.03,.96)", offset: 0.35 },
          { transform: "none" },
        ],
        { duration: 340, delay: landed - 70, easing: "ease-in-out" },
      ),
    );
  }
  if (!still) flick(bag, landed - 60);
  bag.endsAt = Date.now() + landed + STAY_MS;
  clearTimeout(bag.timer);
  bag.timer = setTimeout(() => closeBag(bag), landed + STAY_MS);
}
