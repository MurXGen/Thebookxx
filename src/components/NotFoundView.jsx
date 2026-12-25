"use client";
// "Nothing here" page in the Marker theme: the 404 page and order links that match no order.
import "./NotFoundView.styles.css";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

const SPINES = [64, 88, 74, 96, 0, 82, 92, 70]; // book heights in %, 0 is the gap

export default function NotFoundView({ code, title, mark, text, primary, secondary, links = [], linksTitle }) {
  return (
    <section className="nf">
      <div className="nf-shelf" aria-hidden="true">
        {SPINES.map((h, i) =>
          h ? <i key={i} style={{ height: `${h}%` }} /> : <b key={i}>{code}</b>,
        )}
      </div>
      <h1>
        {title} <span className="nf-mark">{mark}</span>
      </h1>
      <p>{text}</p>
      <form className="nf-find" action="/" role="search">
        <Search size={21} aria-hidden="true" />
        <input type="search" name="q" placeholder="Search books" aria-label="Search books" required />
        <button type="submit" aria-label="Search"><ArrowRight size={21} /></button>
      </form>
      <div className="nf-acts">
        <Link href={primary.href} className="nf-go">{primary.label}</Link>
        <Link href={secondary.href} className="nf-alt">{secondary.label}</Link>
      </div>
      {links.length > 0 && (
        <nav className="nf-links" aria-label={linksTitle}>
          <span>{linksTitle}</span>
          {links.map((l) => (
            <Link key={l.href} href={l.href}>{l.label}</Link>
          ))}
        </nav>
      )}
    </section>
  );
}
