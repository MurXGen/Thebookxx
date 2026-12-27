// The short status a customer sees for the text saved in the sheet
// ("Money received" → Delivered, "Pre-cancellation" → Cancelled …).
import { isPaymentDue, isPaymentPending } from "@/lib/paymentPending";
import { isRefundInProcess, isRefundDone } from "@/lib/refundStatus";

export function customerStatus(raw) {
  const s = String(raw || "").toLowerCase();
  if (isPaymentDue(s)) return "Payment pending";
  if (/payment\s*failed/.test(s)) return "Payment failed";
  if (isPaymentPending(s)) return "Confirming payment";
  if (/unconfirmed/.test(s)) return "Not confirmed yet";
  if (/delivered|money received/.test(s)) return "Delivered";
  if (isRefundInProcess(s)) return "Refund processing";
  if (isRefundDone(s)) return "Refunded";
  if (/cancel|return/.test(s)) return "Cancelled";
  if (/hold/.test(s)) return /post/.test(s) ? "Held at the post office" : "On hold";
  if (/out\s*for\s*delivery/.test(s)) return "Out for delivery";
  if (/in\s*transit/.test(s)) return "In transit";
  if (/getting shipped/.test(s)) return "Getting shipped";
  if (/shipped/.test(s)) return "Shipped";
  if (/processing/.test(s)) return "Preparing";
  if (/pending/.test(s)) return "Not confirmed yet";
  return "Confirmed";
}
