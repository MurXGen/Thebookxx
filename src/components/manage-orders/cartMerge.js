// Abandoned-cart rows → one cart per shopper. Shared by Visitors and Abandoned carts.

// Sheet time "DD/MM/YYYY HH:mm:ss" (India time) → ms.
export const cartMs = (s) => {
  const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) - 19800000 : 0;
};

export const shopperCarts = (rows) =>
  mergeCarts(
    rows.map((c) => ({
      ...c,
      at: cartMs(c.firstAdded) || cartMs(c.lastUpdated),
      upd: cartMs(c.lastUpdated) || cartMs(c.firstAdded),
      done: /convert/i.test(c.status) || !!c.orderId,
    })),
  );

// One cart per shopper: union rows that share a device id (several sessions /
// duplicate rows on one device) or a phone number (same person, two devices).
// The newest row is the live bag; first-added is the earliest; converted if
// any row converted; click counters take the highest.
function mergeCarts(rows) {
  const parent = new Map();
  const find = (k) => {
    while (parent.get(k) !== k) {
      parent.set(k, parent.get(parent.get(k)));
      k = parent.get(k);
    }
    return k;
  };
  const union = (a, b) => {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  const keysOf = (r) => {
    const ks = [`d:${r.deviceId || r.cartKey}`];
    if (/^\d{10}$/.test(r.phone || "")) ks.push(`p:${r.phone}`);
    return ks;
  };
  rows.forEach((r) => {
    const ks = keysOf(r);
    ks.forEach((k) => union(ks[0], k));
  });
  const groups = new Map();
  rows.forEach((r) => {
    const g = find(keysOf(r)[0]);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  });
  return [...groups.values()].map((list) => {
    const byNew = [...list].sort((a, b) => b.upd - a.upd);
    const live = byNew[0];
    const pick = (f) => byNew.map((r) => r[f]).find((v) => v) || "";
    const conv = byNew.find((r) => r.done);
    return {
      ...live,
      name: pick("name"),
      phone: pick("phone"),
      orderId: conv?.orderId || pick("orderId"),
      status: conv ? conv.status || "Converted" : live.status,
      done: !!conv,
      at: Math.min(...list.map((r) => r.at || Infinity).filter(Number.isFinite)) || live.at,
      upd: live.upd,
      suggestClicks: Math.max(...list.map((r) => r.suggestClicks || 0)),
      viewBillClicks: Math.max(...list.map((r) => r.viewBillClicks || 0)),
      handlingInfoClicks: Math.max(...list.map((r) => r.handlingInfoClicks || 0)),
      rowsMerged: list.length,
      devices: new Set(list.map((r) => r.deviceId || r.cartKey)).size,
    };
  });
}
