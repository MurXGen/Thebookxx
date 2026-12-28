"use client";
// Orders page: filters.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Download, LayoutGrid, List } from "lucide-react";

export default function FilterSheet({ p }) {
  const {
    ORDER_PHASES, chips, clearAll, compactCards, dateFrom, dateTo, distinctPayments,
    exportGettingShippedCSV, fastFirst, orderView, paymentFilter, quickStatuses, realOrders,
    setCompactCards, setCoversModalOpen, setDateFrom, setDateTo, setFastFirst, setOrderView,
    setOrdersPage, setPaymentFilter, setSelectedDate, setShowFilters, setSortOrder,
    setStatusFilter, sortOrder, statusFilter,
  } = p;
  return (
    (() => {
    const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const daysAgo = (n) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return ymd(d);
    };
    const presets = [
      { k: "Today", from: ymd(today), to: ymd(today) },
      { k: "Last 7 days", from: daysAgo(6), to: ymd(today) },
      { k: "Last 30 days", from: daysAgo(29), to: ymd(today) },
      {
        k: "This month",
        from: ymd(new Date(today.getFullYear(), today.getMonth(), 1)),
        to: ymd(today),
      },
    ];
    const statusVal =
      Array.isArray(statusFilter) && statusFilter.length === 1
        ? statusFilter[0]
        : "custom";
    return (
      <AdminSheet key="mo-sheet" title="Filters and view" fill side onClose={() => setShowFilters(false)}>
          
          

          <div className="mo-sheet-body">
            <section className="mo-sheet-sec">
              <h4>Status</h4>
              <select
                className="mo-sheet-select"
                value={statusVal}
                onChange={(e) => setStatusFilter([e.target.value])}
              >
                {statusVal === "custom" && (
                  <option value="custom" disabled>
                    Custom…
                  </option>
                )}
                <option value="active">Active (default)</option>
                <option value="all">All statuses</option>
                <optgroup label="Flow">
                  {ORDER_PHASES.map((p) => (
                    <option key={p.key} value={`phase:${p.key}`}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Exact status">
                  {quickStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                  <option value="returns">Returns · pending</option>
                  <option value="unconfirmed">Unconfirmed</option>
                </optgroup>
              </select>
            </section>

            <section className="mo-sheet-sec">
              <h4>Payment</h4>
              <div className="mo-seg wrap">
                {["all", ...distinctPayments].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={paymentFilter === p ? "on" : ""}
                    onClick={() => setPaymentFilter(p)}
                  >
                    {p === "all" ? "All" : p}
                  </button>
                ))}
              </div>
            </section>

            <section className="mo-sheet-sec">
              <h4>Date</h4>
              <div className="mo-seg wrap">
                {presets.map((p) => (
                  <button
                    key={p.k}
                    type="button"
                    className={dateFrom === p.from && dateTo === p.to ? "on" : ""}
                    onClick={() => {
                      setSelectedDate("");
                      setDateFrom(p.from);
                      setDateTo(p.to);
                    }}
                  >
                    {p.k}
                  </button>
                ))}
                <button
                  type="button"
                  className={!dateFrom && !dateTo ? "on" : ""}
                  onClick={() => {
                    setSelectedDate("");
                    setDateFrom("");
                    setDateTo("");
                  }}
                >
                  Any time
                </button>
              </div>
              <div className="mo-sheet-dates">
                <label>
                  <span>From</span>
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </label>
                <label>
                  <span>To</span>
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </label>
              </div>
            </section>

            <section className="mo-sheet-sec">
              <h4>View</h4>
              <div className="mo-sheet-row">
                <span>Layout</span>
                <div className="mo-seg">
                  <button
                    type="button"
                    className={orderView === "cards" ? "on" : ""}
                    onClick={() => setOrderView("cards")}
                  >
                    <LayoutGrid size={14} /> Cards
                  </button>
                  <button
                    type="button"
                    className={orderView === "table" ? "on" : ""}
                    onClick={() => setOrderView("table")}
                  >
                    <List size={14} /> Table
                  </button>
                </div>
              </div>
              <div className="mo-sheet-row">
                <span>Sort</span>
                <div className="mo-seg">
                  <button
                    type="button"
                    className={sortOrder === "desc" ? "on" : ""}
                    onClick={() => setSortOrder("desc")}
                  >
                    Newest
                  </button>
                  <button
                    type="button"
                    className={sortOrder === "asc" ? "on" : ""}
                    onClick={() => setSortOrder("asc")}
                  >
                    Oldest
                  </button>
                </div>
              </div>
              <label className="mo-sheet-row mo-sheet-check">
                <span>
                  Thunder &amp; Express first
                  <em>Undelivered fast orders stay on top</em>
                </span>
                <input
                  type="checkbox"
                  checked={fastFirst}
                  onChange={(e) => {
                    setFastFirst(e.target.checked);
                    setOrdersPage(0);
                  }}
                />
              </label>
              {orderView === "cards" && (
                <div className="mo-sheet-row">
                  <span>Card detail</span>
                  <div className="mo-seg">
                    <button
                      type="button"
                      className={!compactCards ? "on" : ""}
                      onClick={() => setCompactCards(false)}
                    >
                      Full
                    </button>
                    <button
                      type="button"
                      className={compactCards ? "on" : ""}
                      onClick={() => setCompactCards(true)}
                    >
                      Compact
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="mo-sheet-sec">
              <h4>Export</h4>
              <div className="mo-sheet-actions">
                <button
                  type="button"
                  onClick={() => {
                    exportGettingShippedCSV();
                    setShowFilters(false);
                  }}
                >
                  <Download size={15} /> Shipped CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCoversModalOpen(true);
                    setShowFilters(false);
                  }}
                >
                  <Download size={15} /> Covers PNG
                </button>
              </div>
            </section>
          </div>

          <div className="mo-sheet-foot">
            <button
              type="button"
              className="mo-sheet-clear"
              disabled={chips.length === 0}
              onClick={clearAll}
            >
              Clear all
            </button>
            <button
              type="button"
              className="mo-sheet-done"
              onClick={() => setShowFilters(false)}
            >
              Show {realOrders.length.toLocaleString()} order
              {realOrders.length === 1 ? "" : "s"}
            </button>
          </div>
        </AdminSheet>
    );
  })()
  );
}
