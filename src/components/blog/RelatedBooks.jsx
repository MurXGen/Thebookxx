import "./RelatedBooks.styles.css";
import BookCard from "@/components/BookCard";

// The books a post links to, with the same card as the rest of the store.
export default function RelatedBooks({ books = [] }) {
  if (!books.length) return null;
  return (
    <section className="pst-books" aria-labelledby="pst-books-h">
      <h2 id="pst-books-h">
        Books featured in this <span className="lab-mark">article</span>
      </h2>
      <div className="lk-grid">
        {books.map((b) => (
          <BookCard key={b.id || b.name} book={b} />
        ))}
      </div>
    </section>
  );
}
