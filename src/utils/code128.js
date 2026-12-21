// Code 128 barcode encoder (no library). Code set B for text, code set C for
// runs of digits (two digits per symbol), so "ORD1797214762054" stays short
// and easy for a phone camera to read. Used on printed address labels.

// Bar/space widths for symbol values 0–105, plus the stop pattern (106).
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const START_C = 105;
const CODE_B = 100; // switch to B (from C)
const CODE_C = 99; // switch to C (from B)
const STOP = 106;

// Symbol values for a string. Digit runs of 4+ go in code set C.
export function code128Values(text) {
  const s = String(text || "");
  if (!s) return [];
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c < 32 || c > 126) throw new Error("Code 128 B/C: printable ASCII only");
  }
  const digitRun = (i) => {
    let j = i;
    while (j < s.length && s[j] >= "0" && s[j] <= "9") j++;
    return j - i;
  };
  const vals = [];
  let set;
  let i = 0;
  // Start in C when the text opens with 4+ digits (an even count of them).
  const lead = digitRun(0);
  if (lead >= 4 || (lead === s.length && lead % 2 === 0 && lead >= 2)) {
    set = "C";
    vals.push(START_C);
  } else {
    set = "B";
    vals.push(START_B);
  }
  while (i < s.length) {
    const run = digitRun(i);
    if (set === "C") {
      if (run >= 2) {
        vals.push(Number(s.slice(i, i + 2)));
        i += 2;
        continue;
      }
      vals.push(CODE_B);
      set = "B";
      continue;
    }
    // Set B: switch to C for a long digit run (keep an odd digit in B first).
    if (run >= 4) {
      if (run % 2 === 1) {
        vals.push(s.charCodeAt(i) - 32);
        i += 1;
      }
      vals.push(CODE_C);
      set = "C";
      continue;
    }
    vals.push(s.charCodeAt(i) - 32);
    i += 1;
  }
  const check = vals.reduce((sum, v, k) => sum + v * (k === 0 ? 1 : k), 0) % 103;
  vals.push(check, STOP);
  return vals;
}

// Alternating bar/space widths (in modules), starting with a bar.
export function code128Widths(text) {
  return code128Values(text)
    .map((v) => PATTERNS[v])
    .join("")
    .split("")
    .map(Number);
}

// Draw the barcode in a box (x, y, w, h) on a 2D canvas. Bars snap to whole
// module widths so they print sharp. A 10-module quiet zone is kept clear on
// both sides. Returns the drawn width.
export function drawCode128(ctx, text, x, y, w, h, { color = "#000", align = "left" } = {}) {
  const widths = code128Widths(text);
  const modules = widths.reduce((a, b) => a + b, 0);
  const quiet = 10;
  const m = Math.max(1, Math.floor(w / (modules + quiet * 2)));
  const drawn = (modules + quiet * 2) * m;
  let cx = (align === "right" ? x + w - drawn : align === "center" ? x + (w - drawn) / 2 : x) + quiet * m;
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fillRect(cx - quiet * m, y, drawn, h);
  ctx.fillStyle = color;
  widths.forEach((bw, k) => {
    if (k % 2 === 0) ctx.fillRect(Math.round(cx), y, bw * m, h);
    cx += bw * m;
  });
  ctx.restore();
  return drawn;
}
