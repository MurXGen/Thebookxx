// Book names for the Reading Tracker's "Add my own book": title, author, pages
// and cover from Open Library (free, no key). Asked from the server, so only the
// typed words are sent there, and each answer is kept and shared.
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";

const SIZE = 10;
const KEEP = new Map(); // "words|page" -> answer
const EXTRAS = /\b(summary|summaries|workbook|study guide|companion|journal|analysis|notes on|classicnotes|sparknotes|conversation starters|box(ed)? set)\b/i;

const plain = (s) => String(s || "").normalize("NFKD").replace(/\p{Mn}/gu, "").toLowerCase();

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const words = (params.get("q") || "").slice(0, 80).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)?.slice(0, 10) || [];
  const page = Math.min(5, Math.max(1, parseInt(params.get("page"), 10) || 1));
  if (words.join("").length < 3) return Response.json({ books: [], more: false });

  const key = `${words.join(" ")}|${page}`;
  let answer = KEEP.get(key);
  if (!answer) {
    const rl = rateLimit(`book-suggest:${clientIp(request)}`, { limit: 40, windowMs: 60000 });
    if (!rl.allowed) return tooMany(rl.retryAfter);
    try {
      const url = new URL("https://openlibrary.org/search.json");
      // Lower-case words only, so none is read as AND / OR / NOT. The last one may be half typed.
      url.searchParams.set("q", `title:(${words.join(" ")}*)`);
      url.searchParams.set("page", page);
      url.searchParams.set("limit", SIZE);
      url.searchParams.set("fields", "key,title,author_name,number_of_pages_median,cover_i");
      const res = await fetch(url, { signal: AbortSignal.timeout(8500), cache: "no-store" });
      if (!res.ok) throw new Error(`Open Library ${res.status}`);
      const json = await res.json();
      const wantsExtras = EXTRAS.test(words.join(" "));
      const seen = new Set();
      const books = (json.docs || [])
        .map((d) => ({
          id: d.key,
          name: String(d.title || "").trim(),
          author: d.author_name?.[0] || "",
          pages: d.number_of_pages_median > 9 ? d.number_of_pages_median : null,
          image: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : "",
        }))
        .filter((b) => {
          const name = plain(b.name);
          const id = `${name}|${plain(b.author)}`;
          if (!name || seen.has(id) || !words.some((w) => w.length > 2 && name.includes(plain(w)))) return false;
          seen.add(id);
          return wantsExtras || !EXTRAS.test(b.name);
        });
      answer = { books, more: page < 5 && page * SIZE < (json.numFound || 0) };
      if (KEEP.size > 800) KEEP.delete(KEEP.keys().next().value);
      KEEP.set(key, answer);
    } catch {
      return Response.json({ error: "Search is not answering" }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
  }
  return Response.json(answer, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" },
  });
}
