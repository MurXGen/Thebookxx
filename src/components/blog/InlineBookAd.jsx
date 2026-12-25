import "./InlineBookAd.styles.css";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { optImg } from "@/lib/optImg";
import { slugifyText } from "@/utils/blogExtras";

// A book from the post, shown between two sections of it.
export default function InlineBookAd({ book, label = "Editor's pick" }) {
  if (!book) return null;
  const href = `/books/${slugifyText(book.name)}`;
  return (
    <aside className="pst-book" aria-label="Recommended book">
      <Link href={href}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {book.image && <img src={optImg(book.image, 96)} alt={book.name} loading="lazy" />}
        <span className="pst-book-tx">
          <small>{label}</small>
          <b>{book.name}</b>
          {book.author && <span>by {book.author}</span>}
          {book.discountedPrice != null && (
            <span className="pst-book-pr">
              <strong>₹{book.discountedPrice}</strong>
              {book.originalPrice > book.discountedPrice && <s>₹{book.originalPrice}</s>}
            </span>
          )}
        </span>
        <span className="pst-book-go">
          See book <ArrowRight size={18} aria-hidden="true" />
        </span>
      </Link>
    </aside>
  );
}
