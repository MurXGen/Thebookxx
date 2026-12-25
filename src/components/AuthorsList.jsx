"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, Search, X } from "lucide-react";
import { optImg } from "@/lib/optImg";

const PAGE = 48;

// Every author. All links are in the page from the start (search engines follow
// them); the ones past `shown` are only hidden until asked for or searched.
export default function AuthorsList({ authors }) {
  const [find, setFind] = useState("");
  const [order, setOrder] = useState("books");
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(
    () => (order === "books" ? authors : [...authors].sort((a, b) => a.name.localeCompare(b.name))),
    [authors, order],
  );
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (a) => words.every((w) => `${a.name} ${a.genre}`.toLowerCase().includes(w));
  const total = list.filter(fits).length;
  let at = 0;

  return (
    <section className="au-all" aria-label="All authors">
      <div className="br-tools">
        <label className="br-find">
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search authors"
            aria-label="Search authors"
            value={find}
            onChange={(e) => {
              setFind(e.target.value);
              setShown(PAGE);
            }}
          />
          {find && (
            <button type="button" aria-label="Clear search" onClick={() => setFind("")} data-no-busy>
              <X size={19} />
            </button>
          )}
        </label>
        <div className="br-order" role="group" aria-label="Order">
          <button type="button" aria-pressed={order === "books"} onClick={() => setOrder("books")} data-no-busy>
            Most books
          </button>
          <button type="button" aria-pressed={order === "az"} onClick={() => setOrder("az")} data-no-busy>
            A to Z
          </button>
        </div>
      </div>
      <ul className="au-list">
        {list.map((a) => (
          <li key={a.slug} hidden={!(fits(a) && at++ < shown)}>
            <Link href={`/author/${a.slug}`} prefetch={false} aria-label={`Browse ${a.bookCount} ${a.bookCount === 1 ? "book" : "books"} by ${a.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={optImg(a.cover, 64)} alt="" loading="lazy" />
              <span>
                <b>{a.name}</b>
                <small>
                  {a.bookCount} {a.bookCount === 1 ? "book" : "books"}
                  {a.genre && ` · ${a.genre}`}
                </small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {total === 0 && <p className="au-none">No author called “{find}” here yet.</p>}
      {total > shown && (
        <button type="button" className="lab-btn au-more" onClick={() => setShown((n) => n + PAGE)} data-no-busy>
          Show more authors <ArrowDown size={18} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
