"use client";
import "./ListBooksForm.styles.css";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";

const WHATSAPP = "917710892108";

const ROLES = ["Author", "Publisher", "Bookstore", "Company / Brand"];
const LISTING_TYPES = [
  { key: "bulk", label: "Bulk listing (many titles)" },
  { key: "author", label: "All books by an author" },
  { key: "single", label: "A single / few titles" },
];

const ADDONS = [
  {
    key: "seo",
    label: "Book SEO",
    desc: "Rank your titles on Google & in-store search",
  },
  {
    key: "branding",
    label: "Branding & Better Visibility",
    desc: "Featured placement, banners & author page",
  },
  {
    key: "social",
    label: "Social Media Post",
    desc: "Promoted posts across our channels",
  },
];

const NEEDED = {
  "ly-brand": "Please add the author or brand name.",
  "ly-name": "Please add your name.",
  "ly-phone": "Please add your WhatsApp number.",
};

export default function ListBooksForm() {
  const [role, setRole] = useState("Author");
  const [listingType, setListingType] = useState("bulk");
  const [brand, setBrand] = useState("");
  const [titles, setTitles] = useState("");
  const [categories, setCategories] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [addons, setAddons] = useState({
    seo: false,
    branding: false,
    social: false,
  });
  const [error, setError] = useState("");

  const toggleAddon = (key) => setAddons((a) => ({ ...a, [key]: !a[key] }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const missing = !brand.trim() ? "ly-brand" : !name.trim() ? "ly-name" : !phone.trim() ? "ly-phone" : "";
    setError(missing);
    if (missing) {
      document.getElementById(missing)?.focus();
      return;
    }

    const listingLabel =
      LISTING_TYPES.find((l) => l.key === listingType)?.label || listingType;
    const selectedAddons = ADDONS.filter((a) => addons[a.key]).map(
      (a) => a.label,
    );

    const msg = ` *New Book Listing Request — TheBookX*

*I'm a:* ${role}
*Listing type:* ${listingLabel}
*Author / Brand:* ${brand}${titles ? `\n*No. of titles:* ${titles}` : ""}${
      categories ? `\n*Categories / Genre:* ${categories}` : ""
    }

*Add-ons wanted:*
${selectedAddons.length ? selectedAddons.map((a) => `• ${a}`).join("\n") : "• (none selected)"}

*Contact*
 ${name}
 ${phone}${email ? `\n ${email}` : ""}${
   message ? `\n\n*Message:* ${message}` : ""
 }

_Sent from the List Your Books page on thebookx.in_`;

    window.open(
      `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
    );
  };

  const field = (id, label, value, set, more = {}) => (
    <div className="ly-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          if (error === id) setError("");
        }}
        aria-invalid={error === id}
        aria-describedby={error === id ? `${id}-err` : undefined}
        {...more}
      />
      {error === id && (
        <p className="ly-err" id={`${id}-err`} role="alert">
          {NEEDED[id]}
        </p>
      )}
    </div>
  );

  return (
    <form className="ly-form" onSubmit={handleSubmit} id="list-form" noValidate>
      <h2>
        Tell us about your <span className="lab-mark">books</span>
      </h2>
      <p>
        Fill this in and we&apos;ll continue on WhatsApp — quick, personal, no
        back-and-forth emails.
      </p>

      <fieldset>
        <legend>I am a</legend>
        <div className="ly-picks">
          {ROLES.map((r) => (
            <button type="button" key={r} aria-pressed={role === r} onClick={() => setRole(r)} data-no-busy>
              {r}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>What do you want to list?</legend>
        <div className="ly-picks">
          {LISTING_TYPES.map((l) => (
            <button type="button" key={l.key} aria-pressed={listingType === l.key} onClick={() => setListingType(l.key)} data-no-busy>
              {l.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="ly-two">
        {field("ly-brand", "Author or brand name", brand, setBrand, { placeholder: "Murthy Thevar or Penguin" })}
        {field("ly-titles", "Number of titles (optional)", titles, setTitles, { placeholder: "12", inputMode: "numeric" })}
      </div>
      {field("ly-cats", "Categories or genre (optional)", categories, setCategories, { placeholder: "Self-help, Fiction, Business" })}

      <fieldset>
        <legend>Extras to sell more (optional)</legend>
        {ADDONS.map(({ key, label, desc }) => (
          <label key={key} className="ly-extra">
            <input type="checkbox" checked={addons[key]} onChange={() => toggleAddon(key)} />
            <i aria-hidden="true">{addons[key] && <Check size={17} strokeWidth={3} />}</i>
            <span>
              <b>{label}</b>
              <small>{desc}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="ly-two">
        {field("ly-name", "Your name", name, setName, { placeholder: "Full name", autoComplete: "name" })}
        {field("ly-phone", "WhatsApp number", phone, setPhone, { placeholder: "10-digit number", inputMode: "tel", autoComplete: "tel" })}
      </div>
      {field("ly-email", "Email (optional)", email, setEmail, { placeholder: "you@email.com", type: "email", autoComplete: "email" })}

      <div className="ly-field">
        <label htmlFor="ly-msg">Anything else? (optional)</label>
        <textarea
          id="ly-msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your books, timeline or goals…"
          rows={3}
        />
      </div>

      <button type="submit" className="lab-btn lab-btn-main">
        Continue on WhatsApp <ArrowRight size={19} aria-hidden="true" />
      </button>
      <p className="ly-note">
        We&apos;ll open WhatsApp with your details pre-filled — just hit send
        and our team takes it from there.
      </p>
    </form>
  );
}
