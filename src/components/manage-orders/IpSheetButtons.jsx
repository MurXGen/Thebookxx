"use client";

// India Post bulk-file picker: "Speed Post" + "Contractual" rows with a count.
// One component for the Orders page, the Dispatch actions sheet and dispatch
// mode's Finish panel, so they all look and read the same. Extra rows
// (e.g. "Import filled .xlsx") can be passed as children.
import { Truck, Package } from "lucide-react";
import "./IpSheetButtons.css";

export default function IpSheetButtons({ speed, contract, children }) {
  const rows = [
    { k: "speed", Icon: Truck, ...speed },
    { k: "contract", Icon: Package, ...contract },
  ];
  return (
    <div className="mo-sheet-list ip-sheet-list">
      {rows.map(({ k, Icon, label, hint, n, onClick }) => (
        <button key={k} type="button" disabled={!n} onClick={onClick}>
          <Icon size={17} />
          <span>
            {label}
            {hint && <em>{hint}</em>}
          </span>
          <b>{n || 0}</b>
        </button>
      ))}
      {children}
    </div>
  );
}
