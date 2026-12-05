import { redirect } from "next/navigation";

// Short link: /manage-orders/collections → the Collections page.
export default function CollectionsRedirect() {
  redirect("/manage-orders?view=collections");
}
