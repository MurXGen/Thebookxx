import QuickOrder from "./QuickOrder";

export const metadata = {
  title: "How to Order Books Online in 3 Easy Steps | TheBookX",
  description:
    "Order books on TheBookX in 3 easy steps: pick your books, fill your address, and pay online or with cash on delivery. Need help? Message us on WhatsApp.",
  alternates: { canonical: "https://thebookx.in/quick-order" },
};

export default function QuickOrderPage() {
  return <QuickOrder />;
}
