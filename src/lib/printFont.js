// Labels, cover sheets and order images are drawn on a canvas in Poppins. The
// admin itself reads in Funnel, so nothing on the page asks for Poppins any
// more: fetch it quietly once the page is idle, ready for the first download.
const WEIGHTS = [400, 500, 600, 700, 800, 900];
export const loadPrintFont = () =>
  typeof document === "undefined" || !document.fonts
    ? Promise.resolve()
    : Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 16px Poppins`))).catch(() => {});

export const loadPrintFontWhenIdle = () => {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => loadPrintFont(), { timeout: 4000 });
};
