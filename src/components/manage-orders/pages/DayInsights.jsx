"use client";
// Orders page: the day-by-day numbers above the list.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import { isGiftOrder } from "@/utils/giftOrder";
import { Calendar, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { odd, sideSlots, useCenterNow } from "@/components/manage-orders/centerNow";

export default function DayInsights({ p }) {
  const {
    OrdersInsights, SLIDE, chartBaseOrders, chips, dateFrom, dateTo, dayChartOpen, dayHover,
    dayKey, dayRange, dayRangeDraft, dayRangeSheet, filteredOrders, getOrderDate, isSpeedShip,
    moPortalTarget, payModeOf, placeBase, placeFilter, placeOf, selectedDate, setDayHover,
    setDayRange, setDayRangeDraft, setDayRangeSheet, setOrdersPage, setPlaceFilter,
    setSelectedDate, toggleDayChart,
  } = p;
  // Today sits in the middle, whichever range is picked.
  const scRef = useCenterNow([dayRange.kind, dayRange.from, dayRange.to, dateFrom, dateTo, dayChartOpen].join("|"));
  return (
    <div className="mo-insights">
  <section className="mo-ovcard open mo-ovcard-lean" aria-label="Last 14 days">
  <div className="mo-ovcard-days">
  {/* Last 14 days at a glance for the current filters, stacked
      by payment type. Tap a day to filter the list to it; tap
      again to clear. Bar count = cards you'll see. */}
  {(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const ymd = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const fromYmd = (v) => {
      const [y, m, dd] = String(v || "").split("-").map(Number);
      return y && m && dd ? new Date(y, m - 1, dd) : null;
    };
    const MAX_DAYS = 92;
    const isCustom =
      dayRange.kind === "custom" &&
      fromYmd(dayRange.from) &&
      fromYmd(dayRange.to);
    // The day tabs at the top drive the chart window
    // (Today shows the last 7 days for context; All time 14).
    const topFrom = fromYmd(dateFrom);
    const topTo = fromYmd(dateTo);
    const topDays =
      topFrom && topTo ? Math.round((topTo - topFrom) / 86400000) + 1 : 0;
    const rangeEnd = isCustom ? fromYmd(dayRange.to) : topTo || today;
    const DAYS = isCustom
      ? Math.min(
          MAX_DAYS,
          Math.round((rangeEnd - fromYmd(dayRange.from)) / 86400000) + 1,
        )
      : topDays
        ? Math.min(MAX_DAYS, Math.max(7, topDays))
        : 14;
    const fmtShort = (d) =>
      d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const rangeLabel = isCustom
      ? `${fmtShort(fromYmd(dayRange.from))} – ${fmtShort(rangeEnd)}`
      : `Last ${DAYS} days`;
    // Many days → thin bars: hide per-bar numbers/tags and
    // label every few days (the tooltip has the detail).
    // Every day keeps full-size bars + labels; long ranges
    // scroll sideways (opened at today) instead of squeezing.
    const dense = false;
    const labelEvery = 1;
    const hasToday = dayKey(rangeEnd) === dayKey(today);
    const view = hasToday ? Math.min(15, odd(DAYS)) : DAYS;
    const ahead = hasToday ? sideSlots(DAYS, DAYS - 1, view).after : 0;
    const scrolls = hasToday || DAYS > 14;
    const openCustom = () => {
      const s0 = new Date(rangeEnd);
      s0.setDate(s0.getDate() - (DAYS - 1));
      setDayRangeDraft({ from: ymd(s0), to: ymd(rangeEnd) });
      setDayRangeSheet(true);
    };
    const days = Array.from({ length: DAYS }, (_, i) => {
      const d = new Date(rangeEnd);
      d.setDate(d.getDate() - (DAYS - 1 - i));
      return { d, k: dayKey(d), upi: 0, adv: 0, cod: 0, speed: 0, gift: 0 };
    });
    const idx = Object.fromEntries(days.map((x, i) => [x.k, i]));
    chartBaseOrders.forEach((o) => {
      if (!String(o["Order ID"] || "").trim()) return;
      const d = getOrderDate(o);
      const i = d ? idx[dayKey(d)] : undefined;
      if (i == null) return;
      const mode = payModeOf(o["Payment Type"], o["Advance Paid"]);
      if (mode === "advance") days[i].adv += 1;
      else if (mode === "cod") days[i].cod += 1;
      else days[i].upi += 1;
      // Same rule as the card art: Speed = faster/express
      // delivery or a Speed Post (E…) article.
      if (
        isSpeedShip(o)
      )
        days[i].speed += 1;
      if (isGiftOrder(o)) days[i].gift += 1;
    });
    const tot = (x) => x.upi + x.adv + x.cod;
    const max = Math.max(1, ...days.map(tot));
    const sum = days.reduce(
      (a, x) => ({
        upi: a.upi + x.upi,
        adv: a.adv + x.adv,
        cod: a.cod + x.cod,
        speed: a.speed + x.speed,
        gift: a.gift + x.gift,
      }),
      { upi: 0, adv: 0, cod: 0, speed: 0, gift: 0 },
    );
    return (
      <div className="mo-daybars">
        <button
          type="button"
          className={`mo-daybars-head${dayChartOpen ? " open" : ""}`}
          onClick={toggleDayChart}
          aria-expanded={dayChartOpen}
        >
          <span className="mo-daybars-title">
            <ChevronDown size={15} className="mo-daybars-chev" />
            <span>
              {rangeLabel}
              {chips.some((c) => c.key !== "date") ? " · current filters" : ""}
              <small className="mo-daybars-sub">
                {sum.upi + sum.adv + sum.cod} orders · avg{" "}
                {Math.round(((sum.upi + sum.adv + sum.cod) / DAYS) * 10) / 10}/day
                {selectedDate ? " · tap the day again to clear" : " · tap a day to filter"}
              </small>
            </span>
          </span>
          <span className="mo-daybars-legend">
            <i className="upi" /> Online {sum.upi}
            <i className="adv" /> ₹99 advance {sum.adv}
            <i className="cod" /> COD {sum.cod}
            <span className="mo-daybars-sep" aria-hidden="true" />
            <b className="mo-daybars-tag speed">⚡ Speed {sum.speed}</b>
            <b className="mo-daybars-tag gift">🎁 Gift {sum.gift}</b>
          </span>
        </button>
        <AnimatePresence initial={false}>
        {dayChartOpen && (
        <motion.div className="mo-daybars-body" {...SLIDE}>
        <div className="mo-daybars-range" role="tablist" aria-label="Chart range">
          {[
            ["7", "7 days"],
            ["14", "14 days"],
            ["30", "30 days"],
          ].map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={dayRange.kind === k}
              className={dayRange.kind === k ? "on" : ""}
              onClick={() => setDayRange({ kind: k })}
            >
              {l}
            </button>
          ))}
          <button
            type="button"
            role="tab"
            aria-selected={!!isCustom}
            aria-haspopup="dialog"
            className={`custom${isCustom ? " on" : ""}`}
            onClick={openCustom}
          >
            <Calendar size={13} />
            {isCustom ? rangeLabel : "Custom"}
          </button>
        </div>
        <div
          className={`mo-daybars-scroll${scrolls ? " on" : ""}`}
          ref={scRef}
        >
        <div
          className={`mo-daybars-plot${dense ? " dense" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${DAYS + ahead}, minmax(${scrolls ? 30 : 0}px, 1fr))`,
            minWidth: hasToday ? `${((DAYS + ahead) / view) * 100}%` : undefined,
          }}
        >
          {days.map((x, i) => {
            const t = tot(x);
            const on = selectedDate === x.k;
            const isToday = x.k === dayKey(today);
            const dow = x.d.getDay();
            const label = x.d.toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
            });
            const tipSide =
              dayHover?.i === i
                ? dayHover.side
                : "";
            return (
              <button
                key={x.k}
                type="button"
                data-mid={i === DAYS - 1 ? "" : undefined}
                className={`mo-daybar${on ? " on" : ""}${selectedDate && !on ? " dim" : ""}${isToday ? " today" : ""}${dow === 0 || dow === 6 ? " wknd" : ""}`}
                onClick={() => setSelectedDate(on ? "" : x.k)}
                onMouseEnter={(e) => {
                  // Flip the tooltip by where the bar sits in
                  // the visible (scrolled) area.
                  const r = e.currentTarget.getBoundingClientRect();
                  const box = (
                    e.currentTarget.closest(".mo-daybars-scroll") ||
                    e.currentTarget.parentElement
                  ).getBoundingClientRect();
                  const side =
                    r.left - box.left < 80 ? " l" : box.right - r.right < 80 ? " r" : "";
                  setDayHover({ i, side });
                }}
                onMouseLeave={() => setDayHover((h) => (h?.i === i ? null : h))}
                onFocus={() => setDayHover({ i, side: "" })}
                onBlur={() => setDayHover((h) => (h?.i === i ? null : h))}
                aria-label={`${label}: ${t} orders — Online ${x.upi}, ₹99 advance ${x.adv}, COD ${x.cod}`}
                aria-pressed={on}
              >
                {dayHover?.i === i && (
                  <span className={`mo-daybar-tip${tipSide}`} role="tooltip">
                    <span className="mo-daybar-tip-h">
                      {label} · <b>{t} order{t === 1 ? "" : "s"}</b>
                    </span>
                    {[
                      ["upi", "Online", x.upi],
                      ["adv", "₹99 advance", x.adv],
                      ["cod", "COD", x.cod],
                    ].map(([k, l, v]) => (
                      <span className="mo-daybar-tip-r" key={k}>
                        <i className={k} />
                        {l}
                        <b>{v}</b>
                      </span>
                    ))}
                    {(x.speed > 0 || x.gift > 0) && (
                      <span className="mo-daybar-tip-x">
                        {x.speed > 0 && `⚡ Speed ${x.speed}`}
                        {x.speed > 0 && x.gift > 0 && " · "}
                        {x.gift > 0 && `🎁 Gift ${x.gift}`}
                      </span>
                    )}
                  </span>
                )}
                <span className="mo-daybar-n">{dense ? "" : t || ""}</span>
                <span className="mo-daybar-track">
                  <span className="mo-daybar-col" style={{ height: `${(t / max) * 100}%` }}>
                    {x.cod > 0 && <span className="cod" style={{ flexGrow: x.cod }} />}
                    {x.adv > 0 && <span className="adv" style={{ flexGrow: x.adv }} />}
                    {x.upi > 0 && <span className="upi" style={{ flexGrow: x.upi }} />}
                  </span>
                </span>
                {!dense && (
                  <span className="mo-daybar-tags">
                    {x.speed > 0 && <i className="speed">⚡{x.speed}</i>}
                    {x.gift > 0 && <i className="gift">🎁{x.gift}</i>}
                  </span>
                )}
                <span className="mo-daybar-d">
                  {(!dense || (DAYS - 1 - i) % labelEvery === 0) && (
                    <>
                      <small>
                        {isToday
                          ? "Today"
                          : dense || x.d.getDate() === 1
                            ? x.d.toLocaleDateString("en-IN", { month: "short" })
                            : x.d.toLocaleDateString("en-IN", { weekday: "narrow" })}
                      </small>
                      {x.d.getDate()}
                    </>
                  )}
                </span>
              </button>
            );
          })}
          {Array.from({ length: ahead }, (_, i) => {
            const d = new Date(today);
            d.setDate(d.getDate() + i + 1);
            return (
              <span key={`n${i}`} className="mo-daybar ahead" aria-hidden="true">
                <span className="mo-daybar-n" />
                <span className="mo-daybar-track" />
                <span className="mo-daybar-tags" />
                <span className="mo-daybar-d">
                  <small>{d.toLocaleDateString("en-IN", d.getDate() === 1 ? { month: "short" } : { weekday: "narrow" })}</small>
                  {d.getDate()}
                </span>
              </span>
            );
          })}
        </div>
        </div>
        </motion.div>
        )}
        </AnimatePresence>

        {/* Custom range — slide-up sheet like the bill. */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {dayRangeSheet &&
                (() => {
                  const close = () => setDayRangeSheet(false);
                  const f = fromYmd(dayRangeDraft.from);
                  const t = fromYmd(dayRangeDraft.to);
                  const span = f && t ? Math.round((t - f) / 86400000) + 1 : 0;
                  const err = !f || !t
                    ? "Pick both dates."
                    : t < f
                      ? "The end date is before the start date."
                      : t > today
                        ? "The end date can't be in the future."
                        : span > MAX_DAYS
                          ? `Pick up to ${MAX_DAYS} days (this is ${span}).`
                          : "";
                  const back = (n) => {
                    const d0 = new Date(today);
                    d0.setDate(d0.getDate() - (n - 1));
                    return { from: ymd(d0), to: ymd(today) };
                  };
                  const presets = [
                    { k: "Last 60 days", ...back(60) },
                    { k: "Last 90 days", ...back(90) },
                    {
                      k: "This month",
                      from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)),
                      to: ymd(today),
                    },
                    {
                      k: "Last month",
                      from: ymd(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
                      to: ymd(new Date(today.getFullYear(), today.getMonth(), 0)),
                    },
                  ];
                  return (
                    <AdminSheet key="mo-range" className="mo-range-sheet" title="Custom range" sub={`Show the orders chart for any span up to ${MAX_DAYS} days.`} fill onClose={close}>
                        
                        
                        <div className="mo-sheet-body">
                          <div className="mo-range-presets">
                            {presets.map((p) => {
                              const on = p.from === dayRangeDraft.from && p.to === dayRangeDraft.to;
                              return (
                                <button
                                  key={p.k}
                                  type="button"
                                  className={on ? "on" : ""}
                                  onClick={() => setDayRangeDraft({ from: p.from, to: p.to })}
                                >
                                  {p.k}
                                </button>
                              );
                            })}
                          </div>
                          <div className="mo-range-fields">
                            <label>
                              <span>From</span>
                              <input
                                type="date"
                                value={dayRangeDraft.from}
                                max={dayRangeDraft.to || ymd(today)}
                                onChange={(e) =>
                                  setDayRangeDraft((d) => ({ ...d, from: e.target.value }))
                                }
                              />
                            </label>
                            <label>
                              <span>To</span>
                              <input
                                type="date"
                                value={dayRangeDraft.to}
                                min={dayRangeDraft.from || undefined}
                                max={ymd(today)}
                                onChange={(e) =>
                                  setDayRangeDraft((d) => ({ ...d, to: e.target.value }))
                                }
                              />
                            </label>
                          </div>
                          <p className={`mo-range-sum${err ? " err" : ""}`}>
                            {err ||
                              `${fmtShort(f)} – ${fmtShort(t)} · ${span} day${span === 1 ? "" : "s"}`}
                          </p>
                        </div>
                        <div className="mo-sheet-foot">
                          <button
                            type="button"
                            className="mo-sheet-clear"
                            onClick={() => {
                              setDayRange({ kind: "14" });
                              close();
                            }}
                          >
                            Reset to 14 days
                          </button>
                          <button
                            type="button"
                            className="mo-sheet-done"
                            disabled={!!err}
                            onClick={() => {
                              setDayRange({
                                kind: "custom",
                                from: dayRangeDraft.from,
                                to: dayRangeDraft.to,
                              });
                              if (!dayChartOpen) toggleDayChart();
                              close();
                            }}
                          >
                            Show graph
                          </button>
                        </div>
                      </AdminSheet>
                  );
                })()}
            </AnimatePresence>,
            moPortalTarget(),
          )}
      </div>
    );
  })()}
  </div>
  </section>
  <OrdersInsights
    orders={filteredOrders}
    placeOrders={placeBase}
    getDate={getOrderDate}
    placeOf={placeOf}
    placeFilter={placeFilter}
    setPlaceFilter={(v) => {
      setPlaceFilter(v);
      setOrdersPage(0);
    }}
  />
  </div>
  );
}
