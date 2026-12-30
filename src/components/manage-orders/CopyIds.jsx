"use client";
// Copy a group of tracking IDs, then open the India Post page to paste them.
import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";

// Done before anything is waited for: Safari only lets a tap copy, and open a
// new tab, straight away.
export function copyNow(text) {
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(box);
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  box.remove();
  return ok;
}

// groups: [{ k, label, hint, ids }]
export default function CopyIds({ title, text, url, open, groups, showToast }) {
  const [done, setDone] = useState("");
  const copy = async (g) => {
    try {
      const list = g.ids.join(" ");
      if (!copyNow(list)) await navigator.clipboard.writeText(list);
      window.open(url, "_blank", "noopener,noreferrer");
      setDone(g.k);
      showToast(`${g.ids.length} tracking ID${g.ids.length === 1 ? "" : "s"} copied. Paste them on India Post.`, "success");
    } catch {
      showToast("Couldn't copy. Try again.", "error");
    }
  };
  return (
    <section className="fr-sec ci">
      <header>
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <a className="fr-btn" href={url} target="_blank" rel="noopener noreferrer">{open} <ExternalLink size={15} /></a>
      </header>
      <ul>
        {groups.map((g) => (
          <li key={g.k}>
            <span>
              <b>{g.label}</b>
              <small>{g.hint}</small>
            </span>
            <button type="button" className={`fr-btn${g.main && g.ids.length ? " is-main" : ""}`} disabled={!g.ids.length} title="Copies the tracking IDs and opens India Post" onClick={() => copy(g)}>
              {done === g.k ? <Check size={16} /> : <Copy size={16} />} {g.ids.length ? `Copy ${g.ids.length}` : "None"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
