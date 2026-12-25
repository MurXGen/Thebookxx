// Reading Tracker sums. An entry belongs to the day it was logged on the
// reader's own clock.
export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const entryDay = (e) => (e.timestamp ? dayKey(new Date(e.timestamp)) : e.date);

const daysAgo = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0); // noon: safe from clock changes
  d.setDate(d.getDate() - n);
  return d;
};

export function pagesByDay(entries) {
  const sum = {};
  for (const e of entries) sum[entryDay(e)] = (sum[entryDay(e)] || 0) + (Number(e.pages) || 0);
  return sum;
}

// Days in a row up to today. Not read yet today = yesterday still counts.
export function streakOf(entries) {
  const sum = pagesByDay(entries);
  let n = sum[dayKey(daysAgo(0))] ? 0 : 1;
  const from = n;
  while (sum[dayKey(daysAgo(n))]) n++;
  return n - from;
}

export function lastWeek(entries) {
  const sum = pagesByDay(entries);
  return [6, 5, 4, 3, 2, 1, 0].map((n) => {
    const d = daysAgo(n);
    return {
      key: dayKey(d),
      pages: sum[dayKey(d)] || 0,
      short: d.toLocaleDateString("en-IN", { weekday: "short" }),
      name: n === 0 ? "Today" : n === 1 ? "Yesterday" : d.toLocaleDateString("en-IN", { weekday: "long" }),
    };
  });
}

// Reading days left at the reader's usual pace for this book (null = no pace yet)
export function daysLeft(entries, bookId, total) {
  const own = entries.filter((e) => e.bookId === bookId);
  const read = own.reduce((s, e) => s + e.pages, 0);
  const days = new Set(own.map(entryDay)).size;
  if (!days || read >= total) return null;
  return Math.ceil((total - read) / (read / days));
}
