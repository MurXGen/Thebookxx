// app/category/page.js — same shelves as /books, which is the address Google should keep.
import { books } from "@/utils/book";
import { categoryShelves } from "@/lib/categoryShelves";
import BooksBrowser from "@/components/BooksBrowser";

export const metadata = {
  title: "All Book Categories: Fiction, Self-Help, Business & More",
  description: `Browse ${books.length}+ books across every category on TheBookX: fiction, self-help, business, finance, thrillers, romance, children's books and more.`,
  alternates: { canonical: "https://thebookx.in/books" },
};

export default function CategoriesPage() {
  return <BooksBrowser categories={categoryShelves()} totalBooks={books.length} />;
}
