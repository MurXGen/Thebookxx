"use client";
import "@/components/lab/Lab.styles.css";
import "@/components/lab/LabShelves.styles.css";
import "@/components/lab/LabExtras.styles.css";
import "@/components/lab/BookCardTheme.styles.css";
import "./Account.styles.css";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import { Marked } from "@/components/browse/BrowsePage";

// Frame of the shopper's own pages ("Marker" theme): profile, orders, wallet,
// wishlist. Cream header with a back button, the title and `right` (help, …).
export default function AccountFrame({ title, mark, note, back = "/", right, className = "", children }) {
  return (
    <main className={`lab acct book-theme ${className}`}>
      <ThemeOnBody />
      <header className="acct-head">
        <div className="acct-bar">
          <Link href={back} className="acct-back" aria-label="Back">
            <ArrowLeft size={24} />
          </Link>
          <div className="acct-ttl">
            <h1>
              <Marked text={title} mark={mark} />
            </h1>
            {note && <p>{note}</p>}
          </div>
          {right}
        </div>
      </header>
      <div className="acct-in">{children}</div>
    </main>
  );
}
