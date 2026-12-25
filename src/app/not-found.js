// app/not-found.js
import NotFoundView from "@/components/NotFoundView";

const CATEGORIES = ["self-help", "fiction", "romance", "thriller", "mythology", "finance"];

export default function NotFound() {
  return (
    <NotFoundView
      code="404"
      title="This page isn't on"
      mark="our shelf"
      text="The link may be old or mistyped. Search for your book, or start from the full list."
      primary={{ href: "/books", label: "See all books" }}
      secondary={{ href: "/", label: "Go home" }}
      linksTitle="Popular categories"
      links={CATEGORIES.map((c) => ({ href: `/category/${c}`, label: c[0].toUpperCase() + c.slice(1) }))}
    />
  );
}
