// utils/shippingForms.js
// Canvas → PNG generators for India Post CDF-I declaration and FROM/TO
// address labels. Extracted so both the customer bag page and the
// manage-orders dashboard can export the same shipping documents.

import { drawCode128, code128Widths } from "./code128";
import QRCode from "qrcode";

// Draw a QR code for `text` onto the 2D context as filled dark modules, fitting
// inside an `size`×`size` box at (x, y). Includes a white quiet-zone backing so
// it scans cleanly on the printed label. Returns true if it drew.
function drawQrCode(ctx, text, x, y, size) {
  if (!text) return false;
  try {
    const qr = QRCode.create(String(text), { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const data = qr.modules.data;
    const quiet = 4; // modules of white margin
    const cell = size / (n + quiet * 2);
    // white backing
    ctx.fillStyle = "#fff";
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = "#000";
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        if (data[r * n + col]) {
          ctx.fillRect(
            x + (col + quiet) * cell,
            y + (r + quiet) * cell,
            Math.ceil(cell),
            Math.ceil(cell),
          );
        }
      }
    }
    return true;
  } catch (e) {
    return false;
  }
}

// Review page every label points to (customer scans → leaves a rating/review).
export const REVIEW_URL = "https://thebookx.in/review";

// Draw a single 5-point star outline (unfilled) centred at (cx, cy).
function drawStarOutline(ctx, cx, cy, radius, color = "#f5a623", lineW = 2) {
  const spikes = 5;
  const inner = radius * 0.46;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

// The TheBookX wordmark drawn as a highlighted pill so the brand stands out on
// every label. `dark` fills the pill with the accent (for dark headers), else a
// soft tinted pill with an accent outline. Returns the pill width.
function drawBrandMark(
  c,
  x,
  topY,
  { size = 30, accent = "#fb8500", ink = "#111111", dark = false } = {},
) {
  const ctx = c.ctx;
  const label = "TheBookX";
  ctx.save();
  ctx.font = `bold ${size}px Poppins, sans-serif`;
  const tw = ctx.measureText(label).width;
  ctx.restore();
  const padL = size * 0.95;
  const padR = size * 0.5;
  const boxH = size * 1.52;
  const boxW = tw + padL + padR;
  const rrr = (xx, yy, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(xx + r, yy);
    ctx.arcTo(xx + w, yy, xx + w, yy + h, r);
    ctx.arcTo(xx + w, yy + h, xx, yy + h, r);
    ctx.arcTo(xx, yy + h, xx, yy, r);
    ctx.arcTo(xx, yy, xx + w, yy, r);
    ctx.closePath();
  };
  ctx.save();
  ctx.fillStyle = dark ? accent : "#fff1e0";
  rrr(x, topY, boxW, boxH, boxH * 0.26);
  ctx.fill();
  if (!dark) {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    rrr(x, topY, boxW, boxH, boxH * 0.26);
    ctx.stroke();
  }
  ctx.restore();
  // accent dot
  const ds = size * 0.34;
  ctx.save();
  ctx.fillStyle = dark ? "#ffffff" : accent;
  rrr(x + padL * 0.34, topY + boxH / 2 - ds / 2, ds, ds, 2);
  ctx.fill();
  ctx.restore();
  c.text(label, x + padL, topY + boxH / 2 + size * 0.34, {
    font: `bold ${size}px Poppins, sans-serif`,
    color: dark ? "#ffffff" : ink,
  });
  return boxW;
}

// A compact "scan & review us" block — QR to the review page, a row of five
// empty stars, and a prompt. Drawn on the right of the deliver-to address so it
// reads as a gentle nudge. Returns the y-coordinate just below the block.
function drawReviewQrBlock(c, qx, qTop, qSize, accent, ink) {
  const ctx = c.ctx;
  c.text("SCAN & REVIEW US", qx + qSize / 2, qTop, {
    font: "bold 13px Poppins, sans-serif",
    color: accent,
    align: "center",
  });
  const qy = qTop + 14;
  // Thin framed backing so the QR reads as a card.
  ctx.save();
  ctx.strokeStyle = "#e2e2e2";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(qx - 6, qy - 6, qSize + 12, qSize + 12);
  ctx.restore();
  drawQrCode(ctx, REVIEW_URL, qx, qy, qSize);
  // Five empty stars, centred under the QR.
  const sr = 12;
  const gap = 8;
  const totalW = 5 * (sr * 2) + 4 * gap;
  let sx = qx + (qSize - totalW) / 2 + sr;
  const starY = qy + qSize + 24;
  for (let i = 0; i < 5; i++) {
    drawStarOutline(ctx, sx, starY, sr, "#f5a623", 2);
    sx += sr * 2 + gap;
  }
  c.text("Tap a star — tell us how we did", qx + qSize / 2, starY + sr + 20, {
    font: "bold 13px Poppins, sans-serif",
    color: ink,
    align: "center",
  });
  return starY + sr + 30;
}

export const SENDER = {
  name: "TheBookX",
  addressLines: [
    "Uskillbook, TheBookX",
    "Near Shilpa Sarees, Opp Apollo Pharmacy",
    "Maheshwari Udyan Circle, Matunga",
    "Mumbai - 400019",
  ],
  state: "Maharashtra",
  pincode: "400019",
  mobile: "7977960242 / 9702551037",
};

// Strict delivery instruction shown WHEN THE CUSTOMER DID NOT add a note.
// Orders are being returned/cancelled due to delivery negligence, so this is a
// firm (but polite) message to the delivery person — printed on the card and on
// the address label, in English + Hindi, with warning emoji.
export const POSTMAN_NOTE_EN =
  "⚠️ Please deliver this parcel to the customer even during heavy workload. If returned undelivered due to negligence, a formal complaint will be lodged. 🙏";
export const POSTMAN_NOTE_HI =
  "⚠️ कृपया यह पार्सल ग्राहक तक अवश्य पहुँचाएँ, चाहे काम का बोझ कितना भी हो। लापरवाही के कारण वापस लौटाने पर औपचारिक शिकायत दर्ज की जाएगी। 🙏";

// Which note to show: the customer's own note wins (and then the postman
// message is NOT shown); otherwise the strict bilingual delivery instruction.
export const deliveryNoteFor = (customerNote) => {
  const c = String(customerNote || "").trim();
  if (c) return { text: c, textHi: "", isCustomer: true };
  return { text: POSTMAN_NOTE_EN, textHi: POSTMAN_NOTE_HI, isCustomer: false };
};

// Build a 2× scaled canvas with consistent drawing helpers. Returns the
// canvas, ctx, and a small toolkit (text, rect, wrap, download).
// Lives at module level, pure, no component state.
export function buildCanvas(W, H) {
  const canvas = document.createElement("canvas");
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#000";

  const text = (str, x, y, opts = {}) => {
    ctx.font = opts.font || "12px Poppins, sans-serif";
    ctx.fillStyle = opts.color || "#000";
    ctx.textAlign = opts.align || "left";
    ctx.textBaseline = opts.baseline || "alphabetic";
    ctx.fillText(String(str ?? ""), x, y);
  };
  const rect = (x, y, w, h, opts = {}) => {
    if (opts.fill) {
      ctx.fillStyle = opts.fill;
      ctx.fillRect(x, y, w, h);
    }
    if (opts.stroke !== false) {
      ctx.strokeStyle = opts.stroke || "#000";
      ctx.lineWidth = opts.width || 1;
      ctx.strokeRect(x, y, w, h);
    }
  };
  const wrap = (str, x, y, maxW, lineHeight, opts = {}) => {
    ctx.font = opts.font || "12px Poppins, sans-serif";
    ctx.fillStyle = opts.color || "#000";
    ctx.textAlign = "left";
    const words = String(str || "").split(" ");
    let line = "";
    let curY = y;
    for (const w of words) {
      const test = line + w + " ";
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line.trim(), x, curY);
        line = w + " ";
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), x, curY);
    return curY;
  };
  const download = (filename) => {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  // Draw a square checkbox at (x, y) with optional checkmark inside.
  // The checkmark is drawn with canvas path commands matching lucide-style
  // (two-segment stroke, rounded caps), in success green.
  const drawCheckbox = (x, y, size = 14, checked = false) => {
    ctx.save();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1.4;
    ctx.lineJoin = "miter";
    ctx.strokeRect(x, y, size, size);
    if (checked) {
      ctx.strokeStyle = "#008f0c";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x + size * 0.2, y + size * 0.5);
      ctx.lineTo(x + size * 0.42, y + size * 0.72);
      ctx.lineTo(x + size * 0.8, y + size * 0.26);
      ctx.stroke();
    }
    ctx.restore();
  };

  return { canvas, ctx, W, H, text, rect, wrap, drawCheckbox, download };
}

// Draw the India Post CDF-I declaration form on the given canvas helper.
// Returns the y-coordinate where the form ends so callers can stack
// additional content below it (e.g. combined frame export).
export function drawDeclarationForm(c, startY, data) {
  const {
    orderId,
    customerName,
    customerAddress,
    customerState,
    customerPincode,
    customerPhone,
    totalValueRs,
    isCOD,
    codAmount,
  } = data;

  const X = 40;
  const W = c.W - 80;
  let y = startY;

  // ----- Title row -----
  c.rect(X, y, W, 60);
  c.text("CUSTOMER DECLARATION FORM (CDF-I)", c.W / 2, y + 24, {
    font: "bold 14px Poppins, sans-serif",
    align: "center",
  });
  c.text("INDIA POST / SPEED POST PARCEL", c.W / 2, y + 44, {
    font: "bold 12px Poppins, sans-serif",
    align: "center",
  });
  y += 60;

  // ----- CUSTOMER ID row -----
  const COL_LEFT_W = W * 0.3;
  c.rect(X, y, COL_LEFT_W, 45);
  c.rect(X + COL_LEFT_W, y, W - COL_LEFT_W, 45);
  c.text("CUSTOMER ID", X + 10, y + 27, { font: "bold 11px Poppins, sans-serif" });
  c.text(orderId || "", X + COL_LEFT_W + 10, y + 27, {
    font: "12px Poppins, sans-serif",
  });
  y += 45;

  // ----- Category row 1, BOOKS/DOCUMENT is checked -----
  const COL_W = W / 3;
  const H_CAT = 50;
  c.rect(X, y, COL_W, H_CAT);
  c.rect(X + COL_W, y, COL_W, H_CAT);
  c.rect(X + 2 * COL_W, y, W - 2 * COL_W, H_CAT);
  c.drawCheckbox(X + 10, y + 18, 14, true);
  c.text("BOOKS / DOCUMENT", X + 32, y + 31, { font: "bold 11px Poppins, sans-serif" });
  c.drawCheckbox(X + COL_W + 10, y + 18, 14, false);
  c.text("FASHION / APPAREL", X + COL_W + 32, y + 31, {
    font: "bold 11px Poppins, sans-serif",
  });
  c.drawCheckbox(X + 2 * COL_W + 10, y + 18, 14, false);
  c.text("SPORT EQUIPMENT", X + 2 * COL_W + 32, y + 31, {
    font: "bold 11px Poppins, sans-serif",
  });
  y += H_CAT;

  // ----- Category row 2 -----
  c.rect(X, y, COL_W, H_CAT);
  c.rect(X + COL_W, y, COL_W, H_CAT);
  c.rect(X + 2 * COL_W, y, W - 2 * COL_W, H_CAT);
  c.drawCheckbox(X + 10, y + 18, 14, false);
  c.text("ELECTRONICS", X + 32, y + 31, { font: "bold 11px Poppins, sans-serif" });
  c.drawCheckbox(X + COL_W + 10, y + 18, 14, false);
  c.text("HOUSEHOLD ITEMS", X + COL_W + 32, y + 31, {
    font: "bold 11px Poppins, sans-serif",
  });
  c.drawCheckbox(X + 2 * COL_W + 10, y + 18, 14, false);
  c.text("MEDICINES", X + 2 * COL_W + 32, y + 31, {
    font: "bold 11px Poppins, sans-serif",
  });
  y += H_CAT;

  // ----- OTHER row -----
  c.rect(X, y, COL_LEFT_W, 45);
  c.rect(X + COL_LEFT_W, y, W - COL_LEFT_W, 45);
  c.text("OTHER (PLEASE SPECIFY)", X + 10, y + 27, {
    font: "bold 11px Poppins, sans-serif",
  });
  y += 45;

  // ----- Dangerous goods declaration row -----
  const H_DANGER = 80;
  c.rect(X, y, W, H_DANGER);
  c.text("WHETHER THE PARCEL CONTAINS THE FOLLOWING:", c.W / 2, y + 18, {
    font: "bold 11px Poppins, sans-serif",
    align: "center",
  });
  c.text(
    "DRY COCONUT / BATTERY-INBUILT ELECTRONICS / FLAMMABLE ITEMS /",
    c.W / 2,
    y + 36,
    { font: "11px Poppins, sans-serif", align: "center" },
  );
  c.text("CHEMICAL SUBSTANCES / LIQUIDS / MAGNETIC MATERIAL", c.W / 2, y + 52, {
    font: "11px Poppins, sans-serif",
    align: "center",
  });
  // YES [ ]   NO [X], rendered as labels with drawn checkboxes for the icon
  const cx = c.W / 2;
  c.text("YES", cx - 70, y + 71, { font: "bold 11px Poppins, sans-serif" });
  c.drawCheckbox(cx - 42, y + 58, 14, false);
  c.text("NO", cx + 20, y + 71, { font: "bold 11px Poppins, sans-serif" });
  c.drawCheckbox(cx + 42, y + 58, 14, true);
  y += H_DANGER;

  // ----- TOTAL VALUE row -----
  c.rect(X, y, COL_LEFT_W, 45);
  c.rect(X + COL_LEFT_W, y, W - COL_LEFT_W, 45);
  c.text("TOTAL VALUE IN RS:", X + 10, y + 27, {
    font: "bold 11px Poppins, sans-serif",
  });
  c.text(`Rs. ${totalValueRs || 0} /-`, X + COL_LEFT_W + 10, y + 27, {
    font: "bold 13px Poppins, sans-serif",
  });
  y += 45;

  // ----- COD row (only when payment method is COD) -----
  if (isCOD) {
    const H_COD = 45;
    c.rect(X, y, W, H_COD); // border only, no fill
    c.text(`COLLECT CASH:   Rs. ${codAmount || 0} /-`, X + 10, y + 28, {
      font: "bold 14px Poppins, sans-serif",
    });
    y += H_COD;
  }

  // ----- Sender / Addressee header -----
  const COL_HALF = W / 2;
  c.rect(X, y, COL_HALF, 30, { fill: "#f5f5f5", stroke: "#000" });
  c.rect(X + COL_HALF, y, COL_HALF, 30, { fill: "#f5f5f5", stroke: "#000" });
  c.text("SENDER / RETURN ADDRESS:", X + 10, y + 19, {
    font: "bold 11px Poppins, sans-serif",
  });
  c.text("ADDRESSEE ADDRESS:", X + COL_HALF + 10, y + 19, {
    font: "bold 11px Poppins, sans-serif",
  });
  y += 30;

  // ----- Sender / Addressee body -----
  const H_BODY = 260;
  c.rect(X, y, COL_HALF, H_BODY);
  c.rect(X + COL_HALF, y, COL_HALF, H_BODY);

  // Sender (left column)
  let sy = y + 20;
  c.text("NAME:", X + 10, sy, { font: "bold 10px Poppins, sans-serif", color: "#555" });
  c.text(SENDER.name, X + 60, sy, { font: "bold 12px Poppins, sans-serif" });
  sy += 24;
  c.text("ADDRESS:", X + 10, sy, {
    font: "bold 10px Poppins, sans-serif",
    color: "#555",
  });
  let addrY = sy + 16;
  SENDER.addressLines.forEach((line) => {
    c.text(line, X + 10, addrY, { font: "11px Poppins, sans-serif" });
    addrY += 14;
  });
  sy = y + H_BODY - 70;
  c.text("STATE:", X + 10, sy, {
    font: "bold 10px Poppins, sans-serif",
    color: "#555",
  });
  c.text(SENDER.state, X + 70, sy, { font: "11px Poppins, sans-serif" });
  sy += 20;
  c.text("PINCODE:", X + 10, sy, {
    font: "bold 10px Poppins, sans-serif",
    color: "#555",
  });
  c.text(SENDER.pincode, X + 70, sy, { font: "11px Poppins, sans-serif" });
  sy += 20;
  c.text("MOBILE NO:", X + 10, sy, {
    font: "bold 10px Poppins, sans-serif",
    color: "#555",
  });
  c.text(SENDER.mobile, X + 80, sy, { font: "11px Poppins, sans-serif" });

  // Addressee (right column)
  const aX = X + COL_HALF + 10;
  let ay = y + 20;
  c.text("NAME:", aX, ay, { font: "bold 10px Poppins, sans-serif", color: "#555" });
  c.text(customerName || "", aX + 50, ay, { font: "bold 12px Poppins, sans-serif" });
  ay += 24;
  c.text("ADDRESS:", aX, ay, { font: "bold 10px Poppins, sans-serif", color: "#555" });
  c.wrap(customerAddress || "", aX, ay + 16, COL_HALF - 20, 14, {
    font: "11px Poppins, sans-serif",
  });

  ay = y + H_BODY - 70;
  c.text("STATE:", aX, ay, { font: "bold 10px Poppins, sans-serif", color: "#555" });
  c.text(customerState || "", aX + 60, ay, { font: "11px Poppins, sans-serif" });
  ay += 20;
  c.text("PINCODE:", aX, ay, { font: "bold 10px Poppins, sans-serif", color: "#555" });
  c.text(customerPincode || "", aX + 70, ay, { font: "11px Poppins, sans-serif" });
  ay += 20;
  c.text("MOBILE NO:", aX, ay, {
    font: "bold 10px Poppins, sans-serif",
    color: "#555",
  });
  c.text(customerPhone || "", aX + 80, ay, { font: "11px Poppins, sans-serif" });

  y += H_BODY;

  // ----- Declaration footer text -----
  const H_FOOT = 78;
  c.rect(X, y, W, H_FOOT);
  c.text(
    "I, THE UNDERSIGNED, WHOSE NAME AND ADDRESS ARE MENTIONED ABOVE, CERTIFY THAT",
    X + 10,
    y + 22,
    { font: "10px Poppins, sans-serif" },
  );
  c.text(
    "THE PARTICULARS GIVEN IN THIS DECLARATION ARE CORRECT AND THAT THIS ITEM",
    X + 10,
    y + 40,
    { font: "10px Poppins, sans-serif" },
  );
  c.text(
    "DOES NOT CONTAIN ANY DANGEROUS ARTICLE OR ARTICLES PROHIBITED BY LEGISLATION.",
    X + 10,
    y + 58,
    { font: "10px Poppins, sans-serif" },
  );
  y += H_FOOT;

  // ----- Date / signature row -----
  c.rect(X, y, W, 50);
  c.text("DATE AND SENDER'S SIGNATURE", X + W - 10, y + 32, {
    font: "bold 10px Poppins, sans-serif",
    align: "right",
  });
  y += 50;

  return y;
}

