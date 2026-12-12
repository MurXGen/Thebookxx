"use client";
// After Chrome reloads the bag while the shopper was paying in their UPI app,
// reopen the "Verifying payment" screen for that order instead of dropping
// them back on the bag. Same checks as checkout: polls the order every 5s,
// auto-confirms at the same point, and "Open app" goes back to the UPI app.
// Once confirmed they land on their order page with the bag cleared.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import UpiAppPayModal from "./UpiAppPayModal";
import { readPendingUpi, clearPendingUpi } from "@/utils/pendingUpi";
import { fetchOrderStatusById } from "@/utils/googleFormOrder";
import { upiAppByName, launchUpiApp } from "@/utils/upiApps";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";

const UPI_ID = "7977960242-1@okbizaxis";

export default function UpiResume({ busy = false }) {
  const router = useRouter();
  const { clearCart } = useStore();
  const [pending, setPending] = useState(null);

  useEffect(() => {
    // Only after a reload/return: checkout's own UPI screen handles the rest.
    if (busy) return;
    const p = readPendingUpi();
    if (p) setPending(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!pending) return null;
  const app = upiAppByName(pending.app);
  const orderUrl = `/profile/${pending.phone}/orders/${encodeURIComponent(pending.oid)}`;

  const toOrder = (paid) => {
    clearPendingUpi();
    if (paid) clearCart?.();
    setPending(null);
    router.push(orderUrl);
  };

  return (
    <UpiAppPayModal
      open
      appLabel={app ? app.label : "your UPI app"}
      amount={pending.amount}
      advance={!!pending.advance}
      initialStage="verifying"
      upiId={UPI_ID}
      onLaunch={() => launchUpiApp(app, UPI_ID, pending.amount)}
      onPollStatus={async () => {
        try {
          const r = await fetchOrderStatusById(pending.oid);
          if (r?.confirmed) toOrder(true);
          else if (r?.failed) {
            clearPendingUpi();
            setPending(null);
            showToast("Your payment didn't go through. Please try again.", "error", { title: "Payment failed" });
          }
          return r;
        } catch {
          return null;
        }
      }}
      onAutoConfirm={() => {
        // Same as checkout: mark the order Processing, then show it.
        fetch("/api/order-write", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({
            action: "update",
            orderId: pending.oid,
            data: { "Order Status": "Processing" },
          }),
        }).catch(() => {});
        toOrder(true);
      }}
      onClose={() => toOrder(false)}
    />
  );
}
