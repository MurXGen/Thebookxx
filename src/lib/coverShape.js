// Square and wide cover images look small beside normal covers. Tells the new
// card theme which kind it is, so it can use the whole panel:
//   "cv-photo": a photo of the book, fills the panel edge to edge
//   "cv-cut":   a box set or book on white, whose white blends into the panel
// "" for normal (tall) covers, and everywhere the new theme isn't on.
const themed = () => typeof document !== "undefined" && document.body.classList.contains("book-theme");

// Covers are shown larger in the new theme, so they need a larger file.
export const coverSizes = () =>
  themed() ? "(max-width: 640px) 48vw, 240px" : "(max-width: 768px) 40vw, 160px";

export function coverShape(img) {
  if (!themed()) return "";
  const { naturalWidth: w, naturalHeight: h } = img;
  if (!w || !h || w / h < 0.8) return "";
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 12;
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; // see-through images count as white
    x.fillRect(0, 0, 12, 12);
    x.drawImage(img, 0, 0, 12, 12);
    const white = [[0, 0], [11, 0], [0, 11], [11, 11]].filter(([a, b]) =>
      Math.min(...x.getImageData(a, b, 1, 1).data.slice(0, 3)) > 232,
    ).length;
    return white >= 3 ? "cv-cut" : "cv-photo";
  } catch {
    return "";
  }
}