// Draw a simple FROM/TO address label (small lined table).
// Returns the y-coordinate after the label ends.
export function drawAddressLabel(c, startY, data, opts = {}) {
  const {
    orderId,
    customerName,
    customerAddress,
    customerCity,
    customerPincode,
    customerPhone,
    isCOD,
    codAmount,
    note,
  } = data;

  // `big` (used by the standalone label-only download) scales up type and
  // bolds the main details for readability, since it has a full page to fill.
  const big = !!opts.big;
  const isPrepaid = !isCOD;
  const F = {
    title: big ? "bold 20px Poppins, sans-serif" : "bold 13px Poppins, sans-serif",
    cod: big ? "bold 30px Poppins, sans-serif" : "bold 20px Poppins, sans-serif",
    header: big ? "bold 17px Poppins, sans-serif" : "bold 11px Poppins, sans-serif",
    caption: big ? "bold 14px Poppins, sans-serif" : "bold 10px Poppins, sans-serif",
    name: big ? "bold 25px Poppins, sans-serif" : "bold 13px Poppins, sans-serif",
    value: big ? "bold 19px Poppins, sans-serif" : "12px Poppins, sans-serif",
    footer: big ? "bold 15px Poppins, sans-serif" : "bold 11px Poppins, sans-serif",
    footerDate: big ? "bold 15px Poppins, sans-serif" : "11px Poppins, sans-serif",
  };
  const lineH = big ? 26 : 15;
  const titleH = big ? 42 : 35;
  const codH = big ? 68 : 50;
  const headerH = big ? 40 : 28;
  const footerH = big ? 62 : 48;

  // ── Local canvas helpers for the revamped "big" label ──
  const ctx = c.ctx;
  const roundRectPath = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  // Little book glyph (brand decor) next to "TheBookX".
  const drawBookIcon = (x, y, s, color) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    roundRectPath(x, y, s, s * 0.78, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + s / 2, y + 2);
    ctx.lineTo(x + s / 2, y + s * 0.78 - 2);
    ctx.stroke();
    ctx.restore();
  };
  // Phone handset glyph for the call-out box.
  const drawPhoneIcon = (x, y, s, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.scale(s / 24, s / 24);
    ctx.beginPath();
    ctx.moveTo(6.6, 2);
    ctx.lineTo(3, 2);
    ctx.quadraticCurveTo(2, 2, 2, 3);
    ctx.quadraticCurveTo(2, 13, 11, 20);
    ctx.quadraticCurveTo(20, 22, 21, 17.4);
    ctx.lineTo(21.5, 15);
    ctx.quadraticCurveTo(21.6, 14, 20.6, 13.7);
    ctx.lineTo(16.8, 12.9);
    ctx.quadraticCurveTo(16, 12.8, 15.5, 13.4);
    ctx.lineTo(14.8, 14.4);
    ctx.quadraticCurveTo(11.5, 12.8, 9.6, 9.2);
    ctx.lineTo(10.6, 8.5);
    ctx.quadraticCurveTo(11.2, 8, 11.1, 7.2);
    ctx.lineTo(10.3, 3.4);
    ctx.quadraticCurveTo(10, 2, 8.6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  // Rounded pill badge with centered text (PREPAID / COD).
  const drawPill = (x, y, text, { fill, textColor, font }) => {
    ctx.save();
    ctx.font = font;
    const padX = 12;
    const tw = ctx.measureText(text).width;
    const w = tw + padX * 2;
    const h = big ? 30 : 22;
    ctx.fillStyle = fill;
    roundRectPath(x - w, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x - w / 2, y + h / 2 + 1);
    ctx.restore();
    return w;
  };

  const BRAND = "#fb8500";
  const X = 40;
  const W = c.W - 80;
  let y = startY;

  // Title / brand header
  if (big) {
    const brandH = 92;
    // soft brand-tinted header background + frame
    c.rect(X, y, W, brandH, { fill: "#fff7ed", stroke: "#000" });
    // orange accent bar across the top of the header
    c.rect(X, y, W, 8, { fill: BRAND, stroke: false });
    // brand lockup (book glyph + wordmark), centered
    const wordFont = "bold 34px Poppins, sans-serif";
    ctx.font = wordFont;
    const wordW = ctx.measureText("TheBookX").width;
    const iconS = 30;
    const lockW = iconS + 12 + wordW;
    const lockX = c.W / 2 - lockW / 2;
    drawBookIcon(lockX, y + 30, iconS, BRAND);
    c.text("TheBookX", lockX + iconS + 12, y + 52, {
      font: wordFont,
      align: "left",
      color: BRAND,
    });
    c.text("S H I P P I N G   L A B E L", c.W / 2, y + 78, {
      font: "bold 13px Poppins, sans-serif",
      align: "center",
      color: "#8a5a1e",
    });
    // Payment badge — PREPAID (green) or COD (orange) — top-right.
    if (isPrepaid) {
      drawPill(X + W - 16, y + 16, "PREPAID", {
        fill: "#16a34a",
        textColor: "#fff",
        font: "bold 15px Poppins, sans-serif",
      });
    } else {
      drawPill(X + W - 16, y + 16, "COD", {
        fill: "#c25e00",
        textColor: "#fff",
        font: "bold 15px Poppins, sans-serif",
      });
    }
    y += brandH;
  } else {
    c.rect(X, y, W, titleH);
    c.text("SHIPPING LABEL, TheBookX", c.W / 2, y + titleH - 12, {
      font: F.title,
      align: "center",
    });
    y += titleH;
  }

  // COD callout, large bold text, only when this is a COD order.
  // Sits between the title and the FROM/TO table so a courier sees the
  // cash-to-collect amount immediately on picking up the parcel.
  if (isCOD && codAmount) {
    c.rect(X, y, W, codH, big ? { fill: "#fff3e6", stroke: "#000" } : {});
    c.text(`COLLECT CASH ON DELIVERY:  Rs. ${codAmount} /-`, c.W / 2, y + codH - 20, {
      font: F.cod,
      align: "center",
      color: big ? "#c25e00" : "#000",
    });
    y += codH;
  }

  // 2-column header
  const COL_HALF = W / 2;
  c.rect(X, y, COL_HALF, headerH, { fill: "#f5f5f5", stroke: "#000" });
  c.rect(X + COL_HALF, y, COL_HALF, headerH, { fill: "#f5f5f5", stroke: "#000" });
  c.text("FROM (SENDER)", X + 10, y + headerH - 9, { font: F.header });
  c.text("TO (ADDRESSEE)", X + COL_HALF + 10, y + headerH - 9, {
    font: F.header,
  });
  y += headerH;

  // Body, 2 columns
  const H_BODY = big ? 400 : 280;
  const nameGap = big ? 58 : 42;
  const capGap = big ? 20 : 16;
  const rowGap = big ? 24 : 18;
  const cityValX = big ? 60 : 50;
  const pinValX = big ? 74 : 60;
  const mobValX = big ? 68 : 55;
  c.rect(X, y, COL_HALF, H_BODY);
  c.rect(X + COL_HALF, y, COL_HALF, H_BODY);

  // Sender (left)
  let sy = y + 18;
  c.text("NAME:", X + 10, sy, { font: F.caption, color: "#555" });
  c.text(SENDER.name, X + 10, sy + capGap, { font: F.name });
  sy += nameGap;
  c.text("ADDRESS:", X + 10, sy, {
    font: F.caption,
    color: "#555",
  });
  let addrY = sy + capGap;
  SENDER.addressLines.forEach((line) => {
    c.text(line, X + 10, addrY, { font: F.value });
    addrY += lineH;
  });
  sy = addrY + 14;
  c.text("MOBILE:", X + 10, sy, {
    font: F.caption,
    color: "#555",
  });
  c.text(SENDER.mobile, X + 10, sy + capGap, { font: F.value });

  // Addressee (right)
  const aX = X + COL_HALF + 10;
  let ay = y + 18;
  c.text("NAME:", aX, ay, { font: F.caption, color: "#555" });
  c.text(customerName || "", aX, ay + capGap, { font: F.name });
  ay += nameGap;
  c.text("ADDRESS:", aX, ay, { font: F.caption, color: "#555" });
  // Pull the pinned map link out of the address: it becomes a scannable QR on
  // the label, while the printed text stays clean.
  const pinMatch = (customerAddress || "").match(
    /Pinned location:\s*(https?:\/\/\S+)/i,
  );
  const mapLink = pinMatch ? pinMatch[1] : "";
  const cleanAddress = (customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const wrapEndY = c.wrap(
    cleanAddress,
    aX,
    ay + capGap,
    COL_HALF - 20,
    lineH,
    {
      font: F.value,
    },
  );
  ay = wrapEndY + capGap;
  c.text("CITY:", aX, ay, { font: F.caption, color: "#555" });
  c.text(customerCity || "", aX + cityValX, ay, { font: F.value });
  ay += rowGap;
  c.text("PINCODE:", aX, ay, {
    font: F.caption,
    color: "#555",
  });
  c.text(customerPincode || "", aX + pinValX, ay, { font: F.value });
  ay += rowGap;
  if (big) {
    // Highlighted "call for delivery" box — bordered, rounded, with a phone
    // icon so the courier immediately sees the number to call.
    const boxW = COL_HALF - 20;
    const boxH = 56;
    const bx = aX;
    const by = ay - 12;
    ctx.save();
    ctx.fillStyle = "#eff6ff";
    roundRectPath(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 2.2;
    roundRectPath(bx, by, boxW, boxH, 10);
    ctx.stroke();
    ctx.restore();
    drawPhoneIcon(bx + 12, by + 15, 26, "#1d4ed8");
    c.text("CALL FOR DELIVERY", bx + 48, by + 21, {
      font: "bold 13px Poppins, sans-serif",
      color: "#1d4ed8",
    });
    c.text(`+91 ${customerPhone || ""}`, bx + 48, by + 44, {
      font: "bold 23px Poppins, sans-serif",
      color: "#0a2a6b",
    });
    ay = by + boxH + 6;
  } else {
    c.text("MOBILE:", aX, ay, { font: F.caption, color: "#555" });
    c.text(`+91 ${customerPhone || ""}`, aX + mobValX, ay, {
      font: F.value,
    });
  }

  // Map QR — when the customer pinned their location, a courier can scan it to
  // navigate straight to the drop point. Sits at the bottom-right of the TO box.
  if (mapLink) {
    const qSize = big ? 118 : 84;
    const qx = X + W - qSize - 14;
    const qy = y + H_BODY - qSize - 22;
    const drew = drawQrCode(c.ctx, mapLink, qx, qy, qSize);
    if (drew) {
      c.text("Scan receiver location", qx + qSize / 2, qy + qSize + 14, {
        font: big ? "bold 11px Poppins, sans-serif" : "bold 9px Poppins, sans-serif",
        align: "center",
        color: "#333",
      });
    }
  }

  y += H_BODY;

  // Fulfilment indicators strip — only drawn when at least one applies:
  //   • Faster delivery → bold "FASTER DELIVERY" tag
  //   • Gift wrap       → dotted circle (~1cm)
  //   • Bookmark        → rectangle (~1cm)
  // Lets the packer see special handling at a glance before sealing the parcel.
  if (data.isFaster || data.hasGiftWrap || data.hasBookmark) {
    const stripH = big ? 56 : 48;
    c.rect(X, y, W, stripH);
    const cm = big ? 40 : 34; // ≈ 1 cm mark
    const midY = y + stripH / 2;
    let ix = X + 14;
    if (data.isFaster) {
      c.text("⚡ FASTER DELIVERY", ix, midY, {
        font: big ? "bold 15px Poppins, sans-serif" : "bold 12px Poppins, sans-serif",
        color: "#c25e00",
        baseline: "middle",
      });
      ix += big ? 210 : 172;
    }
    if (data.hasGiftWrap) {
      const r = cm / 2;
      const cxx = ix + r;
      c.ctx.save();
      c.ctx.strokeStyle = "#000";
      c.ctx.lineWidth = 1.8;
      c.ctx.setLineDash([3, 3]);
      c.ctx.beginPath();
      c.ctx.arc(cxx, midY, r, 0, Math.PI * 2);
      c.ctx.stroke();
      c.ctx.restore();
      c.text("GIFT WRAP", cxx + r + 8, midY, {
        font: big ? "bold 12px Poppins, sans-serif" : "bold 10px Poppins, sans-serif",
        baseline: "middle",
      });
      ix = cxx + r + 8 + (big ? 108 : 92);
    }
    if (data.hasBookmark) {
      const rw = cm;
      const rh = cm * 0.66;
      const ry = midY - rh / 2;
      c.ctx.save();
      c.ctx.setLineDash([]);
      c.ctx.strokeStyle = "#000";
      c.ctx.lineWidth = 1.8;
      c.ctx.strokeRect(ix, ry, rw, rh);
      c.ctx.restore();
      c.text("BOOKMARK", ix + rw + 8, midY, {
        font: big ? "bold 12px Poppins, sans-serif" : "bold 10px Poppins, sans-serif",
        baseline: "middle",
      });
    }
    y += stripH;
  }

  // Order note strip — printed for the packer/courier when a note exists.
  if (note && String(note).trim()) {
    const noteFont = big ? "bold 12px Poppins, sans-serif" : "bold 10px Poppins, sans-serif";
    const topPad = big ? 20 : 16;
    const startNoteY = y;
    c.text("NOTE:", X + 10, y + topPad, { font: F.caption, color: "#c25e00" });
    const labelW = big ? 58 : 46;
    const endY = c.wrap(
      String(note).trim(),
      X + 10 + labelW,
      y + topPad,
      W - 20 - labelW,
      lineH,
      { font: noteFont },
    );
    const noteH = Math.max(big ? 40 : 32, endY - startNoteY + (big ? 14 : 12));
    c.rect(X, startNoteY, W, noteH);
    y += noteH;
  }

  // Footer with order ID + date
  c.rect(X, y, W, footerH);
  c.text(`ORDER ID: ${orderId || ""}`, X + 10, y + footerH - 10, {
    font: F.footer,
  });
  c.text(
    new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    X + W - 10,
    y + footerH - 10,
    { font: F.footerDate, align: "right" },
  );
  // Last 4 of the order ID, big and highlighted, centred in the footer.
  {
    const l4 = `#${orderLast4(orderId)}`;
    const fs = big ? 36 : 28;
    ctx.save();
    ctx.font = `800 ${fs}px Poppins, sans-serif`;
    const bw = ctx.measureText(l4).width + 24;
    const bh = footerH - 12;
    const bx = X + W / 2 - bw / 2;
    const by = y + 6;
    roundRectPath(bx, by, bw, bh, 8);
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(l4, bx + bw / 2, by + bh / 2 + 1);
    ctx.restore();
  }
  y += footerH;

  // Bold outer frame around the whole label for a crisp, finished look.
  if (big) {
    c.rect(X, startY, W, y - startY, { stroke: "#000", width: 2.2 });
  }

  return y;
}

// ---- Convenience download wrappers (match the view-bag export sizing) ----
export function downloadIndiaPostForm(data) {
  const isCOD = !!data.isCOD;
  const W = 800;
  const H = isCOD ? 930 : 880;
  const c = buildCanvas(W, H);
  drawDeclarationForm(c, 40, {
    orderId: data.orderId,
    customerName: data.customerName,
    customerAddress: data.customerAddress,
    customerState: data.customerState,
    customerPincode: data.customerPincode,
    customerPhone: data.customerPhone,
    totalValueRs: data.totalValueRs,
    isCOD,
    codAmount: data.codAmount,
  });
  c.download(`india_post_cdf_${data.orderId || Date.now()}.png`);
}

export function downloadAddressLabelForm(data) {
  const isCOD = !!data.isCOD;
  const W = 800;
  const H = isCOD ? 480 : 420;
  const c = buildCanvas(W, H);
  drawAddressLabel(c, 40, {
    orderId: data.orderId,
    customerName: data.customerName,
    customerAddress: data.customerAddress,
    customerCity: data.customerCity,
    customerPincode: data.customerPincode,
    customerPhone: data.customerPhone,
    customerAltPhone: data.customerAltPhone,
    isCOD,
    codAmount: data.codAmount,
  });
  c.download(`address_label_${data.orderId || Date.now()}.png`);
}

// ── Combined single-frame form (India Post CDF + From/To label together) ──
// Draws BOTH documents stacked on ONE canvas with a dashed cut-line between
// them, so a single order = a single downloadable frame (not two files).
// Returns a plain, pixel-cropped canvas at 2× resolution.
function drawDashedDivider(c, y, label) {
  const ctx = c.ctx;
  ctx.save();
  ctx.strokeStyle = "#9aa0a6";
  ctx.lineWidth = 1;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(40, y);
  ctx.lineTo(c.W - 40, y);
  ctx.stroke();
  ctx.restore();
  if (label) {
    c.text(label, c.W / 2, y - 6, {
      font: "10px Poppins, sans-serif",
      align: "center",
      color: "#80868b",
    });
  }
}

export function buildCombinedForm(data) {
  const isCOD = !!data.isCOD;
  const W = 800;
  const SAFE_H = 1800; // generous; the frame is cropped to real height after
  const topPad = 36;
  const gap = 48;
  const botPad = 36;

  const c = buildCanvas(W, SAFE_H);

  let y = drawDeclarationForm(c, topPad, {
    orderId: data.orderId,
    customerName: data.customerName,
    customerAddress: data.customerAddress,
    customerState: data.customerState,
    customerPincode: data.customerPincode,
    customerPhone: data.customerPhone,
    totalValueRs: data.totalValueRs,
    isCOD,
    codAmount: data.codAmount,
  });

  drawDashedDivider(
    c,
    y + gap / 2,
    `✂  ORDER ${data.orderId || ""} · address label below`,
  );

  const endY = drawAddressLabel(c, y + gap, {
    orderId: data.orderId,
    customerName: data.customerName,
    customerAddress: data.customerAddress,
    customerCity: data.customerCity,
    customerPincode: data.customerPincode,
    customerPhone: data.customerPhone,
    customerAltPhone: data.customerAltPhone,
    isCOD,
    codAmount: data.codAmount,
    isFaster: data.isFaster,
    hasGiftWrap: data.hasGiftWrap,
    hasBookmark: data.hasBookmark,
  });

  const finalH = Math.min(endY + botPad, SAFE_H);

  // Crop the tall working canvas down to the true content height (2× px).
  const out = document.createElement("canvas");
  out.width = W * 2;
  out.height = finalH * 2;
  const octx = out.getContext("2d");
  octx.drawImage(
    c.canvas,
    0,
    0,
    W * 2,
    finalH * 2,
    0,
    0,
    W * 2,
    finalH * 2,
  );
  return out;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// One combined frame → PNG file.
export function downloadCombinedFormPNG(data) {
  const cv = buildCombinedForm(data);
  cv.toBlob((blob) => {
    if (blob) triggerDownload(blob, `shipping_${data.orderId || Date.now()}.png`);
  }, "image/png");
}

// Many combined frames → individual PNG files (staggered so the browser
// doesn't drop rapid downloads).
export function downloadCombinedFormsPNGs(dataArray) {
  dataArray.forEach((d, i) => {
    setTimeout(() => downloadCombinedFormPNG(d), i * 350);
  });
}

// ── Minimal, dependency-free multi-page PDF from JPEG frames ──
// Each order's combined frame becomes one A4 page, in order, so the whole
// batch prints as a single ordered document.
function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(",")[1] || "";
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i) & 0xff;
  return u8;
}

function jpegPagesToPdf(pages, marginPt, { landscape = false } = {}) {
  // A4 in points — portrait by default, landscape for the 2×2 label sheet.
  const PAGE_W = landscape ? 841.89 : 595.28;
  const PAGE_H = landscape ? 595.28 : 841.89;
  const MARGIN = typeof marginPt === "number" ? marginPt : 22;

  const chunks = [];
  let length = 0;
  const offsets = [];
  const encStr = (s) => {
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
    return a;
  };
  const push = (u8) => {
    chunks.push(u8);
    length += u8.length;
  };
  const pushStr = (s) => push(encStr(s));

  const n = pages.length;
  const totalObjs = 2 + n * 3; // catalog + pages + (page, content, image)*n

  pushStr("%PDF-1.3\n");

  offsets[1] = length;
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  offsets[2] = length;
  const kids = [];
  for (let i = 0; i < n; i++) kids.push(`${3 + i * 3} 0 R`);
  pushStr(
    `2 0 obj\n<< /Type /Pages /Count ${n} /Kids [${kids.join(" ")}] >>\nendobj\n`,
  );

  for (let i = 0; i < n; i++) {
    const { data, w, h } = pages[i];
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imageId = 5 + i * 3;

    const availW = PAGE_W - 2 * MARGIN;
    const availH = PAGE_H - 2 * MARGIN;
    const scale = Math.min(availW / w, availH / h);
    const dw = w * scale;
    const dh = h * scale;
    const dx = (PAGE_W - dw) / 2;
    const dy = (PAGE_H - dh) / 2;
    const content = `q\n${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(
      2,
    )} ${dy.toFixed(2)} cm\n/Im0 Do\nQ\n`;

    offsets[pageId] = length;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );

    offsets[contentId] = length;
    pushStr(`${contentId} 0 obj\n<< /Length ${content.length} >>\nstream\n`);
    pushStr(content);
    pushStr("endstream\nendobj\n");

    offsets[imageId] = length;
    pushStr(
      `${imageId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${data.length} >>\nstream\n`,
    );
    push(data);
    pushStr("\nendstream\nendobj\n");
  }

  const xrefStart = length;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`,
  );

  const out = new Uint8Array(length);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return new Blob([out], { type: "application/pdf" });
}

// Many combined frames → ONE ordered PDF (one order per page).
export function downloadCombinedFormsPDF(dataArray, filename) {
  const pages = dataArray.map((d) => {
    const cv = buildCombinedForm(d);
    const url = cv.toDataURL("image/jpeg", 0.9);
    return { data: dataUrlToBytes(url), w: cv.width, h: cv.height };
  });
  const blob = jpegPagesToPdf(pages);
  triggerDownload(
    blob,
    filename || `shipping_forms_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}

// ── Address-label ONLY exports (clean, content-sized delivery label) ──
// A single-column, top-to-bottom layout so there are no empty gaps: brand
// header + payment badge, big COD collect banner (COD only), a hero DELIVER-TO
// block, a highlighted call-before-delivery box, a compact FROM strip, optional
// note, and an order-id/date footer. Returns the y where the label ends.
// Landscape, minimal B&W address label with three auto-picked variants:
//   normal  — clean black-on-white, one thin orange accent
//   gift    — soft festive header + warm message (any gift occasion)
//   speed   — bold priority/express header for faster-delivery orders
// The deliver-to address dominates in every variant. Returns the end-Y.
function drawBigAddressLabel(c, startY, data) {
  const ctx = c.ctx;
  const INK = "#111111";
  const isCOD = !!data.isCOD;
  const isGift = !!data.isGift;
  const isFaster = !!data.isFaster;
  const variant = isGift ? "gift" : isFaster ? "speed" : "normal";
  const ACCENT = isGift ? "#ec4899" : "#fb8500";
  const LBL = isGift ? "#b03a6e" : "#c25e00";

  const X = 34;
  const W = c.W - X * 2;
  const innerX = X + 28;
  const innerW = W - 56;
  const rightX = X + W - 28;
  let y = startY;

  const rr = (x, yy, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, yy);
    ctx.arcTo(x + w, yy, x + w, yy + h, r);
    ctx.arcTo(x + w, yy + h, x, yy + h, r);
    ctx.arcTo(x, yy + h, x, yy, r);
    ctx.arcTo(x, yy, x + w, yy, r);
    ctx.closePath();
  };
  // Rounded only on the TOP corners — used for the full-bleed header bands so
  // they tuck inside the card's rounded top corners instead of poking out.
  const roundTopRect = (x, yy, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x, yy + h);
    ctx.lineTo(x, yy + r);
    ctx.arcTo(x, yy, x + r, yy, r);
    ctx.lineTo(x + w - r, yy);
    ctx.arcTo(x + w, yy, x + w, yy + r, r);
    ctx.lineTo(x + w, yy + h);
    ctx.closePath();
  };
  const RAD = 16;
  // Inner left/right padding is (innerX - X); keep the top gap equal to it.
  const hline = (yy, color = "#ededed") => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X, yy);
    ctx.lineTo(X + W, yy);
    ctx.stroke();
    ctx.restore();
  };
  const cap = (txt, x, yy, color) =>
    c.text(txt, x, yy, {
      font: "bold 15px Poppins, sans-serif",
      color: color || "#555555",
    });

  // ===== Header (per variant) =====
  if (variant === "gift") {
    const bandH = 152;
    ctx.fillStyle = "#fff4f9";
    roundTopRect(X, y, W, bandH, RAD);
    ctx.fill();
    [
      ["#ec4899", 0.1],
      ["#8b5cf6", 0.28],
      ["#fb8500", 0.46],
      ["#10b981", 0.64],
      ["#8b5cf6", 0.82],
      ["#ec4899", 0.92],
    ].forEach(([col, fx], i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(X + W * fx, y + 20 + (i % 2) * 10, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    // Brand row (top), then headline + description centred in the band with
    // comfortable padding so nothing sits on the stripe's edge.
    drawBrandMark(c, innerX, y + 14, { size: 22, accent: ACCENT, ink: INK });
    c.text("A GIFT FOR YOU", rightX, y + 34, {
      font: "bold 14px Poppins, sans-serif",
      color: LBL,
      align: "right",
    });
    c.text("A gift, just for you!", innerX, y + 94, {
      font: "bold 40px Georgia, serif",
      color: "#d6336c",
    });
    c.text("Hope it brightens your day — happy reading!", innerX, y + 126, {
      font: "19px Poppins, sans-serif",
      color: "#8a4a63",
    });
    y += bandH;
  } else if (variant === "speed") {
    const barH = 134;
    ctx.fillStyle = INK;
    roundTopRect(X, y, W, barH, RAD);
    ctx.fill();
    // Brand (highlighted) across the top of the dark header.
    drawBrandMark(c, innerX, y + 12, {
      size: 19,
      accent: ACCENT,
      ink: "#ffffff",
      dark: true,
    });
    ctx.fillStyle = ACCENT;
    const lx = innerX;
    const ly = y + 54;
    ctx.beginPath();
    ctx.moveTo(lx + 24, ly);
    ctx.lineTo(lx, ly + 38);
    ctx.lineTo(lx + 18, ly + 38);
    ctx.lineTo(lx + 9, ly + 66);
    ctx.lineTo(lx + 40, ly + 28);
    ctx.lineTo(lx + 20, ly + 28);
    ctx.closePath();
    ctx.fill();
    c.text("PRIORITY EXPRESS", innerX + 60, y + 84, {
      font: "bold 36px Poppins, sans-serif",
      color: "#ffffff",
    });
    c.text("SPEED POST", rightX, y + 24, {
      font: "bold 15px Poppins, sans-serif",
      color: ACCENT,
      align: "right",
    });
    c.text("DELIVER FIRST · TIME-CRITICAL", rightX, y + 92, {
      font: "bold 16px Poppins, sans-serif",
      color: "#ffffff",
      align: "right",
    });
    y += barH;
  } else {
    drawBrandMark(c, innerX, y + 10, { size: 30, accent: ACCENT, ink: INK });
    c.text("SHIPPING LABEL", rightX, y + 38, {
      font: "bold 16px Poppins, sans-serif",
      color: "#444444",
      align: "right",
    });
    y += 72;
    hline(y);
  }
  y += 36;

  // ===== FROM =====
  cap("FROM", innerX, y, "#555555");
  y += 24;
  let fy = c.wrap(
    `TheBookX · ${SENDER.addressLines.join(", ")}`,
    innerX,
    y,
    innerW,
    22,
    { font: "15px Poppins, sans-serif", color: "#333333" },
  );
  fy += 22;
  c.text(
    `Mobile ${SENDER.mobile} — call this number for any seller assistance`,
    innerX,
    fy,
    { font: "15px Poppins, sans-serif", color: "#333333" },
  );
  y = fy + 20;
  hline(y);
  y += 34;

  // ===== DELIVER TO (hero) =====
  const toTop = y - 14;
  c.text("DELIVER TO", innerX, y, {
    font: "bold 17px Poppins, sans-serif",
    color: LBL,
  });
  // Review QR + empty stars pinned to the right of the address — on every label.
  const qSize = 150;
  const qx = rightX - qSize;
  const qBottom = drawReviewQrBlock(c, qx, y + 6, qSize, ACCENT, INK);
  // Keep the address text clear of the QR column.
  const addrMaxW = innerW - (qSize + 44);
  const nameY = y + 46;
  c.text(data.customerName || "", innerX, nameY, {
    font: "bold 46px Poppins, sans-serif",
    color: INK,
  });
  let ay = nameY + 36;
  // Address with any "Pinned location: <map link>" stripped — map URLs are not
  // printed on the label.
  const cleanAddress = String(data.customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, "")
    .replace(/\s*,\s*$/, "")
    .trim();
  // Build the full address line — append city & state when not already present.
  const addrLc = cleanAddress.toLowerCase();
  const cityStr = String(data.customerCity || "").trim();
  const stateStr = String(data.customerState || "").trim();
  const addrParts = [cleanAddress];
  if (cityStr && !addrLc.includes(cityStr.toLowerCase())) addrParts.push(cityStr);
  if (stateStr && !addrLc.includes(stateStr.toLowerCase()))
    addrParts.push(stateStr);
  const addressFull = addrParts.filter(Boolean).join(", ");
  ay = c.wrap(addressFull, innerX, ay, addrMaxW, 30, {
    font: "23px Poppins, sans-serif",
    color: "#222222",
  });
  ay += 42;
  const cityState = [data.customerCity, data.customerState]
    .filter(Boolean)
    .join(", ");
  c.text(
    `${cityState}${cityState ? " — " : ""}${data.customerPincode || ""}`,
    innerX,
    ay,
    { font: "bold 27px Poppins, sans-serif", color: INK },
  );
  const fmtPh = (p) => {
    const d = String(p || "").replace(/\D/g, "").slice(-10);
    return d ? `+91 ${d}` : "";
  };
  const phones = [fmtPh(data.customerPhone), fmtPh(data.customerAltPhone)]
    .filter(Boolean)
    .join(" / ");
  if (phones) {
    // Delivery-contact box — plain black outline, no fill, black bold text.
    const stY = ay + 16;
    const stH = 46;
    ctx.save();
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 1.6;
    rr(innerX, stY, addrMaxW, stH, 8);
    ctx.stroke();
    ctx.restore();
    c.text(`📞  Call for delivery: ${phones}`, innerX + 16, stY + 30, {
      font: "bold 19px Poppins, sans-serif",
      color: INK,
    });
    ay = stY + stH + 10;
  } else {
    ay += 12;
  }
  // Never let the payment block ride up over the QR/stars column.
  ay = Math.max(ay, qBottom);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(X, toTop, 5, ay - toTop);
  y = ay + 26;
  hline(y);
  y += 34;

  // ===== Payment block (below the address) — a single, clear highlighted box
  // with the label and value neatly stacked, and a right-aligned helper note
  // vertically centred.
  const boxH = 84;
  const payPadX = 20;
  // Inset the payment box to the content column so it isn't flush against the
  // label's outer frame.
  const payX = innerX;
  const payW = innerW;
  const payTone = isCOD ? ACCENT : "#1d7a3a";
  const payBg = isCOD ? "#fff7ed" : "#eef8f0";
  ctx.save();
  ctx.fillStyle = payBg;
  rr(payX, y, payW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = payTone;
  ctx.lineWidth = 1.6;
  rr(payX, y, payW, boxH, 10);
  ctx.stroke();
  ctx.restore();
  if (isCOD) {
    cap("COLLECT ON DELIVERY", payX + payPadX, y + 30, "#9a5a12");
    c.text(`₹ ${data.codAmount || 0} /-`, payX + payPadX, y + 68, {
      font: "bold 36px Poppins, sans-serif",
      color: "#c25e00",
    });
    c.text(
      "Pay cash / UPI to the delivery agent",
      payX + payW - payPadX,
      y + boxH / 2 + 6,
      {
        font: "14px Poppins, sans-serif",
        color: "#9a5a12",
        align: "right",
      },
    );
  } else {
    cap("PAYMENT", payX + payPadX, y + 30, "#1d7a3a");
    c.text("PAID · PREPAID", payX + payPadX, y + 66, {
      font: "bold 28px Poppins, sans-serif",
      color: "#1d7a3a",
    });
    c.text(
      "Nothing to collect on delivery",
      payX + payW - payPadX,
      y + boxH / 2 + 6,
      {
        font: "14px Poppins, sans-serif",
        color: "#1d7a3a",
        align: "right",
      },
    );
  }
  y += boxH + 22;

  // ===== Note — short + bold =====
  hline(y, "#ededed");
  y += 28;
  let noteText;
  if (variant === "gift") {
    noteText = isCOD
      ? "Wishing you joyful reading and happy moments ahead — enjoy your gift!"
      : "Wishing you joyful reading and happy moments — your gift is all taken care of, just enjoy!";
  } else {
    const dn = deliveryNoteFor(data.note);
    noteText = dn.isCustomer
      ? `Note: ${dn.text}`
      : "Deliver to the customer — do not return. ग्राहक को ही डिलीवर करें, वापस न लौटाएँ।";
  }
  y = c.wrap(noteText, innerX, y, innerW, 24, {
    font: "bold 17px Poppins, sans-serif",
    color: "#333333",
  });
  y += 24;

  // ===== Order reference (bottom) — small, muted, below the note. =====
  hline(y, "#f0f0f0");
  y += 22;
  c.text(`Order ID: ${data.orderId || "—"}`, innerX, y, {
    font: "13px Poppins, sans-serif",
    color: "#999999",
  });
  y += 20;

  // No outer frame around each label — labels are separated by a cut line drawn
  // between them on the page (see stackLabelCanvases).

  return y;
}

function drawBigAddressLabelLegacy(c, startY, data) {
  const ctx = c.ctx;
  // High-contrast black-and-white label — minimal colour, everything dark for
  // crisp printing on any printer.
  const BRAND = "#111111";
  const INK = "#111111";
  const isCOD = !!data.isCOD;
  const X = 34;
  const W = c.W - X * 2;
  const padX = 28;
  const innerX = X + padX;
  const innerW = W - padX * 2;
  let y = startY;

  const rr = (x, yy, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, yy);
    ctx.arcTo(x + w, yy, x + w, yy + h, r);
    ctx.arcTo(x + w, yy + h, x, yy + h, r);
    ctx.arcTo(x, yy + h, x, yy, r);
    ctx.arcTo(x, yy, x + w, yy, r);
    ctx.closePath();
  };
  const hline = (yy, color = "#333333") => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X, yy);
    ctx.lineTo(X + W, yy);
    ctx.stroke();
    ctx.restore();
  };
  // Small right-pointing arrow chip for section headings (DELIVER TO / FROM).
  const drawArrow = (x, yy, s, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + s, yy + s / 2);
    ctx.lineTo(x, yy + s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  // Simple book mark (cover + spine + two text lines) — reads as a book.
  const drawBook = (x, yy, s, color) => {
    ctx.save();
    ctx.fillStyle = color;
    rr(x, yy, s, s * 0.82, 4);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.5, yy + 4);
    ctx.lineTo(x + s * 0.5, yy + s * 0.82 - 4);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + s * 0.12, yy + s * 0.3);
    ctx.lineTo(x + s * 0.38, yy + s * 0.3);
    ctx.moveTo(x + s * 0.62, yy + s * 0.3);
    ctx.lineTo(x + s * 0.88, yy + s * 0.3);
    ctx.stroke();
    ctx.restore();
  };
  const drawPhoneIcon = (x, yy, s, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.translate(x, yy);
    ctx.scale(s / 24, s / 24);
    ctx.beginPath();
    ctx.moveTo(6.6, 2);
    ctx.lineTo(3, 2);
    ctx.quadraticCurveTo(2, 2, 2, 3);
    ctx.quadraticCurveTo(2, 13, 11, 20);
    ctx.quadraticCurveTo(20, 22, 21, 17.4);
    ctx.lineTo(21.5, 15);
    ctx.quadraticCurveTo(21.6, 14, 20.6, 13.7);
    ctx.lineTo(16.8, 12.9);
    ctx.quadraticCurveTo(16, 12.8, 15.5, 13.4);
    ctx.lineTo(14.8, 14.4);
    ctx.quadraticCurveTo(11.5, 12.8, 9.6, 9.2);
    ctx.lineTo(10.6, 8.5);
    ctx.quadraticCurveTo(11.2, 8, 11.1, 7.2);
    ctx.lineTo(10.3, 3.4);
    ctx.quadraticCurveTo(10, 2, 8.6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const pillRight = (rightX, topY, text, fill) => {
    ctx.save();
    ctx.font = "bold 16px Poppins, sans-serif";
    const w = ctx.measureText(text).width + 28;
    const h = 34;
    const x = rightX - w;
    ctx.fillStyle = fill;
    rr(x, topY, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, topY + h / 2 + 1);
    ctx.restore();
  };

  // ===== Header =====
  const headH = 84;
  ctx.fillStyle = "#f2f2f2";
  ctx.fillRect(X, y, W, headH);
  ctx.fillStyle = INK;
  ctx.fillRect(X, y, W, 9);
  const iconS = 32;
  drawBook(innerX, y + headH / 2 - iconS / 2 + 2, iconS, INK);
  c.text("TheBookX", innerX + iconS + 14, y + headH / 2 + 12, {
    font: "bold 38px Poppins, sans-serif",
    color: INK,
  });
  pillRight(
    X + W - padX,
    y + headH / 2 - 17,
    isCOD ? "CASH ON DELIVERY" : "PREPAID",
    INK,
  );
  y += headH;

  // ===== COD collect banner =====
  if (isCOD && data.codAmount) {
    const bh = 62;
    ctx.fillStyle = "#e9e9e9";
    ctx.fillRect(X, y, W, bh);
    ctx.fillStyle = INK;
    ctx.fillRect(X, y, 8, bh);
    c.text(`COLLECT  Rs. ${data.codAmount} /-`, innerX, y + bh / 2 + 12, {
      font: "bold 34px Poppins, sans-serif",
      color: INK,
    });
    c.text("COLLECT FROM CUSTOMER", X + W - padX, y + bh / 2 + 6, {
      font: "bold 15px Poppins, sans-serif",
      align: "right",
      color: "#333333",
    });
    y += bh;
  }
  hline(y, "#333333");

  // ===== DELIVER TO (hero) =====
  y += 30;
  drawArrow(innerX, y - 13, 13, INK);
  c.text("DELIVER TO", innerX + 22, y, {
    font: "bold 16px Poppins, sans-serif",
    color: INK,
  });
  y += 38;

  const pinMatch = (data.customerAddress || "").match(
    /Pinned location:\s*(https?:\/\/\S+)/i,
  );
  const mapLink = pinMatch ? pinMatch[1] : "";
  const cleanAddress = (data.customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const hasQR = !!mapLink;
  const qSize = 150;
  const textW = hasQR ? innerW - qSize - 28 : innerW;
  const blockTop = y - 8;

  c.text(data.customerName || "", innerX, y + 6, {
    font: "bold 38px Poppins, sans-serif",
  });
  y += 48;
  const addrEnd = c.wrap(cleanAddress, innerX, y, textW, 38, {
    font: "bold 27px Poppins, sans-serif",
  });
  y = addrEnd + 40;
  const cityPin = [data.customerCity, data.customerPincode]
    .filter(Boolean)
    .join(" - ");
  if (cityPin) {
    c.text(cityPin, innerX, y, { font: "bold 27px Poppins, sans-serif" });
    y += 10;
  }

  if (hasQR) {
    const qx = X + W - padX - qSize;
    const drew = drawQrCode(ctx, mapLink, qx, blockTop, qSize);
    if (drew) {
      c.text("Scan location", qx + qSize / 2, blockTop + qSize + 18, {
        font: "bold 12px Poppins, sans-serif",
        align: "center",
        color: "#6b7280",
      });
      y = Math.max(y, blockTop + qSize + 30);
    }
  }

  // ===== Call-out — one highlighted row spanning the full width =====
  y += 22;
  const cbH = 78;
  ctx.save();
  ctx.fillStyle = "#f2f2f2";
  rr(innerX, y, innerW, cbH, 12);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  rr(innerX, y, innerW, cbH, 12);
  ctx.stroke();
  ctx.restore();
  const midY = y + cbH / 2;
  drawPhoneIcon(innerX + 22, midY - 17, 34, INK);
  c.text("CALL ON THIS NUMBER FOR DELIVERY:", innerX + 70, midY, {
    font: "bold 20px Poppins, sans-serif",
    color: INK,
    baseline: "middle",
  });
  ctx.font = "bold 20px Poppins, sans-serif";
  const labelW = ctx.measureText("CALL ON THIS NUMBER FOR DELIVERY:").width;
  c.text(
    `+91 ${data.customerPhone || ""}${
      data.customerAltPhone ? ` / ${data.customerAltPhone}` : ""
    }`,
    innerX + 70 + labelW + 14,
    midY,
    {
      font: "bold 31px Poppins, sans-serif",
      color: INK,
      baseline: "middle",
    },
  );
  y += cbH + 26;

  // ===== FROM (compact) =====
  hline(y);
  y += 26;
  drawArrow(innerX, y - 11, 12, "#333333");
  c.text("FROM (SENDER)", innerX + 20, y, {
    font: "bold 14px Poppins, sans-serif",
    color: "#333333",
  });
  ctx.font = "bold 14px Poppins, sans-serif";
  const fromLblW = ctx.measureText("FROM (SENDER)").width;
  c.text(SENDER.name, innerX + 20 + fromLblW + 14, y, {
    font: "bold 17px Poppins, sans-serif",
    color: INK,
  });
  y += 24;
  const sEnd = c.wrap(SENDER.addressLines.join(", "), innerX, y, innerW, 24, {
    font: "bold 16px Poppins, sans-serif",
    color: "#111827",
  });
  y = sEnd + 24;
  c.text(`Mobile: ${SENDER.mobile}`, innerX, y, {
    font: "bold 16px Poppins, sans-serif",
    color: "#111827",
  });
  y += 14;

  // ===== Note / Gift QR =====
  // Gift orders never print the message as text — it lives behind a QR the
  // recipient scans. Non-gift orders print the packer note as usual.
  if (data.giftQrUrl) {
    y += 14;
    const qs = 118;
    drawQrCode(ctx, data.giftQrUrl, innerX, y, qs);
    c.text("🎁 GIFT ORDER", innerX + qs + 18, y + 26, {
      font: "bold 16px Poppins, sans-serif",
      color: "#c0223b",
    });
    c.wrap(
      "Scan this code to reveal the surprise message for the reader.",
      innerX + qs + 18,
      y + 52,
      innerW - qs - 18,
      22,
      { font: "bold 14px Poppins, sans-serif", color: "#7a1020" },
    );
    y += qs + 14;
  } else {
    // ===== Prominent delivery-note box =====
    // Customer's own note wins (big, auto-fitting one-liner that shrinks and
    // wraps smaller if long). If they left no note, show the strict bilingual
    // instruction for the delivery person (English + Hindi, with emoji).
    const dn = deliveryNoteFor(data.note);
    const strict = !dn.isCustomer;
    const padB = 20;
    const availW = innerW - padB * 2;
    const bg = strict ? "#fff3f1" : "#eef4ff";
    const border = strict ? "#e03a2f" : "#1f66d0";
    const titleColor = strict ? "#b00020" : "#1452b0";
    const textColor = strict ? "#5a0f08" : "#10213a";
    const title = strict ? "DELIVERY INSTRUCTION" : "NOTE FROM CUSTOMER";

    // How many wrapped lines a string needs at a given font/width.
    const wrapLineCount = (str, font, maxW) => {
      ctx.font = `bold ${font}px Poppins, sans-serif`;
      const words = String(str || "").split(" ");
      let line = "";
      let n = 1;
      for (const w of words) {
        const test = line + w + " ";
        if (ctx.measureText(test).width > maxW && line) {
          n += 1;
          line = w + " ";
        } else line = test;
      }
      return n;
    };

    // Build the content line(s) + their font sizes.
    const lines = [];
    if (strict) {
      lines.push({ str: dn.text, font: 21 });
      lines.push({ str: dn.textHi, font: 20 });
    } else {
      // Auto-fit: start big (34px) and shrink until it fits one line; if it
      // still won't fit at 20px, it wraps at 20px (smaller, 2+ lines).
      let f = 34;
      ctx.font = `bold ${f}px Poppins, sans-serif`;
      while (f > 20 && ctx.measureText(dn.text).width > availW) {
        f -= 1;
        ctx.font = `bold ${f}px Poppins, sans-serif`;
      }
      lines.push({ str: dn.text, font: f });
    }
    const lineMeta = lines.map((ln) => ({
      ...ln,
      lh: Math.round(ln.font * 1.3),
      n: wrapLineCount(ln.str, ln.font, availW),
    }));

    // Box height from measured content.
    const titleBlock = 30; // top pad + title + gap
    let contentH = 0;
    lineMeta.forEach((ln) => {
      contentH += ln.font + (ln.n - 1) * ln.lh + 8;
    });
    const boxH = titleBlock + contentH + 8;

    y += 18;
    ctx.save();
    ctx.fillStyle = bg;
    rr(innerX, y, innerW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.6;
    rr(innerX, y, innerW, boxH, 12);
    ctx.stroke();
    ctx.restore();

    let ty = y + 24;
    c.text(title, innerX + padB, ty, {
      font: "bold 14px Poppins, sans-serif",
      color: titleColor,
    });
    ty += 8;
    lineMeta.forEach((ln) => {
      ty += ln.font;
      const end = c.wrap(ln.str, innerX + padB, ty, availW, ln.lh, {
        font: `bold ${ln.font}px Poppins, sans-serif`,
        color: textColor,
      });
      ty = end + 8;
    });
    y += boxH + 14;
  }

  // ===== Footer =====
  y += 16;
  hline(y);
  y += 30;
  c.text(`ORDER ID: ${data.orderId || ""}`, innerX, y, {
    font: "bold 15px Poppins, sans-serif",
  });
  c.text(
    new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    X + W - padX,
    y,
    { font: "bold 15px Poppins, sans-serif", align: "right", color: "#6b7280" },
  );
  y += 22;

  // Outer frame (square, crisp).
  ctx.save();
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(X, startY, W, y - startY);
  ctx.restore();

  return y;
}

// Festive decor drawn ONLY in the outer margins/corners of a label so the
// label footprint (and 3-per-page layout) is unchanged. Confetti in the top/
// bottom bands + side strips, flower emojis in the four corners.
function drawLabelDecor(ctx, W, H) {
  const colors = [
    "#fb8500",
    "#ffb703",
    "#c0223b",
    "#2a9d8f",
    "#4361ee",
    "#e76f51",
    "#06d6a0",
    "#ef476f",
  ];
  const flowers = ["🌸", "🌼", "🌺", "✨", "🎉", "🌷", "💐", "⭐"];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  ctx.save();
  const bands = [
    { x0: 2, x1: W - 2, y0: 2, y1: 28 }, // top
    { x0: 2, x1: W - 2, y0: H - 28, y1: H - 2 }, // bottom
    { x0: 2, x1: 30, y0: 30, y1: H - 30 }, // left
    { x0: W - 30, x1: W - 2, y0: 30, y1: H - 30 }, // right
  ];
  ctx.globalAlpha = 0.9;
  bands.forEach((b) => {
    const n = Math.max(
      6,
      Math.round(((b.x1 - b.x0) * (b.y1 - b.y0)) / 1500),
    );
    for (let i = 0; i < n; i++) {
      const x = b.x0 + rnd() * (b.x1 - b.x0);
      const y = b.y0 + rnd() * (b.y1 - b.y0);
      ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
      const s = 3 + rnd() * 4;
      if (rnd() < 0.5) {
        ctx.fillRect(x, y, s, s * 1.6);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, s / 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
  ctx.globalAlpha = 1;
  ctx.font = "19px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const corners = [
    [17, 16],
    [W - 17, 16],
    [17, H - 16],
    [W - 17, H - 16],
  ];
  corners.forEach((cnr, i) =>
    ctx.fillText(flowers[i % flowers.length], cnr[0], cnr[1]),
  );
  ctx.restore();
}

export function buildAddressLabelCanvas(data, opts = {}) {
  const { decor = false, mono = false } = opts;
  const isCOD = !!data.isCOD;
  // Label width — kept moderate so a single label doesn't blow up to fill the
  // whole page, while a 3-up stack still fills most of the A4 width.
  const W = 1180;
  const SAFE_H = 1400;
  const topPad = 30;
  const botPad = 30;
  const c = buildCanvas(W, SAFE_H);
  const endY = drawBigAddressLabel(c, topPad, {
    orderId: data.orderId,
    customerName: data.customerName,
    customerAddress: data.customerAddress,
    customerCity: data.customerCity,
    customerPincode: data.customerPincode,
    customerPhone: data.customerPhone,
    customerAltPhone: data.customerAltPhone,
    customerState: data.customerState,
    isCOD,
    codAmount: data.codAmount,
    note: data.note,
    isGift: data.isGift,
    isFaster: data.isFaster,
  });
  const finalH = Math.min(endY + botPad, SAFE_H);
  if (decor) drawLabelDecor(c.ctx, W, finalH);
  const out = document.createElement("canvas");
  out.width = W * 2;
  out.height = finalH * 2;
  const octx = out.getContext("2d");
  octx.drawImage(c.canvas, 0, 0, W * 2, finalH * 2, 0, 0, W * 2, finalH * 2);
  if (mono) {
    const img = octx.getImageData(0, 0, out.width, out.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    octx.putImageData(img, 0, 0);
  }
  return out;
}

export function downloadAddressLabelOnlyPNG(data) {
  const cv = buildAddressLabelCanvas(data);
  cv.toBlob((blob) => {
    if (blob) triggerDownload(blob, `label_${data.orderId || Date.now()}.png`);
  }, "image/png");
}

// Many address labels → individual PNG files (staggered).
export function downloadAddressLabelsPNGs(dataArray) {
  dataArray.forEach((d, i) => {
    setTimeout(() => downloadAddressLabelOnlyPNG(d), i * 350);
  });
}

// Stack up to LABELS_PER_PAGE address labels onto a single sheet canvas so one
// A4 page carries three labels, separated by dashed cut lines the packer can
// trim along. Labels are centered horizontally and share the widest width.
const LABELS_PER_PAGE = 3;

const LABEL_GAP = 48; // vertical space between/around labels (2x px)
// Each label already carries its own dashed card border, so pages hold at most
// MAX_LABELS_PER_PAGE labels but drop to fewer when the labels are tall (a long
// note grows the label) — kept within PAGE_HEIGHT_BUDGET so printed A4 pages
// don't shrink the labels too much.
const MAX_LABELS_PER_PAGE = 3;
// Label canvases are rendered at 2× scale, so this budget is in 2× pixels.
// Sized so three standard labels fit on one page (dropping to two, then one,
// only when labels are unusually tall).
const PAGE_HEIGHT_BUDGET = 5200;

// Pack pre-built label canvases into pages: up to 3 short labels, or 2 (even 1)
// when they're tall. Greedy by cumulative height against the budget.
function packLabelPages(labels) {
  const pages = [];
  let cur = [];
  let curH = LABEL_GAP;
  for (const l of labels) {
    const next = curH + l.height + LABEL_GAP;
    if (
      cur.length &&
      (cur.length >= MAX_LABELS_PER_PAGE || next > PAGE_HEIGHT_BUDGET)
    ) {
      pages.push(cur);
      cur = [];
      curH = LABEL_GAP;
    }
    cur.push(l);
    curH += l.height + LABEL_GAP;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

// Stack already-built label canvases onto one sheet (centered, equal gaps).
function stackLabelCanvases(labels) {
  const width = Math.max(...labels.map((l) => l.width));
  const totalH =
    labels.reduce((s, l) => s + l.height, 0) + LABEL_GAP * (labels.length + 1);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = totalH;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);
  let y = LABEL_GAP;
  labels.forEach((l, i) => {
    ctx.drawImage(l, (width - l.width) / 2, y);
    y += l.height + LABEL_GAP;
    // Dashed cut line between labels (not after the last one).
    if (i < labels.length - 1) {
      const lineY = y - LABEL_GAP / 2;
      ctx.save();
      ctx.strokeStyle = "#9ca3af";
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(40, lineY);
      ctx.lineTo(width - 40, lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  });
  return out;
}

export function buildAddressLabelSheetCanvas(group, opts = {}) {
  return stackLabelCanvases(group.map((d) => buildAddressLabelCanvas(d, opts)));
}

// Many address labels → ONE ordered PDF, three labels per page, no CDF.
export function downloadAddressLabelsPDF(dataArray, filename, opts = {}) {
  // Every label PDF is 4 per A4 page (2×2), or 6 (2×3) with opts.perPage 6.
  return downloadLabelGridPDF(dataArray, filename, { mono: !!opts.mono, perPage: opts.perPage });
}

// Old 3-per-page portrait stack (kept for reference / PNG sheets).
export function downloadAddressLabelsStackPDF(dataArray, filename, opts = {}) {
  const labels = dataArray.map((d) => buildAddressLabelCanvas(d, opts));
  const pages = packLabelPages(labels).map((group) => {
    const cv = stackLabelCanvases(group);
    const url = cv.toDataURL("image/jpeg", 0.92);
    return { data: dataUrlToBytes(url), w: cv.width, h: cv.height };
  });
  const blob = jpegPagesToPdf(pages, 14);
  triggerDownload(
    blob,
    filename || `address_labels_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}

// Address-label PDF from the Dispatch queue — 4 per A4 landscape page (2×2).
// `mono:true` renders black & white.
export function downloadDecoratedAddressLabelsPDF(
  dataArray,
  filename,
  { mono = false, perPage = 4 } = {},
) {
  downloadAddressLabelsPDF(
    dataArray,
    filename ||
      `labels_${mono ? "bw" : "color"}_${new Date().toISOString().slice(0, 10)}.pdf`,
    { decor: true, mono, perPage },
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   GIFT LABELS — a colorful, festive variant of the address label with the
   message hidden behind a QR, confetti decor and lit emojis. 3 per A4 page,
   same layout footprint as the address-only PDF. Prices (COD) shown only for
   cash orders. All drawing is synchronous (QR via drawQrCode).
   ═══════════════════════════════════════════════════════════════════════════ */

// Diagonal candy-stripe band (maroon / orange / gold).
function drawStripeBand(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const cols = ["#7a1020", "#c0223b", "#fb8500", "#ffb703"];
  const sw = 26;
  let i = 0;
  for (let sx = x - h; sx < x + w + h; sx += sw) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + sw, y);
    ctx.lineTo(sx + sw - h, y + h);
    ctx.lineTo(sx - h, y + h);
    ctx.closePath();
    ctx.fill();
    i += 1;
  }
  ctx.restore();
}

// Scattered confetti pieces inside a region (deterministic, seeded by index).
function drawConfetti(ctx, x, y, w, h, n = 40) {
  const cols = [
    "#fb8500",
    "#ffd23f",
    "#4ade80",
    "#c0223b",
    "#60a5fa",
    "#f472b6",
    "#ffb703",
  ];
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  ctx.save();
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rnd() * Math.PI);
    ctx.fillStyle = cols[i % cols.length];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-4, -6, 8, 12);
    ctx.restore();
  }
  ctx.restore();
}

function drawGiftLabel(c, startY, data) {
  const ctx = c.ctx;
  const X = 34;
  const W = c.W - X * 2;
  const padX = 28;
  const innerX = X + padX;
  const innerW = W - padX * 2;
  let y = startY;
  const MAROON = "#7a1020";
  const RED = "#c0223b";
  const INK = "#3a0a12";
  const rr = (x, yy, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, yy);
    ctx.arcTo(x + w, yy, x + w, yy + h, r);
    ctx.arcTo(x + w, yy + h, x, yy + h, r);
    ctx.arcTo(x, yy + h, x, yy, r);
    ctx.arcTo(x, yy, x + w, yy, r);
    ctx.closePath();
  };
  // Section divider — thin maroon rule across the inner width (grid structure).
  const hline = (yy) => {
    ctx.save();
    ctx.strokeStyle = "rgba(122, 16, 32, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(innerX, yy);
    ctx.lineTo(innerX + innerW, yy);
    ctx.stroke();
    ctx.restore();
  };
  const arrow = (x, yy, s, color) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + s, yy + s / 2);
    ctx.lineTo(x, yy + s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Cream background for the whole label area (extra is cropped by the builder).
  const grad = ctx.createLinearGradient(X, startY, X, startY + 900);
  grad.addColorStop(0, "#fff7ed");
  grad.addColorStop(1, "#ffeef6");
  ctx.fillStyle = grad;
  ctx.fillRect(X, startY, W, c.H - startY);

  // Top stripe band.
  const bandH = 30;
  drawStripeBand(ctx, X, startY, W, bandH);
  y = startY + bandH + 30;

  // Brand + GIFT pill.
  c.text("🎁 TheBookX", innerX, y, {
    font: "bold 30px Poppins, sans-serif",
    color: MAROON,
  });
  ctx.save();
  ctx.font = "bold 15px Poppins, sans-serif";
  const pillTxt = data.isCOD ? "GIFT · COD" : "GIFT · PREPAID";
  const pw = ctx.measureText(pillTxt).width + 26;
  ctx.fillStyle = RED;
  rr(X + W - padX - pw, y - 20, pw, 30, 15);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(pillTxt, X + W - padX - pw / 2, y);
  ctx.restore();
  y += 28;
  c.text("A GIFT FOR YOU", innerX, y, {
    font: "bold 13px Poppins, sans-serif",
    color: RED,
  });
  y += 30;

  // COD collect banner (only for COD).
  if (data.isCOD && data.codAmount) {
    const bh = 54;
    ctx.save();
    ctx.fillStyle = "#fff";
    rr(innerX, y, innerW, bh, 12);
    ctx.fill();
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    rr(innerX, y, innerW, bh, 12);
    ctx.stroke();
    ctx.restore();
    c.text(`💵 COLLECT  Rs. ${data.codAmount} /-`, innerX + 18, y + bh / 2 + 10, {
      font: "bold 26px Poppins, sans-serif",
      color: MAROON,
    });
    y += bh + 20;
  }

  // ===== DELIVER TO =====
  hline(y - 6);
  y += 24;
  arrow(innerX, y - 11, 11, RED);
  c.text("DELIVER TO", innerX + 20, y, {
    font: "bold 15px Poppins, sans-serif",
    color: RED,
  });
  y += 38;
  c.text(data.customerName || "", innerX, y, {
    font: "bold 30px Poppins, sans-serif",
    color: INK,
  });
  y += 42;
  const cleanAddr = (data.customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  const aEnd = c.wrap(cleanAddr, innerX, y, innerW, 32, {
    font: "bold 22px Poppins, sans-serif",
    color: INK,
  });
  y = aEnd + 34;
  const cityPin = [data.customerCity, data.customerPincode]
    .filter(Boolean)
    .join(" - ");
  if (cityPin) {
    c.text(cityPin, innerX, y, {
      font: "bold 22px Poppins, sans-serif",
      color: INK,
    });
    y += 22;
  }

  // ===== CALL callout (kept same as the normal label) =====
  const cbH = 70;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  rr(innerX, y, innerW, cbH, 12);
  ctx.fill();
  ctx.strokeStyle = MAROON;
  ctx.lineWidth = 2.4;
  rr(innerX, y, innerW, cbH, 12);
  ctx.stroke();
  ctx.restore();
  const midY = y + cbH / 2;
  c.text("📞", innerX + 18, midY + 9, { font: "26px Poppins, sans-serif" });
  c.text("CALL ON THIS NUMBER FOR DELIVERY:", innerX + 58, midY, {
    font: "bold 16px Poppins, sans-serif",
    color: INK,
    baseline: "middle",
  });
  ctx.font = "bold 16px Poppins, sans-serif";
  const callLblW = ctx.measureText("CALL ON THIS NUMBER FOR DELIVERY:").width;
  c.text(`+91 ${data.customerPhone || ""}`, innerX + 58 + callLblW + 12, midY, {
    font: "bold 24px Poppins, sans-serif",
    color: INK,
    baseline: "middle",
  });
  y += cbH + 24;

  // ===== FROM (sender) on the left  +  reserved Gift-QR box on the right =====
  hline(y - 6);
  y += 24;
  const rowTop = y;

  // Reserved QR box — its own separate space on the right side.
  const qs = 148;
  const qbW = 200;
  const qbH = qs + 56;
  const qbX = X + W - padX - qbW;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  rr(qbX, rowTop - 8, qbW, qbH, 14);
  ctx.fill();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  rr(qbX, rowTop - 8, qbW, qbH, 14);
  ctx.stroke();
  ctx.restore();
  c.text("✨ Surprise inside", qbX + qbW / 2, rowTop + 12, {
    font: "bold 14px Poppins, sans-serif",
    color: MAROON,
    align: "center",
  });
  const qx = qbX + (qbW - qs) / 2;
  const qy = rowTop + 22;
  drawQrCode(ctx, data.giftQrUrl || "https://thebookx.in", qx, qy, qs);
  c.text("Scan to reveal 🎁", qbX + qbW / 2, qy + qs + 22, {
    font: "bold 13px Poppins, sans-serif",
    color: "#7a1020",
    align: "center",
  });
  const qrBoxEnd = rowTop - 8 + qbH;

  // FROM column (left) — width capped so it never runs under the QR box.
  const fromW = qbX - innerX - 26;
  let fy = rowTop;
  arrow(innerX, fy - 10, 10, "#8a3b1a");
  c.text("FROM (SENDER)", innerX + 18, fy, {
    font: "bold 13px Poppins, sans-serif",
    color: "#8a3b1a",
  });
  fy += 26;
  c.text(SENDER.name, innerX, fy, {
    font: "bold 16px Poppins, sans-serif",
    color: MAROON,
  });
  fy += 26;
  const sEnd = c.wrap(SENDER.addressLines.join(", "), innerX, fy, fromW, 22, {
    font: "bold 14px Poppins, sans-serif",
    color: "#8a3b1a",
  });
  fy = sEnd + 26;
  c.wrap(`Mobile: ${SENDER.mobile}`, innerX, fy, fromW, 22, {
    font: "bold 14px Poppins, sans-serif",
    color: "#8a3b1a",
  });
  fy += 16;

  y = Math.max(fy, qrBoxEnd) + 20;

  // Divider before footer.
  hline(y - 2);
  y += 10;

  // Footer.
  c.text(`ORDER ID: ${data.orderId || ""}`, innerX, y, {
    font: "bold 14px Poppins, sans-serif",
    color: MAROON,
  });
  c.text("With love, TheBookX 💛", X + W - padX, y, {
    font: "bold 14px Poppins, sans-serif",
    align: "right",
    color: MAROON,
  });
  y += 24;

  // Bottom stripe band.
  drawStripeBand(ctx, X, y, W, bandH);
  y += bandH;

  // Confetti in the side margins (behind nothing important).
  drawConfetti(ctx, X + 2, startY + bandH, padX - 6, y - startY - bandH * 2, 18);
  drawConfetti(
    ctx,
    X + W - padX + 4,
    startY + bandH,
    padX - 6,
    y - startY - bandH * 2,
    18,
  );

  // Outer festive border.
  ctx.save();
  ctx.strokeStyle = MAROON;
  ctx.lineWidth = 3;
  rr(X, startY, W, y - startY, 10);
  ctx.stroke();
  ctx.restore();

  return y;
}

export function buildGiftLabelCanvas(data) {
  const W = 1180;
  const SAFE_H = 1500;
  const topPad = 30;
  const botPad = 30;
  const c = buildCanvas(W, SAFE_H);
  const endY = drawGiftLabel(c, topPad, data);
  const finalH = Math.min(endY + botPad, SAFE_H);
  const out = document.createElement("canvas");
  out.width = W * 2;
  out.height = finalH * 2;
  out
    .getContext("2d")
    .drawImage(c.canvas, 0, 0, W * 2, finalH * 2, 0, 0, W * 2, finalH * 2);
  return out;
}

export function buildGiftLabelSheetCanvas(group) {
  const labels = group.map((d) => buildGiftLabelCanvas(d));
  const GAP = 48;
  const width = Math.max(...labels.map((l) => l.width));
  const totalH =
    labels.reduce((s, l) => s + l.height, 0) + GAP * (labels.length + 1);
  const out = document.createElement("canvas");
  out.width = width;
  out.height = totalH;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);
  let y = GAP;
  labels.forEach((l, i) => {
    const x = (width - l.width) / 2;
    ctx.drawImage(l, x, y);
    y += l.height;
    if (i < labels.length - 1) {
      ctx.strokeStyle = "#e3b8c0";
      ctx.setLineDash([14, 9]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, y + GAP / 2);
      ctx.lineTo(width - 24, y + GAP / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      y += GAP;
    }
  });
  return out;
}

// Colorful gift labels → ONE PDF, three per page (same footprint as address PDF).
export function downloadGiftLabelsPDF(dataArray, filename, { mono = false } = {}) {
  if (!dataArray || !dataArray.length) return;
  return downloadLabelGridPDF(
    dataArray.map((d) => ({ ...d, variant: "gift" })),
    filename || `gift_labels_${new Date().toISOString().slice(0, 10)}.pdf`,
    { mono },
  );
}

// Old 3-per-page festive gift stack.
export function downloadGiftLabelsStackPDF(dataArray, filename) {
  if (!dataArray || !dataArray.length) return;
  const pages = [];
  for (let i = 0; i < dataArray.length; i += LABELS_PER_PAGE) {
    const group = dataArray.slice(i, i + LABELS_PER_PAGE);
    const cv = buildGiftLabelSheetCanvas(group);
    const url = cv.toDataURL("image/jpeg", 0.92);
    pages.push({ data: dataUrlToBytes(url), w: cv.width, h: cv.height });
  }
  const blob = jpegPagesToPdf(pages, 14);
  triggerDownload(
    blob,
    filename || `gift_labels_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}


/* ═══════════════════════════════════════════════════════════════════════════
   LABEL GRID — 4 labels per A4 landscape page (2×2), in colour or B&W.
   Each page is drawn on an exact A4 canvas (300 dpi) so the PDF page is A4
   edge to edge and the four labels are the same size every time.
   Three dedicated templates:
     standard — Poppins, plain tint header
     speed    — italic Poppins, hatched header, speed lines, priority callout
     gift     — Playfair Display + script, confetti, a "surprise" note
   B&W uses black text and light grey tints only (no solid fills), so it
   prints clean. Long names / addresses shrink or clamp, never grow the label.
   ═══════════════════════════════════════════════════════════════════════════ */

// Last 4 digits of an order ID (falls back to its last 4 characters).
const orderLast4 = (id) => {
  const str = String(id || "").trim();
  const digits = str.replace(/\D/g, "");
  return (digits.length >= 4 ? digits.slice(-4) : str.slice(-4)) || "—";
};
const BW_W = 1100; // label size in design px
const BW_H = 770;
const BW_INK = "#111111";
const BW_SOFT = "#4a4a4a"; // secondary text
const BW_FONT = "Poppins, 'Helvetica Neue', Arial, sans-serif";
const BW_SERIF = "'Playfair Display', Georgia, 'Times New Roman', serif";
const BW_SCRIPT = "'Dancing Script', 'Brush Script MT', cursive";
const BW_EMOJI = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
const BW_EMOJI_GREY = "grayscale(1) brightness(0.85) contrast(1.35)";

// Per-template colours. `accent` is the frame / chip / highlight colour.
const GRID_PAL = {
  mono: {
    normal: { accent: BW_INK, headA: "#efefef", headB: "#efefef" },
    speed: { accent: BW_INK, headA: "#f4f4f4", headB: "#e2e2e2" },
    gift: { accent: BW_INK, headA: "#f6f6f6", headB: "#dcdcdc" },
    thunder: { accent: BW_INK, headA: "#161616", headB: "#3a3a3a", spark: "#ffffff", ink: "#ffffff", chipFill: "#ffffff", chipInk: BW_INK },
    bolt: BW_INK,
    cod: { fill: "#ebebeb", line: BW_INK, text: BW_INK },
    paid: { line: BW_INK, text: BW_INK },
    confetti: ["#c4c4c4", "#a8a8a8", "#d6d6d6", "#8f8f8f"],
    noteTint: "#f4f4f4",
  },
  color: {
    normal: { accent: "#3730a3", headA: "#eef2ff", headB: "#eef2ff" },
    speed: { accent: "#c2410c", headA: "#fff7ed", headB: "#fed7aa" },
    gift: { accent: "#be185d", headA: "#fdf2f8", headB: "#f9a8d4" },
    thunder: { accent: "#4c1d95", headA: "#0f0a2e", headB: "#3b1d8f", spark: "#facc15", ink: "#ffffff", chipFill: "#facc15", chipInk: "#1e1b4b" },
    bolt: "#f59e0b",
    cod: { fill: "#fef3c7", line: "#b45309", text: "#78350f" },
    paid: { line: "#15803d", text: "#14532d" },
    confetti: ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#ec4899"],
    noteTint: "#fdf2f8",
  },
};

// Load the label fonts once (Poppins is global; the gift faces are added here).
let bwFontsReady = null;
function ensureBwFonts() {
  if (bwFontsReady) return bwFontsReady;
  const linkLoaded = new Promise((resolve) => {
    if (document.getElementById("bw-label-fonts")) return resolve();
    const link = document.createElement("link");
    link.id = "bw-label-fonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,800;1,700;1,800&family=Dancing+Script:wght@700&display=swap";
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
  const faces = [
    `500 20px Poppins`,
    `600 20px Poppins`,
    `700 20px Poppins`,
    `800 20px Poppins`,
    `italic 800 20px Poppins`,
    `italic 700 20px Poppins`,
    `800 20px 'Playfair Display'`,
    `italic 800 20px 'Playfair Display'`,
    `700 20px 'Dancing Script'`,
  ];
  bwFontsReady = Promise.race([
    linkLoaded.then(() => Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null)))),
    new Promise((r) => setTimeout(r, 5000)), // offline → fall back to system fonts
  ]);
  return bwFontsReady;
}

// Fill `str` on one line, shrinking from `size` down to `min` to fit `maxW`;
// adds an ellipsis if it still doesn't fit.
function bwFitText(ctx, str, x, y, maxW, { size, min, weight = "bold", align = "left", color = BW_INK, family = BW_FONT, style = "" }) {
  let s = size;
  let t = String(str || "");
  const f = (px) => `${style} ${weight} ${px}px ${family}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = color;
  for (; s >= min; s -= 1) {
    ctx.font = f(s);
    if (ctx.measureText(t).width <= maxW) break;
  }
  if (s < min) {
    s = min;
    ctx.font = f(s);
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  ctx.fillText(t, x, y);
  return s;
}

// Word-wrap into at most `maxLines` lines (last line gets an ellipsis).
// Returns the baseline of the last line drawn.
function bwWrap(ctx, str, x, y, maxW, lh, maxLines, font, color = BW_INK) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const words = String(str || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = shown[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    shown[maxLines - 1] = `${last.trimEnd()}…`;
  }
  shown.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + Math.max(0, shown.length - 1) * lh;
}

function bwRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bwBolt(ctx, x, y, h, color = BW_INK) {
  const k = h / 66;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 24 * k, y);
  ctx.lineTo(x, y + 38 * k);
  ctx.lineTo(x + 18 * k, y + 38 * k);
  ctx.lineTo(x + 9 * k, y + 66 * k);
  ctx.lineTo(x + 40 * k, y + 26 * k);
  ctx.lineTo(x + 21 * k, y + 26 * k);
  ctx.closePath();
  ctx.fill();
  if (color !== BW_INK) {
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

// One emoji glyph — greyscale on B&W labels (ctx.__mono), full colour otherwise.
function bwEmoji(ctx, ch, x, y, size) {
  ctx.save();
  ctx.font = `${size}px ${BW_EMOJI}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (ctx.__mono && "filter" in ctx) ctx.filter = BW_EMOJI_GREY;
  ctx.fillText(ch, x, y);
  ctx.restore();
}

// Emoji + text on one baseline. align: left | center | right. Returns width.
function bwLead(ctx, emoji, text, x, y, { font, size, color = BW_INK, align = "left", gap = 0.35 }) {
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `${size}px ${BW_EMOJI}`;
  const ew = emoji ? ctx.measureText(emoji).width : 0;
  const g = emoji ? size * gap : 0;
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  const total = ew + g + tw;
  let sx = x;
  if (align === "center") sx = x - total / 2;
  if (align === "right") sx = x - total;
  if (emoji === "⚡") {
    // Yellow bolt fades to near-white in greyscale — draw it as a solid shape.
    bwBolt(ctx, sx, y - size * 0.86, size * 0.95, ctx.__mono ? color : "#f59e0b");
  } else if (emoji) {
    bwEmoji(ctx, emoji, sx, y, size);
  }
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, sx + ew + g, y);
  ctx.restore();
  return total;
}

// Seeded confetti (same order → same pattern): ribbons, dots, stars, squiggles.
function drawGridConfetti(ctx, x, y, w, h, n, colors, seed = 7) {
  let s = Math.abs(seed) % 233280 || 7;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const c = colors[Math.floor(rnd() * colors.length)];
    const rot = rnd() * Math.PI;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = c;
    ctx.strokeStyle = c;
    const kind = i % 4;
    if (kind === 0) {
      ctx.fillRect(-7, -3, 14, 6);
    } else if (kind === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 2) {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 2.6 : 6.5;
        const a = (Math.PI * k) / 5;
        ctx[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.quadraticCurveTo(-4.5, -6, 0, 0);
      ctx.quadraticCurveTo(4.5, 6, 9, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

const seedOf = (str) =>
  String(str || "").split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 233280, 17);

// Header backgrounds — light tints only.
function bwHeaderBg(ctx, variant, x, y, w, h, P, seed) {
  const tone = P[variant];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = tone.headA;
  ctx.fillRect(x, y, w, h);
  if (variant === "thunder") {
    // Night-storm band: deep gradient, a soft glow and slanted rain.
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, tone.headA);
    g.addColorStop(0.55, tone.headB);
    g.addColorStop(1, tone.headA);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    if (!ctx.__mono) {
      const rg = ctx.createRadialGradient(x + w * 0.62, y + h * 0.4, 4, x + w * 0.62, y + h * 0.4, w * 0.28);
      rg.addColorStop(0, "rgba(250,204,21,0.28)");
      rg.addColorStop(1, "rgba(250,204,21,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(x, y, w, h);
    }
    const rnd = (() => {
      let v = (seed || 7) % 233280;
      return () => ((v = (v * 9301 + 49297) % 233280) / 233280);
    })();
    ctx.strokeStyle = ctx.__mono ? "rgba(255,255,255,0.22)" : "rgba(191,219,254,0.35)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let i = 0; i < w / 14; i++) {
      const rx = x + rnd() * w;
      const ry = y + rnd() * h;
      const len = 10 + rnd() * 16;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.35, ry + len);
      ctx.stroke();
    }
  }
  if (variant === "speed") {
    // Diagonal racing hatch.
    ctx.strokeStyle = tone.headB;
    ctx.globalAlpha = ctx.__mono ? 1 : 0.55;
    ctx.lineWidth = 12;
    for (let i = -h; i < w + h; i += 30) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + h, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Bunting garland: a drooping string with little triangle flags.
function drawBunting(ctx, x, y, w, colors, mono) {
  const n = Math.max(6, Math.floor(w / 46));
  const sag = 14;
  const at = (t) => [x + t * w, y + Math.sin(t * Math.PI) * sag];
  ctx.save();
  ctx.strokeStyle = mono ? "#9a9a9a" : "#d4a5b8";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [px, py] = at(i / 40);
    ctx[i ? "lineTo" : "moveTo"](px, py);
  }
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const t0 = (i + 0.15) / n;
    const t1 = (i + 0.85) / n;
    const [ax, ay] = at(t0);
    const [bx, by] = at(t1);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo((ax + bx) / 2, (ay + by) / 2 + 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Forked lightning bolt from (x, y) down to y + h, seeded so it's stable.
function drawLightning(ctx, x, y, h, color, seed, width = 4) {
  let v = (seed || 11) % 233280;
  const rnd = () => ((v = (v * 9301 + 49297) % 233280) / 233280);
  const pts = [[x, y]];
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const px = x + (rnd() - 0.5) * h * 0.55 + (i % 2 ? h * 0.12 : -h * 0.08);
    pts.push([px, y + (h * i) / steps]);
  }
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineJoin = "miter";
  ctx.lineCap = "round";
  if (!ctx.__mono) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
  }
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  // Small fork off the second joint.
  const [fx, fy] = pts[2];
  ctx.lineWidth = width * 0.55;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + h * 0.18, fy + h * 0.2);
  ctx.lineTo(fx + h * 0.12, fy + h * 0.34);
  ctx.stroke();
  ctx.restore();
}

// "THUNDER 1-DAY" chip text and "Tue 25 Nov" deliver-by date from the
// saved Delivery Type ("Thunder 1-day · Faster Delivery (… by Tue 25 Nov)").
const thunderInfo = (data) => {
  const s = String(data.deliveryType || "");
  const d = (s.match(/thunder\s*(\d)-?day/i) || [])[1];
  const by = (s.match(/by\s+([A-Za-z]{3}\s+\d{1,2}\s+[A-Za-z]{3})/i) || [])[1];
  return { chip: d ? `THUNDER ${d}-DAY` : "THUNDER", by: by || "" };
};

const GRID_TEMPLATES = {
  normal: {
    frame: 3,
    brand: `800 40px ${BW_FONT}`,
    tagEmoji: "📚",
    tagline: "Books, delivered with care",
    tagFont: `600 17px ${BW_FONT}`,
    chipEmoji: "📦",
    chip: "SHIPPING LABEL",
    chipFont: `800 21px ${BW_FONT}`,
    name: { family: BW_FONT, style: "", weight: "800" },
  },
  speed: {
    frame: 5,
    brand: `italic 800 40px ${BW_FONT}`,
    tagEmoji: "🚀",
    tagline: "Priority parcel",
    tagFont: `italic 700 18px ${BW_FONT}`,
    chipEmoji: "⚡",
    chip: "EXPRESS · SPEED POST",
    chipFont: `italic 800 21px ${BW_FONT}`,
    name: { family: BW_FONT, style: "italic", weight: "800" },
  },
  thunder: {
    frame: 5,
    brand: `italic 900 40px ${BW_FONT}`,
    tagEmoji: "⛈️",
    tagline: "Thunder delivery · 24/48h",
    tagFont: `italic 800 18px ${BW_FONT}`,
    chipEmoji: "⚡",
    chip: "THUNDER",
    chipFont: `italic 900 21px ${BW_FONT}`,
    name: { family: BW_FONT, style: "italic", weight: "800" },
  },
  gift: {
    frame: 3,
    brand: `italic 800 42px ${BW_SERIF}`,
    tagEmoji: "🎀",
    tagline: "A little surprise inside",
    tagFont: `700 27px ${BW_SCRIPT}`,
    chipEmoji: "🎁",
    chip: "GIFT PARCEL",
    chipFont: `800 22px ${BW_SERIF}`,
    name: { family: BW_SERIF, style: "", weight: "800" },
  },
};

// The template a label uses: data.variant forces one ("gift" / "speed"),
// otherwise gift → speed → standard.
// Thunder orders use the storm template unless the gift template is forced
// (or the order is a gift and no template is forced).
const labelVariant = (data) =>
  data.variant === "gift"
    ? "gift"
    : data.isThunder && !(data.isGift && data.variant !== "speed")
      ? "thunder"
      : data.variant === "speed"
        ? "speed"
        : data.isGift
          ? "gift"
          : data.isFaster
            ? "speed"
            : "normal";

function drawGridLabel(ctx, data, { mono = true, width, height, barcode = false } = {}) {
  // width > BW_W draws a wider label (6-up landscape) — the address column
  // and the strips stretch to fill it; the height stays BW_H.
  const W = width || BW_W;
  // height > BW_H draws a taller label (6-up, 3 × 2): the address runs the
  // full width and a big map QR fills the band above the payment strip.
  const H = height || BW_H;
  const tall = H > BW_H;
  const P = mono ? GRID_PAL.mono : GRID_PAL.color;
  ctx.__mono = mono;
  const isCOD = !!data.isCOD;
  const variant = labelVariant(data);
  const T = GRID_TEMPLATES[variant];
  const A = P[variant].accent;
  const seed = seedOf(data.orderId);
  const M = 10; // frame inset
  const PAD = 34; // content padding inside the frame
  const L = M + PAD;
  const R = W - M - PAD;

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);

  // ── Header band (light tint, clipped to the rounded frame) ──
  const HB = 92;
  ctx.save();
  bwRoundRect(ctx, M, M, W - 2 * M, H - 2 * M, 18);
  ctx.clip();
  bwHeaderBg(ctx, variant, M, M, W - 2 * M, HB, P, seed);
  if (variant === "thunder") {
    ctx.fillStyle = mono ? BW_INK : P.thunder.spark;
    ctx.fillRect(M, M + HB - 2, W - 2 * M, 5);
  } else {
    ctx.fillStyle = A;
    ctx.fillRect(M, M + HB - 1, W - 2 * M, 2);
  }
  ctx.restore();

  // Frame (gift gets an inner dashed "gift tag" line)
  ctx.save();
  ctx.strokeStyle = A;
  ctx.lineWidth = T.frame;
  bwRoundRect(ctx, M, M, W - 2 * M, H - 2 * M, 18);
  ctx.stroke();
  if (variant === "gift") {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = mono ? "#8a8a8a" : "#f472b6";
    ctx.setLineDash([8, 6]);
    bwRoundRect(ctx, M + 9, M + HB + 9, W - 2 * M - 18, H - 2 * M - HB - 18, 12);
    ctx.stroke();
  }
  ctx.restore();

  // Brand + tagline
  ctx.save();
  ctx.fillStyle = variant === "thunder" ? P.thunder.ink : BW_INK;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = T.brand;
  ctx.fillText("TheBookX", L, M + 60);
  const brandW = ctx.measureText("TheBookX").width;
  ctx.restore();
  bwLead(ctx, T.tagEmoji, T.tagline, L + brandW + 20, M + 58, {
    font: T.tagFont,
    size: 20,
    color: variant === "gift" ? (mono ? "#2a2a2a" : A) : variant === "thunder" ? (mono ? "#e5e5e5" : "#fde68a") : BW_SOFT,
  });

  // Type chip (white pill, accent outline)
  const th = variant === "thunder" ? thunderInfo(data) : null;
  const chipText = th ? th.chip : T.chip;
  ctx.save();
  ctx.font = T.chipFont;
  const chipTextW = ctx.measureText(chipText).width;
  ctx.font = `26px ${BW_EMOJI}`;
  const chipEmojiW = ctx.measureText(T.chipEmoji).width;
  ctx.restore();
  const chipW = chipEmojiW + 10 + chipTextW + 40;
  const chipH = 52;
  const chipX = R - chipW;
  const chipY = M + (HB - chipH) / 2;
  ctx.save();
  ctx.fillStyle = th ? P.thunder.chipFill : "#fff";
  ctx.strokeStyle = th ? P.thunder.chipFill : A;
  ctx.lineWidth = 2.5;
  if (th && !mono) {
    ctx.shadowColor = "rgba(250,204,21,0.7)";
    ctx.shadowBlur = 18;
  }
  bwRoundRect(ctx, chipX, chipY, chipW, chipH, chipH / 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.restore();
  bwLead(ctx, T.chipEmoji, chipText, chipX + 20, chipY + 35, { font: T.chipFont, size: 26, gap: 0.38, color: th ? P.thunder.chipInk : A });

  // Thunder: forked lightning in the gap between the tagline and the chip.
  if (th) {
    ctx.save();
    ctx.font = T.tagFont;
    const tagEnd = L + brandW + 20 + 30 + ctx.measureText(T.tagline).width;
    ctx.restore();
    const gx = tagEnd + 24;
    const gw = chipX - 40 - gx;
    const n = Math.max(0, Math.min(4, Math.floor(gw / 60)));
    for (let i = 0; i < n; i++) {
      const bx = gx + (gw * (i + 0.5)) / n;
      drawLightning(ctx, bx, M + 10 + (i % 2) * 8, HB - 30 - (i % 2) * 10, P.thunder.spark, seed + i * 31, i % 2 ? 3 : 4);
    }
  }

  // Gift: confetti burst in the free space between the tagline and the chip.
  if (variant === "gift") {
    ctx.save();
    ctx.font = T.tagFont;
    const tagEnd = L + brandW + 20 + 30 + ctx.measureText(T.tagline).width;
    ctx.restore();
    const gx = tagEnd + 16;
    const gw = chipX - 16 - gx;
    if (gw > 40) {
      ctx.save();
      ctx.globalAlpha = mono ? 1 : 0.85;
      drawGridConfetti(ctx, gx, M + 8, gw, HB - 16, Math.round(gw / 9), P.confetti, seed);
      ctx.restore();
    }
  }

  // Speed lines trailing into the chip.
  if (variant === "speed" || variant === "thunder") {
    ctx.save();
    ctx.strokeStyle = variant === "thunder" ? (mono ? "#bdbdbd" : "#fde047") : mono ? "#7a7a7a" : "#fb923c";
    ctx.lineCap = "round";
    [[0, 70, 3], [12, 46, 2.5], [-12, 46, 2.5]].forEach(([dy, len, lw]) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(chipX - 14 - len, chipY + chipH / 2 + dy);
      ctx.lineTo(chipX - 14, chipY + chipH / 2 + dy);
      ctx.stroke();
    });
    ctx.restore();
  }

  // ── Right column: QR (gift → unwrap the message; customer pinned a map →
  // their map for the delivery agent; else → rate us) ──
  const giftQr = variant === "gift" && data.giftQrUrl;
  const pinUrl = String(data.locationUrl || "").trim();
  const reviewQr = !giftQr && !pinUrl;
  // The pinned link printed as text too (scheme and "www." dropped).
  const pinText = pinUrl.replace(/^https?:\/\/(www\.)?/i, "");
  const mapUrl = pinUrl || REVIEW_URL;
  // Five outline stars centred on cx.
  const stars = (cx, cy, sr, sGap) => {
    let sx = cx - (5 * sr * 2 + 4 * sGap) / 2 + sr;
    for (let i = 0; i < 5; i++) {
      drawStarOutline(ctx, sx, cy, sr, mono ? BW_INK : "#f59e0b", 2);
      sx += sr * 2 + sGap;
    }
  };
  const y = M + HB + 44;
  const qInk = giftQr ? A : BW_INK;
  const qrBox = (qx, qTop, qSize) => {
    ctx.save();
    ctx.strokeStyle = qInk;
    ctx.lineWidth = 2;
    bwRoundRect(ctx, qx - 8, qTop - 8, qSize + 16, qSize + 16, 10);
    ctx.stroke();
    ctx.restore();
    drawQrCode(ctx, giftQr ? data.giftQrUrl : mapUrl, qx, qTop, qSize);
  };
  const qSize = W > BW_W ? 236 : 200;
  const qx = tall ? R : R - qSize;
  if (!tall) {
    if (giftQr || reviewQr) {
      bwLead(ctx, giftQr ? "💌" : "⭐", giftQr ? "SCAN TO UNWRAP" : "SCAN & RATE US", qx + qSize / 2, y, {
        font: `800 15px ${BW_FONT}`,
        size: 16,
        align: "center",
        color: giftQr ? A : BW_INK,
      });
    }
    const qTop = giftQr || reviewQr ? y + 18 : y - 14;
    qrBox(qx, qTop, qSize);
    if (giftQr) {
      bwLead(ctx, "✨", "a message awaits", qx + qSize / 2, qTop + qSize + 40, {
        font: `700 24px ${BW_SCRIPT}`,
        size: 18,
        align: "center",
        color: mono ? "#2a2a2a" : A,
      });
    } else if (reviewQr) {
      stars(qx + qSize / 2, qTop + qSize + 34, 12, 9);
    } else {
      ctx.save();
      bwFitText(ctx, "SCAN FOR CUSTOMER MAP", qx + qSize / 2, qTop + qSize + 38, qSize + 16, {
        size: 18,
        min: 12,
        weight: "800",
        align: "center",
      });
      bwFitText(ctx, pinText, qx + qSize / 2, qTop + qSize + 62, qSize + 16, {
        size: 14,
        min: 11,
        weight: "600",
        color: BW_SOFT,
        align: "center",
      });
      ctx.restore();
    }
  }

  // ── Left column (full width on tall labels): DELIVER TO ──
  const colW = tall ? R - L : qx - 36 - L;
  // Home / Office / Other tag after the heading, e.g. "DELIVER TO · OFFICE".
  const addrType = String(data.addressType || "").trim().toUpperCase();
  bwLead(ctx, "📍", `${variant === "gift" ? "A GIFT FOR" : "DELIVER TO"}${addrType ? ` · ${addrType}` : ""}`, L, y, {
    font: `800 16px ${BW_FONT}`,
    size: 17,
    color: BW_SOFT,
  });
  bwFitText(ctx, data.customerName || "—", L, y + 54, colW, {
    size: variant === "gift" ? 50 : 48,
    min: 30,
    ...T.name,
  });

  const cleanAddress = String(data.customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, "")
    .replace(/\s*,\s*$/, "")
    .trim();
  const city = String(data.customerCity || "").trim();
  const state = String(data.customerState || "").trim();
  // Address at the same size as the City, State — PIN line below it, so the
  // whole block reads as one. City and state go only on that line (not here
  // too), so they aren't printed twice.
  let ay = bwWrap(ctx, cleanAddress, L, y + 96, colW, 34, tall ? 4 : 3, `700 30px ${BW_FONT}`, "#222");

  // City, State — PIN on one bold line (the PIN is what sorting offices read).
  ay += 40;
  const pin = String(data.customerPincode || "").trim();
  const cityState = [city, state].filter(Boolean).join(", ");
  const placeLine = [cityState, pin].filter(Boolean).join(" — ");
  if (placeLine) bwFitText(ctx, placeLine, L, ay, colW, { size: 30, min: 20, weight: "800" });

  // Phone(s) in a bordered "Call before delivery" box — some postmen skip the
  // call and the parcel comes back undelivered.
  const fmtPh = (p) => {
    const d = String(p || "").replace(/\D/g, "").slice(-10);
    return d ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : "";
  };
  const phones = [fmtPh(data.customerPhone), fmtPh(data.customerAltPhone)].filter(Boolean).join("  /  ");
  let infoEnd = ay;
  if (phones) {
    const boxTop = ay + 12;
    const boxH = 90;
    const ink = mono ? BW_INK : A;
    ctx.save();
    ctx.fillStyle = mono ? "#f2f2f2" : "#fff";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    bwRoundRect(ctx, L, boxTop, colW, boxH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Heading at the same size as the numbers below it.
    bwEmoji(ctx, "📞", L + 16, boxTop + 37, 26);
    bwFitText(ctx, "Call before delivering to the customer", L + 54, boxTop + 38, colW - 70, {
      size: 30,
      min: 20,
      weight: "800",
      color: ink,
    });
    bwFitText(ctx, phones, L + 16, boxTop + 76, colW - 32, { size: 30, min: 20, weight: "800" });
    infoEnd = boxTop + boxH;
  }

  const payY = tall ? H - 284 : 486;
  // Tall label: a big QR on the right of the band between the phone box and
  // the payment strip, its caption on the left.
  if (tall) {
    const bTop = infoEnd + 30;
    const bH = payY - 24 - bTop;
    const qs = Math.max(160, Math.min(340, bH - 16));
    const qxT = R - 8 - qs;
    const qTopT = bTop + 8 + Math.max(0, (bH - 16 - qs) / 2);
    qrBox(qxT, qTopT, qs);
    const tw = qxT - 40 - L;
    const cy = qTopT + qs / 2;
    ctx.save();
    if (giftQr) {
      bwLead(ctx, "💌", "SCAN TO UNWRAP", L, cy - 6, { font: `800 34px ${BW_FONT}`, size: 34, color: A });
      bwLead(ctx, "✨", "a message awaits", L, cy + 44, {
        font: `700 34px ${BW_SCRIPT}`,
        size: 24,
        color: mono ? "#2a2a2a" : A,
      });
    } else if (reviewQr) {
      bwEmoji(ctx, "⭐", L, cy - 34, 34);
      bwFitText(ctx, "SCAN &", L + 48, cy - 34, tw - 48, { size: 36, min: 22, weight: "800" });
      bwFitText(ctx, "RATE US", L, cy + 14, tw, { size: 46, min: 26, weight: "900" });
      ctx.save();
      const sr = 15;
      let sx = L + sr;
      for (let i = 0; i < 5; i++) {
        drawStarOutline(ctx, sx, cy + 50, sr, mono ? BW_INK : "#f59e0b", 2.5);
        sx += sr * 2 + 10;
      }
      ctx.restore();
      bwFitText(ctx, "Tell us how your books arrived", L, cy + 94, tw, { size: 20, min: 13, weight: "600", color: BW_SOFT });
    } else {
      bwEmoji(ctx, "📍", L, cy - 34, 34);
      bwFitText(ctx, "SCAN FOR", L + 48, cy - 34, tw - 48, { size: 36, min: 22, weight: "800" });
      bwFitText(ctx, "CUSTOMER MAP", L, cy + 14, tw, { size: 46, min: 26, weight: "900" });
      bwFitText(
        ctx,
        "Location pinned by the customer · opens Google Maps",
        L,
        cy + 54,
        tw,
        { size: 20, min: 13, weight: "600", color: BW_SOFT },
      );
      bwFitText(ctx, pinText, L, cy + 84, tw, { size: 20, min: 12, weight: "700", color: mono ? BW_INK : A });
      // Arrow pointing at the QR.
      ctx.strokeStyle = mono ? BW_INK : A;
      ctx.fillStyle = mono ? BW_INK : A;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      const ax0 = qxT - 120;
      const ax1 = qxT - 30;
      if (ax0 > L + 330) {
        ctx.beginPath();
        ctx.moveTo(ax0, cy);
        ctx.lineTo(ax1, cy);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax1 + 6, cy);
        ctx.lineTo(ax1 - 12, cy - 11);
        ctx.lineTo(ax1 - 12, cy + 11);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
  // Gift: a bunting garland in the space above the payment strip.
  if (variant === "gift" && !tall) {
    const bTop = infoEnd + 26;
    if (bTop + 40 < payY) drawBunting(ctx, L, bTop, colW, P.confetti, mono);
  }
  // Thunder: an electric zigzag with small bolts in the space above payment.
  if (variant === "thunder" && !tall) {
    const zy = (infoEnd + payY) / 2;
    if (payY - infoEnd > 50) {
      ctx.save();
      ctx.strokeStyle = mono ? "#555" : "#7c3aed";
      ctx.lineWidth = 3;
      ctx.lineJoin = "miter";
      if (!mono) {
        ctx.shadowColor = "rgba(250,204,21,0.8)";
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      const step = 26;
      for (let zx = L, i = 0; zx <= L + colW; zx += step, i++) {
        const py = zy + (i % 2 ? -9 : 9);
        if (i === 0) ctx.moveTo(zx, py);
        else ctx.lineTo(zx, py);
      }
      ctx.stroke();
      ctx.restore();
      [0.18, 0.5, 0.82].forEach((f) => bwBolt(ctx, L + colW * f - 12, zy - 20, 40, mono ? BW_INK : P.thunder.spark));
    }
  }

  // ── Payment strip (full width): tint for COD, outline for prepaid ──
  const payH = 88;
  const payW = R - L;
  const pay = isCOD ? P.cod : P.paid;
  ctx.save();
  ctx.strokeStyle = pay.line;
  ctx.lineWidth = isCOD ? 3.5 : 2.5;
  bwRoundRect(ctx, L, payY, payW, payH, 14);
  ctx.fillStyle = isCOD ? P.cod.fill : "#fff";
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (isCOD) {
    bwLead(ctx, "💵", "COLLECT ON DELIVERY", L + 26, payY + 30, { font: `800 17px ${BW_FONT}`, size: 19, color: pay.text });
    ctx.save();
    ctx.fillStyle = pay.text;
    ctx.textAlign = "left";
    ctx.font = `800 40px ${BW_FONT}`;
    ctx.fillText(`₹ ${Number(data.codAmount || 0).toLocaleString("en-IN")} /-`, L + 26, payY + 74);
    // Payment kind, right side: "₹99 PAID" (advance taken online, collect the
    // rest) or "FULL COD" (nothing paid yet), as a filled pill.
    const adv = Math.round(Number(data.advanceAmt) || 0);
    const kind = adv > 0 ? `₹${adv} PAID ONLINE` : "FULL COD";
    ctx.font = `800 19px ${BW_FONT}`;
    const kW = ctx.measureText(kind).width + 28;
    const kH = 34;
    bwRoundRect(ctx, R - 22 - kW, payY + 14, kW, kH, kH / 2);
    ctx.fillStyle = adv > 0 ? (ctx.__mono ? "#fff" : "#dcfce7") : pay.text;
    ctx.fill();
    if (adv > 0) {
      ctx.strokeStyle = ctx.__mono ? BW_INK : "#16a34a";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = adv > 0 ? (ctx.__mono ? BW_INK : "#15803d") : "#fff";
    ctx.textAlign = "center";
    ctx.fillText(kind, R - 22 - kW / 2, payY + 38);
    ctx.textAlign = "right";
    ctx.font = `500 17px ${BW_FONT}`;
    ctx.fillStyle = BW_SOFT;
    ctx.fillText(adv > 0 ? "Collect the rest · cash or UPI" : "Cash or UPI to the delivery agent", R - 26, payY + 72);
    ctx.restore();
  } else {
    bwLead(ctx, "✅", "PAYMENT", L + 26, payY + 30, { font: `800 17px ${BW_FONT}`, size: 19, color: BW_SOFT });
    ctx.save();
    ctx.fillStyle = pay.text;
    ctx.textAlign = "left";
    ctx.font = `800 36px ${BW_FONT}`;
    ctx.fillText("FULLY PREPAID", L + 26, payY + 72);
    ctx.textAlign = "right";
    ctx.font = `800 22px ${BW_FONT}`;
    ctx.fillText("DO NOT COLLECT", R - 26, payY + 40);
    ctx.font = `500 17px ${BW_FONT}`;
    ctx.fillStyle = BW_SOFT;
    ctx.fillText("Already paid online", R - 26, payY + 64);
    ctx.restore();
  }

  // ── Note row: template-specific ──
  const nY = payY + payH + 12;
  const nH = 50;
  const dn = deliveryNoteFor(data.note);
  if (variant === "thunder") {
    // Storm band: same night sky as the header, bolt + deliver-by line.
    ctx.save();
    bwRoundRect(ctx, L, nY, payW, nH, 12);
    ctx.clip();
    bwHeaderBg(ctx, "thunder", L, nY, payW, nH, P, seed + 5);
    ctx.restore();
    bwBolt(ctx, L + 16, nY + 9, 32, mono ? "#ffffff" : P.thunder.spark);
    const msg = dn.isCustomer
      ? `THUNDER · Note: ${dn.text}`
      : `THUNDER${th.by ? ` · DELIVER BY ${th.by.toUpperCase()}` : ""} — Speed Post 24/48. Deliver first, do not return.`;
    bwFitText(ctx, msg, L + 58, nY + 33, payW - 74, { size: 19, min: 13, weight: "800", style: "italic", color: mono ? "#ffffff" : "#fef9c3" });
  } else if (variant === "speed") {
    // Hatched priority callout.
    ctx.save();
    bwRoundRect(ctx, L, nY, payW, nH, 12);
    ctx.clip();
    bwHeaderBg(ctx, "speed", L, nY, payW, nH, P, seed);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = A;
    ctx.lineWidth = 2;
    bwRoundRect(ctx, L, nY, payW, nH, 12);
    ctx.stroke();
    ctx.restore();
    const msg = dn.isCustomer
      ? `PRIORITY · Note: ${dn.text}`
      : "PRIORITY — deliver first. Do not return. प्राथमिकता से डिलीवर करें।";
    bwBolt(ctx, L + 18, nY + 9, 32, mono ? BW_INK : P.bolt);
    bwFitText(ctx, msg, L + 56, nY + 33, payW - 72, { size: 19, min: 13, weight: "800", style: "italic", color: mono ? BW_INK : "#7c2d12" });
  } else if (variant === "gift") {
    // Celebration strip: tinted box sprinkled with confetti behind the note.
    ctx.save();
    bwRoundRect(ctx, L, nY, payW, nH, 12);
    ctx.clip();
    ctx.fillStyle = P.noteTint;
    ctx.fillRect(L, nY, payW, nH);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = mono ? "#9a9a9a" : "#f472b6";
    ctx.lineWidth = 1.5;
    bwRoundRect(ctx, L, nY, payW, nH, 12);
    ctx.stroke();
    ctx.restore();
    const left = bwLead(ctx, "🎉", "Surprise! A story picked just for you", L + 16, nY + 35, {
      font: `700 29px ${BW_SCRIPT}`,
      size: 24,
      color: mono ? BW_INK : "#831843",
    });
    bwLead(ctx, "🎊", "", L + 16 + left + 10, nY + 35, { font: `700 29px ${BW_SCRIPT}`, size: 24, gap: 0 });
    const right = bwLead(ctx, "🤲", "Handle with care", R - 16, nY + 33, {
      font: `italic 800 17px ${BW_SERIF}`,
      size: 19,
      align: "right",
      color: BW_SOFT,
    });
    const cx0 = L + 16 + left + 52;
    const cw0 = R - 16 - right - 18 - cx0;
    if (cw0 > 30) {
      ctx.save();
      ctx.globalAlpha = mono ? 1 : 0.8;
      drawGridConfetti(ctx, cx0, nY + 6, cw0, nH - 12, Math.round(cw0 / 10), P.confetti, seed + 99);
      ctx.restore();
    }
  } else {
    const msg = dn.isCustomer
      ? `Note: ${dn.text}`
      : "Deliver to the customer — do not return. ग्राहक को ही डिलीवर करें, वापस न लौटाएँ।";
    bwEmoji(ctx, dn.isCustomer ? "📝" : "🙏", L, nY + 22, 20);
    bwWrap(ctx, msg, L + 32, nY + 22, payW - 32, 22, 2, `700 17px ${BW_FONT}`);
  }

  // ── Books in this parcel (small, one line, each title capped) — helps the
  // packer cross-check. Gift labels too.
  const books = Array.isArray(data.books) ? data.books : [];
  if (books.length) {
    const cap = books.length > 4 ? 16 : books.length > 2 ? 22 : 32;
    const short = (t) => {
      const v = String(t || "").replace(/\s+/g, " ").trim();
      return v.length > cap ? `${v.slice(0, cap - 1).trim()}…` : v;
    };
    const txt = books
      .map((b) => `${short(b.name)}${Number(b.qty) > 1 ? ` ×${b.qty}` : ""}`)
      .join("  ·  ");
    // Bookmarks: "BM 2" at the end of the books line (only when ordered).
    const bmQty = Number(data.bookmarkQty) || 0;
    let bmW = 0;
    if (bmQty > 0) {
      const bm = `BM ${bmQty}`;
      ctx.save();
      ctx.font = `800 16px ${BW_FONT}`;
      bmW = ctx.measureText(bm).width + 20;
      ctx.fillStyle = BW_INK;
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(bm, R, nY + nH + 21);
      ctx.restore();
    }
    bwEmoji(ctx, "📚", L, nY + nH + 20, 15);
    const line = `${books.length} book${books.length === 1 ? "" : "s"}: ${txt}`;
    bwFitText(ctx, line, L + 26, nY + nH + 21, payW - 26 - bmW, {
      size: 15,
      min: 10,
      weight: "600",
      color: "#333",
    });
  }

  // ── Footer: FROM (left) · Order ID (right) ──
  const fy = H - M - 62;
  ctx.save();
  ctx.strokeStyle = "#8a8a8a";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(L, fy - 24);
  ctx.lineTo(R, fy - 24);
  ctx.stroke();
  ctx.restore();
  // Order ID: the last 4 digits big in a highlighted box (easy to match a
  // label to its parcel while sticking), the full ID small beside it.
  const oid = String(data.orderId || "—");
  const last4 = orderLast4(data.orderId);
  ctx.save();
  ctx.font = `800 46px ${BW_FONT}`;
  const l4W = ctx.measureText(`#${last4}`).width;
  const boxW = l4W + 32;
  const boxH = 64;
  const boxX = R - boxW;
  const boxY = fy - 18;
  ctx.fillStyle = mono ? BW_INK : "#fde047";
  ctx.strokeStyle = BW_INK;
  ctx.lineWidth = 3;
  bwRoundRect(ctx, boxX, boxY, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = mono ? "#fff" : BW_INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${last4}`, boxX + boxW / 2, boxY + boxH / 2 + 2);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  ctx.font = `600 14px ${BW_FONT}`;
  let fullW = ctx.measureText(oid).width;
  // Barcode labels: a Code 128 of the full order ID (scanned on the Scan
  // orders page) with the ID printed small under it, left of the #last4 box.
  if (barcode && data.orderId) {
    const bw = 530; // 3 modules wide per bar for an order ID: ~0.37 mm on 4-up print
    const bx = boxX - 14 - bw;
    const by = boxY - 6;
    const drawn = drawCode128(ctx, String(data.orderId).trim(), bx, by, bw, boxH - 8, { color: "#000", align: "right" });
    ctx.fillStyle = "#222";
    ctx.textAlign = "center";
    ctx.font = `700 13px ${BW_FONT}`;
    ctx.fillText(oid, boxX - 14 - drawn / 2, by + boxH + 10);
    ctx.restore();
    fullW = drawn - 14;
  } else {
  ctx.fillStyle = BW_SOFT;
  ctx.font = `700 12px ${BW_FONT}`;
  ctx.fillText("ORDER ID", boxX - 14, fy);
  ctx.fillStyle = "#333";
  ctx.font = `600 14px ${BW_FONT}`;
  ctx.fillText(oid, boxX - 14, fy + 24);
  ctx.restore();
  }
  const oidW = boxW + 14 + Math.max(fullW, 60);
  const fromW = R - L - oidW - 40;
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = BW_SOFT;
  ctx.font = `800 13px ${BW_FONT}`;
  ctx.fillText("FROM", L, fy);
  ctx.restore();
  bwFitText(ctx, `TheBookX · ${SENDER.addressLines.join(", ")}`, L + 52, fy, fromW - 52, {
    size: 15,
    min: 11,
    weight: "500",
    color: "#222",
  });
  bwLead(ctx, "☎️", `Seller help: ${SENDER.mobile}`, L, fy + 26, { font: `700 15px ${BW_FONT}`, size: 14, gap: 0.3 });
}

// ── Barcode labels: bordered form layout ──
// Used only for barcode labels (Scan orders flow). Drawn straight in page
// pixels (300 dpi) from millimetre sizes, so print sizes are exact:
// TheBookX header → TO | Deliver to → Name → Address → Call before delivery →
// Collect ₹ / Prepaid with the order barcode on the right → books, note,
// From, Seller, the BNPL posting line, with the QR at the end.
const BNPL_LINE = "BNPL : MATUNGA : CID : 1479752753"; // India Post booking office and customer ID
const MM = 300 / 25.4;
const FORM_KIND = {
  normal: { chip: "SHIPPING LABEL", tag: "Books, delivered with care" },
  speed: { chip: "EXPRESS · SPEED POST", tag: "Priority parcel", bolt: true },
  thunder: { chip: "THUNDER · 24/48 H", tag: "Thunder delivery", bolt: true },
  gift: { chip: "GIFT PARCEL", tag: "A little surprise inside", emoji: "🎁" },
};
const formPhone = (p) => {
  const d = String(p || "").replace(/\D/g, "").slice(-10);
  return d ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : "";
};

// Word-wrap styled runs ([{ text, font, color, sep }]) into lines of maxW.
// Returns { lines: [[{ text, font, color, x }]], count } — at most maxLines,
// the last one ending in "…" if cut.
function formRuns(ctx, runs, maxW, maxLines) {
  const words = [];
  runs.forEach((r) => {
    if (r.sep) {
      words.push({ ...r, text: "|", pad: 1.2 * MM, glue: true });
      return;
    }
    String(r.text)
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => words.push({ ...r, text: w }));
  });
  const lines = [[]];
  let x = 0;
  const space = (f) => {
    ctx.font = f;
    return ctx.measureText(" ").width;
  };
  words.forEach((w) => {
    ctx.font = w.font;
    const ww = ctx.measureText(w.text).width;
    const line = lines[lines.length - 1];
    const gap = line.length ? (w.glue || line[line.length - 1].glue ? w.pad || line[line.length - 1].pad : space(w.font)) : 0;
    if (line.length && x + gap + ww > maxW) {
      lines.push([]);
      x = 0;
      if (w.glue) return; // never start a line with a divider
      lines[lines.length - 1].push({ ...w, x: 0, w: ww });
      x = ww;
      return;
    }
    line.push({ ...w, x: x + gap, w: ww });
    x += gap + ww;
  });
  const out = lines.filter((l) => l.length);
  // Drop a divider left dangling at a line end.
  out.forEach((l) => {
    while (l.length && l[l.length - 1].glue) l.pop();
  });
  if (out.length > maxLines) {
    const last = out[maxLines - 1];
    const tail = last[last.length - 1];
    ctx.font = tail.font;
    let t = tail.text;
    while (t.length > 1 && tail.x + ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    tail.text = `${t}…`;
    out.length = maxLines;
  }
  return out;
}

// Border drawn OUTSIDE the label, in the blank gap around it, so the label's own
// layout and barcode sizes never change. Black & white, tells the parcel type
// apart at a glance: Thunder = lightning, Express = rail track, Gift = ribbon.
const DECO = 2.6 * MM;
// Evenly spaced points along a rounded rect: [x, y, normalX, normalY].
function rectWalk(x, y, w, h, rad, step) {
  const arc = (Math.PI / 2) * rad;
  const legs = [
    [w - 2 * rad, (t) => [x + rad + t, y, 0, -1]],
    [arc, (t) => arcPt(x + w - rad, y + rad, -Math.PI / 2 + t / rad)],
    [h - 2 * rad, (t) => [x + w, y + rad + t, 1, 0]],
    [arc, (t) => arcPt(x + w - rad, y + h - rad, t / rad)],
    [w - 2 * rad, (t) => [x + w - rad - t, y + h, 0, 1]],
    [arc, (t) => arcPt(x + rad, y + h - rad, Math.PI / 2 + t / rad)],
    [h - 2 * rad, (t) => [x, y + h - rad - t, -1, 0]],
    [arc, (t) => arcPt(x + rad, y + rad, Math.PI + t / rad)],
  ];
  function arcPt(cx, cy, a) {
    return [cx + rad * Math.cos(a), cy + rad * Math.sin(a), Math.cos(a), Math.sin(a)];
  }
  const total = legs.reduce((n, l) => n + l[0], 0);
  const n = Math.round(total / step);
  const out = [];
  for (let i = 0; i < n; i++) {
    let t = ((i + 0.5) * total) / n;
    const leg = legs.find((l) => (t <= l[0] ? true : ((t -= l[0]), false)));
    if (leg) out.push(leg[1](t));
  }
  return out;
}
function drawDecoBorder(ctx, v, W, H, rad) {
  if (v === "normal") return;
  const band = () => {
    // The ring from just inside the label's frame to DECO outside it.
    const i = 0.3 * MM;
    const p = new Path2D();
    p.roundRect(-DECO, -DECO, W + 2 * DECO, H + 2 * DECO, rad + DECO);
    p.roundRect(i, i, W - 2 * i, H - 2 * i, rad - i);
    return p;
  };
  const mid = (step) => rectWalk(-DECO / 2, -DECO / 2, W + DECO, H + DECO, rad + DECO / 2, step);
  ctx.save();
  ctx.fillStyle = BW_INK;
  ctx.strokeStyle = BW_INK;
  if (v === "thunder") {
    ctx.fill(band(), "evenodd");
    ctx.fillStyle = "#fff";
    const k = (2.1 * MM) / 66;
    mid(4.2 * MM).forEach(([x, y]) => {
      ctx.save();
      ctx.translate(x - 20 * k, y - 33 * k);
      ctx.scale(k, k);
      ctx.beginPath();
      [[24, 0], [0, 38], [18, 38], [9, 66], [40, 26], [21, 26]].forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  } else if (v === "speed") {
    // Sleepers across, two rails along.
    ctx.lineWidth = 0.75 * MM;
    mid(2.1 * MM).forEach(([x, y, nx, ny]) => {
      ctx.beginPath();
      ctx.moveTo(x - nx * 0.95 * MM, y - ny * 0.95 * MM);
      ctx.lineTo(x + nx * 1.3 * MM, y + ny * 1.3 * MM);
      ctx.stroke();
    });
    ctx.lineWidth = 0.4 * MM;
    [0.75, 2.05].forEach((o) => {
      const d = o * MM;
      bwRoundRect(ctx, -d, -d, W + 2 * d, H + 2 * d, rad + d);
      ctx.stroke();
    });
  } else {
    // Gift: diagonal ribbon stripes with a bow at the top.
    ctx.save();
    ctx.clip(band(), "evenodd");
    ctx.lineWidth = 1.15 * MM;
    ctx.beginPath();
    for (let x = -H - 4 * DECO; x < W + 4 * DECO; x += 3.3 * MM) {
      ctx.moveTo(x, H + 2 * DECO);
      ctx.lineTo(x + H + 4 * DECO, -2 * DECO);
    }
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 0.3 * MM;
    bwRoundRect(ctx, -DECO, -DECO, W + 2 * DECO, H + 2 * DECO, rad + DECO);
    ctx.stroke();
    const cx = W / 2;
    const cy = -DECO / 2 + 0.4 * MM; // stays clear of the cut line
    ctx.lineJoin = "round";
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.bezierCurveTo(cx + s * 2.2 * MM, cy - 3.1 * MM, cx + s * 6.4 * MM, cy - 2.4 * MM, cx + s * 6.2 * MM, cy);
      ctx.bezierCurveTo(cx + s * 6.4 * MM, cy + 2.2 * MM, cx + s * 2.2 * MM, cy + 1.9 * MM, cx, cy);
      ctx.closePath();
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.lineWidth = 0.55 * MM;
      ctx.stroke();
      ctx.lineWidth = 0.35 * MM;
      ctx.beginPath();
      ctx.moveTo(cx + s * 1.2 * MM, cy - 0.1 * MM);
      ctx.lineTo(cx + s * 4 * MM, cy - 0.3 * MM);
      ctx.stroke();
    });
    ctx.fillStyle = BW_INK;
    bwRoundRect(ctx, cx - 1 * MM, cy - 1.1 * MM, 2 * MM, 2.2 * MM, 0.7 * MM);
    ctx.fill();
  }
  ctx.restore();
}

function drawFormLabel(ctx, data, W, H, six) {
  const v = labelVariant(data);
  const K = FORM_KIND[v];
  const ink = BW_INK;
  const soft = "#555";
  const fs = (six ? 3 : 3.4) * MM; // name / address / phone size
  const kw = (six ? 23 : 25) * MM; // label column
  const padX = (six ? 2.2 : 2.6) * MM;
  const kvPadX = (six ? 2 : 2.6) * MM;
  const rule = 0.3 * MM;
  const frame = v === "gift" ? 1.2 * MM : 0.6 * MM;
  const rad = 2.5 * MM;
  const F = (w, mm, fam = BW_FONT, style = "") => `${style} ${w} ${mm * MM}px ${fam}`.trim();
  const ls = (em, sizeMm) => {
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${em * sizeMm * MM}px`;
  };
  const ls0 = () => {
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  };
  const text = (t, x, y, font, color = ink, align = "left") => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(t, x, y);
  };
  // One line that shrinks to fit, then ellipsis.
  const fit = (t, x, y, maxW, w, mm, minMm, color = ink) => {
    let s = mm;
    let str = String(t || "");
    for (; s > minMm; s -= 0.1) {
      ctx.font = F(w, s);
      if (ctx.measureText(str).width <= maxW) break;
    }
    ctx.font = F(w, s);
    while (str.length > 1 && ctx.measureText(str).width > maxW) str = `${str.slice(0, -2)}…`;
    text(str, x, y, F(w, s), color);
  };
  const wrapLines = (t, maxW, font, maxLines) => formRuns(ctx, [{ text: t, font, color: ink }], maxW, maxLines);
  const hRule = (y) => {
    ctx.fillStyle = ink;
    ctx.fillRect(0, y - rule / 2, W, rule);
  };
  const vRule = (x, y0, y1) => {
    ctx.fillStyle = ink;
    ctx.fillRect(x - rule / 2, y0, rule, y1 - y0);
  };

  ctx.save();
  ctx.__mono = true; // grey emoji: barcode labels print black & white
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  // Everything inside the frame is clipped to its rounded inside edge.
  ctx.save();
  bwRoundRect(ctx, frame / 2, frame / 2, W - frame, H - frame, rad);
  ctx.clip();

  // ── Header ──
  const hdH = (six ? 7.6 : 8.6) * MM;
  const dark = v === "thunder";
  ctx.fillStyle = dark ? ink : "#f1f1f1";
  ctx.fillRect(0, 0, W, hdH);
  const hy = hdH / 2 + frame / 4;
  const brandMm = six ? 4 : 5;
  const brandFont = v === "gift" ? F(800, brandMm, BW_SERIF, "italic") : F(800, brandMm);
  ls(-0.02, brandMm);
  text("TheBookX", padX + frame / 2, hy, brandFont, dark ? "#fff" : ink);
  ctx.font = brandFont;
  const brandW = ctx.measureText("TheBookX").width;
  ls0();
  // Chip on the right
  const chipMm = six ? 2 : 2.4;
  ls(0.04, chipMm);
  ctx.font = F(800, chipMm);
  const iconW = K.bolt || K.emoji ? chipMm * 1.25 * MM : 0;
  const chipTextW = ctx.measureText(K.chip).width;
  const chipPad = (six ? 1.8 : 2.2) * MM;
  const chipW = chipTextW + iconW + chipPad * 2;
  const chipH = chipMm * MM * 1.2 + (six ? 1.2 : 1.6) * MM;
  const chipX = W - frame / 2 - padX - chipW;
  const chipY = hy - chipH / 2;
  const chipFill = v === "speed" ? ink : "#fff";
  const chipInk = v === "speed" ? "#fff" : ink;
  ctx.fillStyle = chipFill;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.35 * MM;
  bwRoundRect(ctx, chipX, chipY, chipW, chipH, chipH / 2);
  ctx.fill();
  ctx.stroke();
  if (K.bolt) bwBolt(ctx, chipX + chipPad, hy - chipMm * 0.45 * MM, chipMm * 0.9 * MM, chipInk);
  if (K.emoji) bwEmoji(ctx, K.emoji, chipX + chipPad - 0.2 * MM, hy + chipMm * 0.38 * MM, chipMm * MM);
  text(K.chip, chipX + chipPad + iconW, hy + 0.1 * MM, F(800, chipMm), chipInk);
  ls0();
  // Tagline between brand and chip (4 per page only)
  if (!six) {
    const tx = padX + frame / 2 + brandW + 2 * MM;
    fit(K.tag, tx, hy + 0.2 * MM, chipX - 2 * MM - tx, 500, 2.3, 2.3, dark ? "#dddddd" : soft);
  }
  let y = hdH;
  hRule(y);

  // ── TO | Deliver to ──
  const toMm = six ? 2.3 : 2.6;
  const toH = toMm * 1.25 * MM + 2.2 * MM;
  ctx.fillStyle = ink;
  ctx.fillRect(0, y, kw, toH);
  ls(0.08, six ? 3.4 : 4);
  text("TO", kw / 2, y + toH / 2 + 0.1 * MM, F(800, six ? 3.4 : 4), "#fff", "center");
  const addrType = String(data.addressType || "").trim().toUpperCase();
  ls(0.1, toMm);
  text(`DELIVER TO${addrType ? ` · ${addrType}` : ""}`, kw + kvPadX, y + toH / 2 + 0.1 * MM, F(800, toMm));
  ls0();
  y += toH;
  hRule(y);

  // ── Name / Address / Call before delivery: label column + value ──
  const lh = fs * 1.3;
  const vPad = 1.1 * MM;
  const valX = kw + kvPadX;
  const valW = W - frame / 2 - valX - kvPadX;
  const kvRow = (label, valueLines, labelLines = [label], valMm = fs / MM) => {
    const vlh = valMm * MM * 1.3;
    const inner = Math.max(valueLines.length * vlh, labelLines.length * lh);
    const rowH = inner + vPad * 2;
    labelLines.forEach((l, i) => text(l, kvPadX, y + vPad + lh * (i + 0.5) + (inner - labelLines.length * lh) / 2, F(800, fs / MM)));
    valueLines.forEach((l, i) => {
      const cy = y + vPad + vlh * (i + 0.5) + (inner - valueLines.length * vlh) / 2;
      if (typeof l === "function") l(cy);
      else text(l, valX, cy, F(600, valMm));
    });
    vRule(kw, y, y + rowH);
    y += rowH;
    hRule(y);
  };
  // Long text prints smaller so it isn't cut: first in the height of 3 normal
  // lines, then (very long, 6 per page) smaller still in the height of 4.
  // Beyond that "cut" lines come back with fits: false.
  const shrinkLines = (t) => {
    const steps = six ? [[2.2, 3], [1.8, 4]] : [[2.5, 3], [2.1, 3]];
    let mm = fs / MM;
    let max = 3;
    for (const [minMm, rows] of steps) {
      for (; mm > minMm - 0.01; mm -= 0.1) {
        max = Math.floor((rows * lh) / (mm * MM * 1.3) + 0.001);
        const lines = wrapLines(t, valW, F(600, mm), 99);
        if (lines.length <= max) return { mm, lines, fits: true };
      }
    }
    mm = steps[1][0];
    return { mm, lines: wrapLines(t, valW, F(600, mm), max), fits: false };
  };
  const joinLines = (lines) => lines.map((l) => l.map((w) => w.text).join(" "));
  kvRow("Name", [(cy) => fit(data.customerName || "—", valX, cy, valW, 600, fs / MM, fs / MM - 0.8)]);
  const cleanAddress = String(data.customerAddress || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, "")
    .replace(/\s*,\s*$/, "")
    .trim();
  const place = [String(data.customerCity || "").trim(), String(data.customerState || "").trim()].filter(Boolean).join(", ");
  const pin = String(data.customerPincode || "").trim();
  const addrWith = (a) => [[a, place].filter(Boolean).join(", "), pin].filter(Boolean).join(" – ");
  let addr = shrinkLines(addrWith(cleanAddress) || "—");
  // Too long even at the smallest size: cut the street part, never the city or PIN.
  for (let cut = cleanAddress.length - 5; !addr.fits && cut > 40; cut -= 5) {
    addr = shrinkLines(addrWith(`${cleanAddress.slice(0, cut).trim()}…`));
  }
  kvRow("Address", joinLines(addr.lines), undefined, addr.mm);
  const phones = [formPhone(data.customerPhone), formPhone(data.customerAltPhone)].filter(Boolean);
  const callLabel = wrapLines("Call before delivery", kw - kvPadX * 2, F(800, fs / MM), 2).map((l) => l.map((w) => w.text).join(" "));
  kvRow(
    "Call before delivery",
    [
      (cy) => {
        ctx.font = F(600, fs / MM);
        let x = valX;
        phones.forEach((p, i) => {
          if (i) {
            text("·", x + 1.6 * MM, cy, F(600, fs / MM), soft);
            x += 1.6 * MM * 2 + ctx.measureText("·").width;
          }
          text(p, x, cy, F(600, fs / MM));
          ctx.font = F(600, fs / MM);
          x += ctx.measureText(p).width;
        });
        if (!phones.length) text("—", x, cy, F(600, fs / MM));
      },
    ],
    callLabel,
  );
  // Customer's own note: its own row under the phones, up to 3 lines.
  const custNote = deliveryNoteFor(data.note);
  if (custNote.isCustomer) {
    const note = shrinkLines(custNote.text);
    kvRow("Note", joinLines(note.lines), undefined, note.mm);
  }

  // ── Payment (left) · order barcode (right) ──
  const oid = String(data.orderId || "").trim();
  const mod = six ? 3 : 4; // px per module at 300 dpi: 0.34 mm / 0.25 mm
  const mods = oid ? code128Widths(oid).reduce((a, b) => a + b, 0) + 20 : 0;
  const bcW = mods * mod;
  const bcH = (six ? 8.5 : 9) * MM;
  const oidMm = six ? 1.8 : 2.1;
  const payH = 1.2 * MM + bcH + 0.3 * MM + oidMm * 1.2 * MM + 1 * MM;
  const payRX = W - frame / 2 - bcW - 1.6 * MM * 2;
  vRule(payRX, y, y + payH);
  const amt = Math.round(Number(data.codAmount) || 0);
  const cod = !!data.isCOD && amt > 0;
  const amtTxt = `₹${amt.toLocaleString("en-IN")}`;
  const pl = kvPadX;
  if (cod && six) {
    text("Collect", pl, y + payH / 2 - 2.6 * MM, F(700, 2.6));
    fit(amtTxt, pl, y + payH / 2 + 1.4 * MM, payRX - pl - 1 * MM, 800, 5.2, 3.6);
  } else if (cod) {
    text("Collect", pl, y + payH / 2 + 0.3 * MM, F(700, 3.6));
    ctx.font = F(700, 3.6);
    const cw = ctx.measureText("Collect").width + 1.6 * MM;
    fit(amtTxt, pl + cw, y + payH / 2, payRX - pl - cw - 1 * MM, 800, 6.4, 4);
  } else {
    text("Prepaid", pl, y + payH / 2, F(800, six ? 4.2 : 5.6));
  }
  if (oid) {
    const bx = payRX + 1.6 * MM;
    drawCode128(ctx, oid, Math.round(bx), Math.round(y + 1.2 * MM), bcW, Math.round(bcH), { color: "#000" });
    ls(six ? 0.1 : 0.14, oidMm);
    text(oid, bx + bcW / 2, y + 1.2 * MM + bcH + 0.3 * MM + oidMm * 0.6 * MM, F(700, oidMm), ink, "center");
    ls0();
  }
  y += payH;
  hRule(y);

  // ── End: books, note, From, Seller · QR ──
  const endTop = y + 1.4 * MM;
  const endBot = H - frame / 2 - 1.4 * MM;
  const endH = endBot - endTop;
  const capMm = six ? 1.7 : 1.9;
  const capH = capMm * 1.2 * MM + 0.4 * MM;
  const qr = Math.max(12 * MM, Math.min((six ? 26 : 28) * MM, endH - capH));
  const qrX = W - frame / 2 - padX - qr;
  const giftQr = v === "gift" && data.giftQrUrl;
  const pinUrl = String(data.locationUrl || "").trim();
  const qrTop = endTop + (endH - qr - capH) / 2;
  drawQrCode(ctx, giftQr ? data.giftQrUrl : pinUrl || REVIEW_URL, qrX, qrTop, qr);
  ls(0.04, capMm);
  text(giftQr ? "SCAN TO UNWRAP" : pinUrl ? "CUSTOMER MAP" : "SCAN & RATE US", qrX + qr / 2, qrTop + qr + 0.4 * MM + capMm * 0.6 * MM, F(800, capMm), ink, "center");
  ls0();

  const lx = padX;
  const lw = qrX - 2.6 * MM - lx;
  const bMm = six ? 2.3 : 2.6;
  const bLh = bMm * 1.3 * MM;
  const insMm = six ? 2.3 : 2.6;
  const fromMm = six ? 2.1 : 2.4; // BNPL and Seller lines
  const addrMm = six ? 1.65 : 1.8; // From address, printed smaller
  const gap = 0.8 * MM;
  // Standard instruction (the customer's note has its own row above).
  const insLines = wrapLines("Deliver to the customer — do not return.", lw, F(800, insMm), 2);
  const fixedH = insLines.length * insMm * 1.25 * MM + (addrMm + 2 * fromMm) * 1.25 * MM + gap * 4;
  // Books: "BM 2 | 5 books: Title | Title …", wrapping as far as the space allows.
  const books = Array.isArray(data.books) ? data.books : [];
  const nBooks = books.reduce((n, b) => n + (Math.max(1, Number(b.qty) || 1)), 0);
  const bm = Number(data.bookmarkQty) || 0;
  const runs = [];
  const bold = F(800, bMm);
  const reg = F(500, bMm);
  if (bm > 0) runs.push({ text: `BM ${bm}`, font: bold, color: ink }, { sep: true, font: reg, color: soft });
  if (books.length) {
    runs.push({ text: `${nBooks} book${nBooks === 1 ? "" : "s"}:`, font: bold, color: ink });
    books.forEach((b, i) => {
      if (i) runs.push({ sep: true, font: reg, color: soft });
      runs.push({ text: `${String(b.name || "").replace(/\s+/g, " ").trim()}${Number(b.qty) > 1 ? ` ×${b.qty}` : ""}`, font: reg, color: "#222" });
    });
  }
  const maxBookLines = Math.max(1, Math.floor((endH - fixedH) / bLh));
  const bookLines = runs.length ? formRuns(ctx, runs, lw, maxBookLines) : [];
  const blockH = bookLines.length * bLh + (bookLines.length ? gap : 0) + fixedH - gap;
  let ty = endTop + Math.max(0, (endH - blockH) / 2);
  bookLines.forEach((line) => {
    line.forEach((w) => text(w.text, lx + w.x, ty + bLh / 2, w.font, w.color));
    ty += bLh;
  });
  if (bookLines.length) ty += gap;
  insLines.forEach((line) => {
    text(line.map((w) => w.text).join(" "), lx, ty + insMm * 0.625 * MM, F(800, insMm));
    ty += insMm * 1.25 * MM;
  });
  ty += gap;
  const tagW = (six ? 9 : 10) * MM;
  const tagMm = six ? 1.9 : 2.1;
  const fromTxt = six ? "TheBookX, Matunga, Mumbai 400019" : "TheBookX, Maheshwari Udyan Circle, Matunga, Mumbai 400019";
  [
    ["FROM", fromTxt, addrMm],
    ["SELLER", `☎ ${String(SENDER.mobile).replace(/\b(\d{5})(\d{5})\b/g, "$1 $2")}`, fromMm],
    ["", BNPL_LINE, fromMm],
  ].forEach(([k, val, mm]) => {
    const cy = ty + mm * 0.625 * MM;
    if (k) {
      ls(0.06, tagMm);
      text(k, lx, cy, F(800, tagMm), soft);
      ls0();
      fit(val, lx + tagW, cy, lw - tagW, 500, mm, mm - 0.4, "#222");
    } else fit(val, lx, cy, lw, 700, mm, mm - 0.4);
    ty += mm * 1.25 * MM + gap;
  });
  ctx.restore();

  // Frame on top (gift: double line)
  ctx.strokeStyle = ink;
  if (v === "gift") {
    ctx.lineWidth = 0.4 * MM;
    bwRoundRect(ctx, 0.2 * MM, 0.2 * MM, W - 0.4 * MM, H - 0.4 * MM, rad);
    ctx.stroke();
    bwRoundRect(ctx, 1 * MM, 1 * MM, W - 2 * MM, H - 2 * MM, rad - 0.8 * MM);
    ctx.stroke();
  } else {
    ctx.lineWidth = frame;
    bwRoundRect(ctx, frame / 2, frame / 2, W - frame, H - frame, rad);
    ctx.stroke();
  }
  drawDecoBorder(ctx, v, W, H, rad);
  ctx.restore();
}

// One A4 landscape page at 300 dpi: 4 labels, 2×2, 8 mm margins and gutters,
// dashed cut lines only between labels that are on the page.
const A4_W = 3508;
const A4_H = 2480;
const A4_PAD = 94; // 8 mm
// perPage 4 → A4 landscape, 2×2. perPage 6 → A4 landscape, 3 columns × 2 rows
// of tall labels. Dashed cut lines between used cells.
function buildLabelGridPage(group, { mono, perPage = 4, barcode = false }) {
  const six = perPage === 6;
  // Both layouts are A4 landscape. 6-up: 3 columns × 2 rows of tall labels
  // that fill each cell edge to edge (no blank space above or below).
  const PW = A4_W;
  const PH = A4_H;
  const cols = six ? 3 : 2;
  const rowsMax = 2;
  const out = document.createElement("canvas");
  out.width = PW;
  out.height = PH;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PW, PH);
  const cellW = (PW - A4_PAD * (cols + 1)) / cols;
  const cellH = (PH - A4_PAD * (rowsMax + 1)) / rowsMax;
  const k = six ? cellW / BW_W : Math.min(cellW / BW_W, cellH / BW_H);
  // 6-up: design height stretched so the label is exactly the cell's height.
  const designH = six ? Math.max(BW_H, Math.floor(cellH / k)) : BW_H;
  const lw = BW_W * k;
  const lh = designH * k;
  group.forEach((d, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = A4_PAD + col * (cellW + A4_PAD) + (cellW - lw) / 2;
    const yy = A4_PAD + row * (cellH + A4_PAD) + (cellH - lh) / 2;
    ctx.save();
    if (barcode) {
      // Barcode labels: the bordered form layout, filling the whole cell.
      ctx.translate(A4_PAD + col * (cellW + A4_PAD), A4_PAD + row * (cellH + A4_PAD));
      drawFormLabel(ctx, d, cellW, cellH, six);
    } else {
      ctx.translate(x, yy);
      ctx.scale(k, k);
      drawGridLabel(ctx, d, { mono, height: designH, barcode });
    }
    ctx.restore();
  });
  ctx.save();
  ctx.strokeStyle = "#9a9a9a";
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 14]);
  const rows = Math.ceil(group.length / cols);
  const rowY = (r) => A4_PAD / 2 + r * (cellH + A4_PAD);
  const colX = (c) => A4_PAD / 2 + c * (cellW + A4_PAD);
  ctx.beginPath();
  // Vertical cuts between used columns: full height when the next row has a
  // label in that column too, else down to the end of the first row.
  for (let c = 1; c < cols && c < group.length; c++) {
    const x = colX(c);
    ctx.moveTo(x, 24);
    ctx.lineTo(x, group.length > cols + c - 1 ? PH - 24 : rowY(1));
  }
  for (let r = 1; r < rows; r++) {
    const y = rowY(r);
    ctx.moveTo(24, y);
    ctx.lineTo(PW - 24, y);
  }
  ctx.stroke();
  ctx.restore();
  return out;
}

// Labels → ONE A4 landscape PDF. 4 per page (2×2) by default, or 6 per page
// (3 columns × 2 rows of tall labels) with { perPage: 6 }. `mono` for black & white.
export async function downloadLabelGridPDF(dataArray, filename, { mono = false, perPage = 4, barcode = false } = {}) {
  if (!dataArray || !dataArray.length) return;
  const per = perPage === 6 ? 6 : 4;
  await ensureBwFonts();
  const pages = [];
  for (let i = 0; i < dataArray.length; i += per) {
    const cv = buildLabelGridPage(dataArray.slice(i, i + per), { mono, perPage: per, barcode });
    const url = cv.toDataURL("image/jpeg", 0.92);
    pages.push({ data: dataUrlToBytes(url), w: cv.width, h: cv.height });
  }
  // Margin 0: the page image is already exactly A4, margins included.
  const blob = jpegPagesToPdf(pages, 0, { landscape: true });
  triggerDownload(
    blob,
    filename || `labels_${mono ? "bw" : "color"}_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
}

export function downloadBwLabelGridPDF(dataArray, filename) {
  return downloadLabelGridPDF(dataArray, filename, { mono: true });
}

/* ═══════════════════════════════════════════════════════════════════════════
   GIFT NOTES — printable note cards to tuck inside gift parcels. A4 landscape,
   up to 4 per page; fewer notes print bigger:
     1 → one large card centred on a gold-dressed page
     2 → two tall cards side by side
     3 → one tall card + two stacked
     4 → 2 × 2 grid
   White cards, gold ribbon stripes & gold frame, Poppins throughout.
   notes: [{ to, message, orderId }].
   ═══════════════════════════════════════════════════════════════════════════ */

const GN_W = 2339; // A4 landscape @ ~200 dpi
const GN_H = 1654;
const GN_FONT = 'Poppins, "Helvetica Neue", Arial, sans-serif';
const GOLD = "#c9a227";
const GOLD_D = "#9c7a16";
const GOLD_L = "#efdc9c";
const INK = "#2b2618";

function gnRand(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 7;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function gnRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Diagonal gold ribbon stripes filling a band.
function gnStripes(ctx, x, y, w, h, sw) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  const cols = [GOLD, "#ffffff", GOLD_L, "#ffffff"];
  let i = 0;
  for (let sx = x - h; sx < x + w + h; sx += sw) {
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + sw, y);
    ctx.lineTo(sx + sw - h, y + h);
    ctx.lineTo(sx - h, y + h);
    ctx.closePath();
    ctx.fill();
    i += 1;
  }
  ctx.restore();
}

// Four-point sparkle.
function gnSparkle(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

// Gold confetti: slips, dots and sparkles.
function gnConfetti(ctx, x, y, w, h, n, seed, size = 1) {
  const rnd = gnRand(seed);
  const cols = [GOLD, GOLD_D, "#e3c766", GOLD_L];
  for (let i = 0; i < n; i++) {
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const k = rnd();
    const c = cols[i % cols.length];
    ctx.save();
    ctx.globalAlpha = 0.6 + rnd() * 0.4;
    if (k < 0.4) {
      ctx.translate(px, py);
      ctx.rotate(rnd() * Math.PI);
      ctx.fillStyle = c;
      ctx.fillRect(-3.5 * size, -8 * size, 7 * size, 16 * size);
    } else if (k < 0.75) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(px, py, (3 + rnd() * 3) * size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      gnSparkle(ctx, px, py, (7 + rnd() * 7) * size, c);
    }
    ctx.restore();
  }
}

// Word-wrap `text` to `maxW`; long words are hard-broken.
function gnWrap(ctx, text, maxW) {
  const out = [];
  String(text || "")
    .split(/\r?\n/)
    .forEach((para) => {
      let line = "";
      para.split(/\s+/).filter(Boolean).forEach((word) => {
        let w = word;
        while (ctx.measureText(w).width > maxW) {
          let cut = w.length - 1;
          while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxW) cut -= 1;
          if (line) {
            out.push(line);
            line = "";
          }
          out.push(w.slice(0, cut));
          w = w.slice(cut);
        }
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxW && line) {
          out.push(line);
          line = w;
        } else line = test;
      });
      out.push(line);
    });
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

function gnSpaced(ctx, text, cx, y, spacing) {
  // Centred text with manual letter-spacing (canvas letterSpacing isn't universal).
  const chars = String(text).split("");
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  const prev = ctx.textAlign;
  ctx.textAlign = "left";
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y);
    x += widths[i] + spacing;
  });
  ctx.textAlign = prev;
}

function drawGiftNoteCard(ctx, x, y, w, h, note, seed, shadow) {
  const s = Math.min(w, h) / 760; // design scale
  const R = 22 * s;

  // White card
  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(120, 90, 20, 0.18)";
    ctx.shadowBlur = 30 * s;
    ctx.shadowOffsetY = 8 * s;
  }
  gnRoundRect(ctx, x, y, w, h, R);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Gold ribbon stripes along the top and bottom edges
  const band = 30 * s;
  ctx.save();
  gnRoundRect(ctx, x, y, w, h, R);
  ctx.clip();
  gnStripes(ctx, x, y, w, band, 16 * s);
  gnStripes(ctx, x, y + h - band, w, band, 16 * s);
  ctx.fillStyle = GOLD;
  ctx.fillRect(x, y + band, w, 2.5 * s);
  ctx.fillRect(x, y + h - band - 2.5 * s, w, 2.5 * s);
  ctx.restore();
  gnRoundRect(ctx, x, y, w, h, R);
  ctx.lineWidth = 2 * s;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  // Inner frame: solid gold line + dotted hairline
  const fx = x + 28 * s;
  const fy = y + band + 20 * s;
  const fw = w - 56 * s;
  const fh = h - band * 2 - 40 * s;
  gnRoundRect(ctx, fx, fy, fw, fh, 12 * s);
  ctx.lineWidth = 1.8 * s;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  gnRoundRect(ctx, fx + 9 * s, fy + 9 * s, fw - 18 * s, fh - 18 * s, 8 * s);
  ctx.lineWidth = 1.2 * s;
  ctx.strokeStyle = GOLD_L;
  ctx.setLineDash([2 * s, 5 * s]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Corner sparkles on the frame
  [
    [fx, fy],
    [fx + fw, fy],
    [fx, fy + fh],
    [fx + fw, fy + fh],
  ].forEach(([cx, cy]) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    gnSparkle(ctx, cx, cy, 12 * s, GOLD);
  });

  // A light sprinkle of gold confetti near the stripes
  ctx.save();
  gnRoundRect(ctx, fx + 12 * s, fy + 12 * s, fw - 24 * s, fh - 24 * s, 8 * s);
  ctx.clip();
  const cn = Math.round(w / (55 * s));
  gnConfetti(ctx, fx + 20 * s, fy + 12 * s, fw - 40 * s, fh * 0.1, cn, seed, s);
  gnConfetti(ctx, fx + 20 * s, fy + fh * 0.9, fw - 40 * s, fh * 0.08, cn, seed + 13, s);
  ctx.restore();

  const cx = x + w / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Eyebrow
  let ty = fy + fh * 0.2;
  ctx.fillStyle = GOLD_D;
  ctx.font = `600 ${Math.round(18 * s)}px ${GN_FONT}`;
  gnSpaced(ctx, "A LITTLE NOTE FOR YOU", cx, ty, 5 * s);

  // Recipient
  const to = String(note.to || "").trim().split(/\s+/)[0] || "";
  if (to) {
    ty += 52 * s;
    ctx.fillStyle = INK;
    ctx.font = `600 ${Math.round(38 * s)}px ${GN_FONT}`;
    const nm = to.charAt(0).toUpperCase() + to.slice(1).toLowerCase();
    ctx.fillText(`Dear ${nm},`, cx, ty);
  }

  // Divider ── ✦ ──
  ty += 26 * s;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 80 * s, ty);
  ctx.lineTo(cx - 16 * s, ty);
  ctx.moveTo(cx + 16 * s, ty);
  ctx.lineTo(cx + 80 * s, ty);
  ctx.stroke();
  gnSparkle(ctx, cx, ty, 8 * s, GOLD);

  // Message — auto-fit and centred in the space left
  const top = ty + 30 * s;
  const bottom = fy + fh * 0.8;
  const maxW = fw * 0.8;
  const msg = String(note.message || "").trim();
  let size = 44 * s;
  let lines = [];
  let lh = 0;
  for (; size >= 14 * s; size -= 1 * s) {
    ctx.font = `400 ${Math.round(size)}px ${GN_FONT}`;
    lines = gnWrap(ctx, msg, maxW);
    lh = size * 1.55;
    if (lines.length * lh <= bottom - top) break;
  }
  const maxLines = Math.max(1, Math.floor((bottom - top) / lh));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "") + "…";
  }
  ctx.fillStyle = INK;
  let my = top + (bottom - top - lines.length * lh) / 2 + size * 1.05;
  lines.forEach((ln) => {
    ctx.fillText(ln, cx, my);
    my += lh;
  });

  // Sign-off + order ref
  ctx.fillStyle = GOLD_D;
  ctx.font = `500 ${Math.round(17 * s)}px ${GN_FONT}`;
  gnSpaced(ctx, "WITH LOVE  ·  THEBOOKX", cx, fy + fh * 0.885, 3.5 * s);
  if (note.orderId) {
    ctx.fillStyle = "rgba(43, 38, 24, 0.4)";
    ctx.font = `400 ${Math.round(12 * s)}px ${GN_FONT}`;
    ctx.fillText(`#${String(note.orderId).slice(-6)}`, cx, fy + fh * 0.885 + 24 * s);
  }
}

// Cell rectangles for 1–4 notes on one page.
function gnLayout(n) {
  const M = 46; // page margin
  const G = 46; // gutter (cut line runs through it)
  const W = GN_W - M * 2;
  const H = GN_H - M * 2;
  const colW = (W - G) / 2;
  const rowH = (H - G) / 2;
  if (n === 1) {
    const w = 1600;
    const h = 1130;
    return [[(GN_W - w) / 2, (GN_H - h) / 2, w, h]];
  }
  if (n === 2) return [[M, M, colW, H], [M + colW + G, M, colW, H]];
  if (n === 3)
    return [
      [M, M, colW, H],
      [M + colW + G, M, colW, rowH],
      [M + colW + G, M + rowH + G, colW, rowH],
    ];
  return [
    [M, M, colW, rowH],
    [M + colW + G, M, colW, rowH],
    [M, M + rowH + G, colW, rowH],
    [M + colW + G, M + rowH + G, colW, rowH],
  ];
}

function buildGiftNotesPage(notes, pageIdx) {
  const cv = document.createElement("canvas");
  cv.width = GN_W;
  cv.height = GN_H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, GN_W, GN_H);
  const cells = gnLayout(notes.length);

  if (notes.length === 1) {
    // Gold-dressed page: ribbon stripes on every edge + scattered confetti
    const b = 34;
    gnStripes(ctx, 0, 0, GN_W, b, 22);
    gnStripes(ctx, 0, GN_H - b, GN_W, b, 22);
    ctx.save();
    ctx.translate(0, GN_H);
    ctx.rotate(-Math.PI / 2);
    gnStripes(ctx, 0, 0, GN_H, b, 22);
    gnStripes(ctx, 0, GN_W - b, GN_H, b, 22);
    ctx.restore();
    gnConfetti(ctx, b + 20, b + 20, GN_W - b * 2 - 40, GN_H - b * 2 - 40, 220, 31 + pageIdx, 1.8);
  } else {
    // Dashed cut guides through the gutters
    ctx.save();
    ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(GN_W / 2, 14);
    ctx.lineTo(GN_W / 2, GN_H - 14);
    if (notes.length >= 3) {
      ctx.moveTo(notes.length === 4 ? 14 : GN_W / 2, GN_H / 2);
      ctx.lineTo(GN_W - 14, GN_H / 2);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.font = "26px sans-serif";
    ctx.fillText("✂", GN_W / 2 - 13, 34);
  }

  notes.forEach((n, i) => {
    const [x, y, w, h] = cells[i];
    drawGiftNoteCard(ctx, x, y, w, h, n, 3 + pageIdx * 4 + i, notes.length === 1);
  });
  return cv;
}

// Canvas only draws a web font once it has loaded — wait for Poppins first.
async function gnLoadFonts() {
  if (typeof document === "undefined" || !document.fonts?.load) return;
  try {
    await Promise.all(
      ["400", "500", "600"].map((wt) => document.fonts.load(`${wt} 32px Poppins`)),
    );
  } catch (_) {}
}

export async function downloadGiftNotesPDF(notes, filename) {
  const list = (notes || []).filter((n) => String(n?.message || "").trim());
  if (!list.length) return 0;
  await gnLoadFonts();
  const pages = [];
  for (let i = 0; i < list.length; i += 4) {
    const cv = buildGiftNotesPage(list.slice(i, i + 4), i / 4);
    const url = cv.toDataURL("image/jpeg", 0.93);
    pages.push({ data: dataUrlToBytes(url), w: cv.width, h: cv.height });
  }
  const blob = jpegPagesToPdf(pages, 0, { landscape: true });
  triggerDownload(
    blob,
    filename || `gift_notes_${new Date().toISOString().slice(0, 10)}.pdf`,
  );
  return list.length;
}
