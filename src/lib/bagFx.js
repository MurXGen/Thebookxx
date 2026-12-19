// "Into the bag" animation: a shopping bag pops up in the middle of the screen,
// the cover glides over from wherever the shopper tapped, drops in, and the bag
// slips away to the cart icon. Plain DOM + Web Animations (transform/opacity
// only), never blocks taps, and adds made in a row share one bag.

// Bag artwork box; the mouth's front edge sits at y = MOUTH.
const BAG_W = 176;
const BAG_H = 214;
const MOUTH = 72;
const MID_X = 82; // centre of the mouth, where covers go in
const BOOK_W = 76;
const BOOK_H = 110;
const MAX_BOOKS = 3; // covers shown for a combo
const TAP_FRESH_MS = 3000;
// Pages where books are added for the shopper, or they are already in the bag.
const SKIP_PATHS = /^\/(bag|order|p|profile|manage-orders)(\/|$)/;

const GLIDE_MS = 640;
const DROP_MS = 300;
const STAGGER_MS = 170;
const STAY_MS = 480;

let lastTap = null;
let queue = [];
let live = null; // the bag on screen, while it still accepts books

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
    src: book.image ? `/_next/image?url=${encodeURIComponent(book.image)}&w=256&q=75` : "",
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
const BACK = svg(`
<defs><radialGradient id="bfx-sh"><stop stop-color="#000" stop-opacity=".5"/><stop offset=".6" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="90" cy="205" rx="96" ry="13" fill="url(#bfx-sh)"/>
<path d="M14 72 44 58H160L128 72Z" fill="#7a3d00"/>
<path d="M14 72 44 58H160V74L128 88H14Z" fill="#8f4a03"/>
<path d="M68 62C66 8 122 8 120 62" stroke="#2b1a0c" stroke-width="3.2" stroke-linecap="round"/>`);
const FRONT = svg(`
<defs>
<linearGradient id="bfx-f" x1="14" y1="72" x2="128" y2="206" gradientUnits="userSpaceOnUse"><stop stop-color="#ff9a24"/><stop offset=".55" stop-color="#fb8500"/><stop offset="1" stop-color="#ee7a00"/></linearGradient>
<linearGradient id="bfx-s" x1="128" y1="0" x2="160" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#c96600"/><stop offset=".5" stop-color="#b85c00"/><stop offset=".5" stop-color="#d77000"/><stop offset="1" stop-color="#c76500"/></linearGradient>
</defs>
<path d="M128 72 160 58V190L128 206Z" fill="url(#bfx-s)"/>
<path d="M128 206 144 168 160 190Z" fill="#a95300"/>
<path d="M14 72H128V206H14Z" fill="url(#bfx-f)"/>
<path d="M14 72H128V88H14Z" fill="#000" fill-opacity=".05"/>
<path d="M14 88.5H128M14 176.5H128" stroke="#7a3d00" stroke-opacity=".16"/>
<path d="M14 72.5H128L160 58.5" stroke="#ffc27a" stroke-opacity=".9"/>
<circle cx="45" cy="80" r="2.6" fill="#6b3500"/><circle cx="97" cy="80" r="2.6" fill="#6b3500"/>
<path d="M45 80C41 18 101 18 97 80" stroke="#3a2412" stroke-width="3.4" stroke-linecap="round"/>
<path d="M45 80C41 18 101 18 97 80" stroke="#8a6238" stroke-width="1" stroke-linecap="round" stroke-dasharray="2 4"/>
<text x="71" y="138" text-anchor="middle" fill="#fff" font-size="19" font-weight="900" letter-spacing="-.7" style="font-family:inherit">TheBookX</text>`);

function openBag(still) {
  const root = div(
    document.body,
    "position:fixed;inset:0;z-index:2147482900;pointer-events:none;overflow:hidden;contain:strict",
  );
  root.className = "bag-fx";
  root.setAttribute("aria-hidden", "true");
  // The bag sits a little below the middle, so cover + bag look centred.
  const left = window.innerWidth / 2 - MID_X;
  const top = window.innerHeight / 2 - 76;
  const at = `position:absolute;left:${left}px;top:${top}px;width:${BAG_W}px;height:${BAG_H}px;transform-origin:${MID_X}px 96%;will-change:transform,opacity;`;

  // Page dims slightly so the bag reads clearly over busy covers.
  const veil = div(root, "position:absolute;inset:0;background:rgba(15,18,26,.46);will-change:opacity");
  const stage = div(root, "position:absolute;inset:0;will-change:transform,opacity");
  const back = div(stage, at);
  back.innerHTML = BACK;
  const front = div(stage, `${at}z-index:3;`);
  front.innerHTML = FRONT;

  veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out", fill: "both" });
  [back, front].forEach((el) =>
    el.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: "translateY(56px) scale(.9)" },
            { opacity: 1, offset: 0.45 },
            { opacity: 1, transform: "none" },
          ],
      { duration: still ? 160 : 460, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
    ),
  );
  return { root, stage, still, veil, back, front, top, count: 0, timer: 0, dips: [] };
}

function dropBook(bag, from, delay) {
  const { rect, src } = from;
  const el = div(
    bag.stage,
    `position:absolute;z-index:4;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border-radius:4px;overflow:hidden;background:#f3f4f6;box-shadow:0 18px 36px -12px rgba(0,0,0,.55);will-change:transform,opacity`,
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
  const shift = [0, 12, -12][bag.count % 3];
  const dx = window.innerWidth / 2 + shift - (rect.left + rect.width / 2);
  const dyFor = (y) => y - (rect.top + rect.height / 2);
  const above = dyFor(bag.top + 26 - BOOK_H / 2);
  const inside = dyFor(bag.top + MOUTH + BOOK_H / 2 + 6);
  const pose = (x, y, s, r) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
  // Arc: lifts first, then travels.
  const lift = Math.min(0, above) - 26;

  el.animate(
    [
      { transform: pose(0, 0, 1, 0), opacity: delay ? 0 : 1, easing: "cubic-bezier(.3,0,.3,1)" },
      { transform: pose(dx * 0.55, above * 0.62 + lift * 0.22, (1 + scale) / 2, lean * 1.4), opacity: 1, offset: 0.4, easing: "cubic-bezier(.2,.4,.3,1)" },
      { transform: pose(dx, above, scale, lean), opacity: 1, offset: GLIDE_MS / (GLIDE_MS + DROP_MS), easing: "cubic-bezier(.55,0,.9,.6)" },
      { transform: pose(dx, inside, scale * 0.94, lean / 3), opacity: 1 },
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
  const icon = bag.still ? null : cartIcon();
  const done = () => {
    bag.root.remove();
    icon?.animate(
      [{ transform: "none" }, { transform: "scale(1.14)", offset: 0.4 }, { transform: "none" }],
      { duration: 340, easing: "ease-out" },
    );
  };
  let to = bag.still ? "none" : "translateY(40px) scale(.9)";
  if (icon) {
    const r = icon.getBoundingClientRect();
    const x = r.left + r.width / 2 - window.innerWidth / 2;
    const y = r.top + r.height / 2 - window.innerHeight / 2;
    to = `translate(${x}px,${y}px) scale(.12)`;
  }
  bag.veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: "both" });
  // The covers are inside the bag by now, so everything but the veil moves as one.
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
          { transform: "translateY(5px) scale(1.018,.98)", offset: 0.35 },
          { transform: "none" },
        ],
        { duration: 340, delay: landed - 70, easing: "ease-in-out" },
      ),
    );
  }
  clearTimeout(bag.timer);
  bag.timer = setTimeout(() => closeBag(bag), landed + STAY_MS);
}
