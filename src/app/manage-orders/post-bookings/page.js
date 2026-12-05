import { redirect } from "next/navigation";

// Short link: /manage-orders/post-bookings → the Post bookings page.
export default function PostBookingsRedirect() {
  redirect("/manage-orders?view=post-bookings");
}
