import BrowsePage from "@/components/browse/BrowsePage";

// Shared shell for the policy & company pages (/about-us, /contact-us,
// /privacy, /terms, /refund, /shipping). The "(legal)" route group does not
// change any URL; it only gives these pages the site's frame.
export default function LegalLayout({ children }) {
  return <BrowsePage>{children}</BrowsePage>;
}
