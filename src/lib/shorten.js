// Cut at a whole word
export function shorten(text = "", max = 120) {
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/[\s,.;:–—-]+\S*$/, "")}…`;
}
