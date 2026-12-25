"use client";
import "@/components/lab/Lab.styles.css";
import "@/components/lab/LabShelves.styles.css";
import "@/components/lab/LabExtras.styles.css";
import "@/components/lab/BookCardTheme.styles.css";
import "./Bag.styles.css";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search, User } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import MobileBottomNav from "@/components/MobileBottomNav";
import CartSupportSheet from "@/components/UI/CartSupportSheet";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import { Marked } from "@/components/browse/BrowsePage";

// Frame of the bag ("Marker" theme): its own header instead of the store
// navbar, so checkout has no way out but back. `nav`: show the bottom menu
// (empty bag; a full one has the pay bar there instead). `support`: bag details
// the support message carries. `gift`: button for an offer still to claim.
export default function BagFrame({ title, mark, note, stripes, nav, support, gift, onSearch, children }) {
  const [help, setHelp] = useState(false);
  return (
    <main className="lab bagm book-theme">
      <ThemeOnBody />
      <header className="bagm-head">
        <div className="bagm-bar">
          <Link href="/" className="bagm-ic bagm-back" aria-label="Back to the store">
            <ArrowLeft size={24} />
          </Link>
          <div className="bagm-ttl">
            <h1>
              <Marked text={title} mark={mark} />
            </h1>
            {note && <p>{note}</p>}
          </div>
          {gift}
          <button type="button" className="bagm-ic bagm-wa" onClick={() => setHelp(true)} aria-label="Need support?" title="Need support?">
            <FaWhatsapp size={24} />
          </button>
          <button type="button" className="bagm-ic" onClick={onSearch} aria-label="Search books" title="Search books">
            <Search size={22} />
          </button>
          <Link href="/profile" className="bagm-ic" aria-label="Your orders and profile" title="Your orders and profile">
            <User size={23} />
          </Link>
        </div>
      </header>
      {stripes}
      <div className="bagm-in">{children}</div>
      {nav && <MobileBottomNav />}
      <CartSupportSheet open={help} onClose={() => setHelp(false)} {...support} />
    </main>
  );
}
