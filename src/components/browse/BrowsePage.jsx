import "@/components/lab/Lab.styles.css";
import "@/components/lab/LabShelves.styles.css";
import "@/components/lab/LabExtras.styles.css";
import "@/components/lab/BookCardTheme.styles.css";
import "./Browse.styles.css";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import CartBar from "@/components/CartBar";
import MobileBottomNav from "@/components/MobileBottomNav";
import Navbar from "@/components/Navbar";
import ThemeOnBody from "@/components/lab/ThemeOnBody";

// Frame of every browsing page ("Marker" theme): navbar, page, bag bar, bottom menu.
export default function BrowsePage({ children }) {
  return (
    <main className="lab br book-theme">
      <ThemeOnBody />
      <Navbar />
      {children}
      <CartBar />
      <MobileBottomNav />
    </main>
  );
}

// `text` with the words in `mark` highlighted
export function Marked({ text, mark }) {
  const at = mark ? text.indexOf(mark) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className="lab-mark">{mark}</span>
      {text.slice(at + mark.length)}
    </>
  );
}

// The cream stripe on top. crumbs: [{label, href}], the last one is this page.
export function BrowseHero({ crumbs, title, mark, side, children }) {
  return (
    <header className="br-hero">
      <nav className="br-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        {crumbs.map((c) => (
          <span key={c.label}>
            <ChevronRight size={15} aria-hidden="true" />
            {c.href ? <Link href={c.href}>{c.label}</Link> : <b aria-current="page">{c.label}</b>}
          </span>
        ))}
      </nav>
      <div className="br-hero-in">
        <div className="br-say">
          <h1>
            <Marked text={title} mark={mark} />
          </h1>
          {children}
        </div>
        {side}
      </div>
    </header>
  );
}

export function BrowseFaq({ title, faqs }) {
  return (
    <section className="br-faq" aria-labelledby="br-faq-h">
      <h2 id="br-faq-h">{title}</h2>
      <div>
        {faqs.map((f, i) => (
          <details key={f.q} open={i === 0}>
            <summary>
              <h3>{f.q}</h3>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
