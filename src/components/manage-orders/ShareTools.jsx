"use client";
// Create product (a shareable price link) and UTM links (campaign links).
import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import BookCoverImg from "@/components/BookCoverImg";
import { bookImages } from "@/utils/bookImages";
import { encodeProduct } from "@/utils/customBooks";
import "./FileReview.css";
import "./Pages.css";

// Customer links always open the store, also when this runs on the admin site.
const STORE = "https://www.thebookx.in";

function useCopy(showToast) {
  const [copied, setCopied] = useState("");
  const copy = async (text, tag, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(tag);
      setTimeout(() => setCopied(""), 1700);
      showToast(msg, "success");
    } catch {
      showToast("Couldn't copy the link.", "error");
    }
  };
  return [copied, copy];
}

export function ProductLink({ showToast }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [find, setFind] = useState("");
  const [slug, setSlug] = useState("");
  const [copied, copy] = useCopy(showToast);
  const q = (find || name).trim().toLowerCase();
  // Covers load only for a search, never all at once. The product name is
  // used until something else is typed in the cover box.
  const covers = useMemo(() => {
    if (q.length < 2) return [];
    const words = q.split(/[^a-z0-9]+/).filter(Boolean);
    return Object.keys(bookImages).filter((k) => words.every((w) => k.includes(w))).slice(0, 24);
  }, [q]);
  const ok = name.trim() && Number(price) > 0;
  const link = ok ? `${STORE}/p/${encodeProduct({ name, price, imageSlug: slug })}` : "";
  return (
    <div className="fr pg-two">
      <form className="fr-sec pg-form" onSubmit={(e) => e.preventDefault()}>
        <p>The customer opens the link, adds the book to their bag and pays as usual.</p>
        <label className="pg-field"><span>Book name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example, Rich Dad Poor Dad" /></label>
        <label className="pg-field is-short"><span>Price in ₹</span><input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} placeholder="For example, 199" /></label>
        <label className="pg-field"><span>Cover</span><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search covers by book name" /></label>
        {covers.length > 0 ? (
          <div className="pl-covers" role="group" aria-label="Pick a cover">
            {covers.map((k) => (
              <button key={k} type="button" className={slug === k ? "on" : ""} aria-pressed={slug === k} title={k.replace(/-/g, " ")} onClick={() => setSlug(slug === k ? "" : k)}>
                <img src={bookImages[k]} alt={k.replace(/-/g, " ")} loading="lazy" />
              </button>
            ))}
          </div>
        ) : (
          <p className="pg-hint">{q.length < 2 ? "Covers that match the name show here." : `No cover matches “${find || name}”. The link works without one.`}</p>
        )}
      </form>
      <section className="fr-sec pl-view">
        <h2>What they see</h2>
        <div className="pl-book">
          <span className="pl-cover"><BookCoverImg key={slug || "none"} src={slug ? bookImages[slug] : ""} name={name.trim() || "Book name"} /></span>
          <b>{name.trim() || "Book name"}</b>
          <strong>{Number(price) > 0 ? `₹${Number(price).toLocaleString("en-IN")}` : "Add a price"}</strong>
        </div>
        <button type="button" className="fr-btn is-main" disabled={!ok} onClick={() => copy(link, "p", "Product link copied")}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Link copied" : "Copy link"}
        </button>
      </section>
    </div>
  );
}

const SOURCES = ["instagram", "youtube", "whatsapp", "telegram", "facebook"];
const PLACES = ["reel", "story", "bio", "post", "video", "broadcast"];
const tag = (s) => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");

function Pick({ label, list, value, onChange, custom }) {
  return (
    <fieldset className="pg-field">
      <legend>{label}</legend>
      <div className="pg-chips">
        {list.map((x) => <button key={x} type="button" aria-pressed={value === x} onClick={() => onChange(value === x ? "" : x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}
        <input aria-label={custom} placeholder={custom} value={list.includes(value) ? "" : value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </fieldset>
  );
}

export function UtmLinks({ showToast }) {
  const [base, setBase] = useState("https://thebookx.in/");
  const [campaign, setCampaign] = useState("");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [content, setContent] = useState("");
  const [copied, copy] = useCopy(showToast);
  // null while the page address is not a full one yet (still being typed).
  const build = (place) => {
    let b = base.trim() || "https://thebookx.in/";
    if (!/^https?:\/\//i.test(b)) b = `https://${b}`;
    try {
      const u = new URL(b);
      [["source", source], ["medium", place ?? medium], ["campaign", campaign], ["content", content]].forEach(([k, v]) => tag(v) && u.searchParams.set(`utm_${k}`, tag(v)));
      return u.toString();
    } catch {
      return null;
    }
  };
  const link = build();
  const ready = tag(campaign) && tag(source) && link;
  return (
    <div className="fr pg-two">
      <form className="fr-sec pg-form" onSubmit={(e) => e.preventDefault()}>
        <p>Visits from each link are counted in the utm tab of the sheet.</p>
        <label className="pg-field"><span>Campaign, or who is posting</span><input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="For example, Diwali sale" /></label>
        <Pick label="Where it is posted" list={SOURCES} value={source} onChange={setSource} custom="Somewhere else" />
        <Pick label="Kind of post" list={PLACES} value={medium} onChange={setMedium} custom="Something else" />
        <label className="pg-field"><span>Extra label <em>optional</em></span><input value={content} onChange={(e) => setContent(e.target.value)} placeholder="For example, post 1" /></label>
        <label className="pg-field"><span>Page to open</span><input value={base} onChange={(e) => setBase(e.target.value)} aria-invalid={!link} /></label>
        {!link && <p className="pg-hint is-bad">That isn&apos;t a full web address yet.</p>}
      </form>
      <section className="fr-sec pl-view">
        <h2>Your link</h2>
        {ready ? (
          <>
            <p className="ut-link">{link}</p>
            <button type="button" className="fr-btn is-main" onClick={() => copy(link, "main", "Link copied")}>{copied === "main" ? <Check size={16} /> : <Copy size={16} />} {copied === "main" ? "Copied" : "Copy link"}</button>
            <h3>One for each kind of post</h3>
            <ul className="ut-list">
              {PLACES.map((m) => (
                <li key={m}>
                  <span>{m[0].toUpperCase() + m.slice(1)}</span>
                  <button type="button" className="fr-btn" onClick={() => copy(build(m), m, `${m} link copied`)}>{copied === m ? <Check size={15} /> : <Copy size={15} />} {copied === m ? "Copied" : "Copy"}</button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="pg-hint">Add a campaign and where it is posted.</p>
        )}
      </section>
    </div>
  );
}
