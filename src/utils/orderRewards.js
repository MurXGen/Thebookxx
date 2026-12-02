// Bookmark achievements — free bookmarks grow with the order, and ₹3000+
// orders get the Mystery Box. Based on the books total (same base checkout
// uses for free bookmarks). One source of truth for the bag, checkout and the
// order note.

export const BASE_FREE_BOOKMARKS = 1; // copy says "free bookmark" — never the number

export const REWARD_LEVELS = [
  {
    id: "mystery",
    at: 3000,
    tag: "Mystery Box",
    title: "The Mystery Box",
    short: "the Mystery Box",
    bookmarks: BASE_FREE_BOOKMARKS,
    mystery: true,
    perks: ["A sealed Mystery Box, packed with care", "Plus your free bookmark"],
  },
];

// Free bookmarks for a books total (mirrors checkout).
// Every order gets the same free bookmark; extras are ₹5 each.
export const freeBookmarksFor = () => BASE_FREE_BOOKMARKS;

// { current, next, gap, unlocked[], level } for a books total.
export function rewardProgress(amount) {
  const amt = Math.max(0, Number(amount) || 0);
  const unlocked = REWARD_LEVELS.filter((l) => amt >= l.at);
  const current = unlocked[unlocked.length - 1] || null;
  const next = REWARD_LEVELS.find((l) => amt < l.at) || null;
  return {
    current,
    next,
    gap: next ? next.at - amt : 0,
    unlocked,
    level: unlocked.length, // 0 = base (2 free)
    bookmarks: freeBookmarksFor(amt),
    amount: amt,
  };
}

// Position (0–100) of a milestone on a track that ends at the last one.
export const levelPos = (at) =>
  (at / REWARD_LEVELS[REWARD_LEVELS.length - 1].at) * 100;

// Line added to the order comment so the packing team sees it.
export function rewardNote(amount) {
  const { current } = rewardProgress(amount);
  return current?.mystery ? "Reward: Mystery Box (order ₹3000+)" : "";
}
