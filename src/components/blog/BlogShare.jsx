"use client";
import "./BlogShare.styles.css";

import { useState } from "react";
import { Share2, Facebook, Link2, Check } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";

// Share / follow row (like a news article) to help posts spread. Uses the
// native share sheet on mobile plus explicit WhatsApp / X / Facebook / copy.
export default function BlogShare({ title, slug }) {
  const [copied, setCopied] = useState(false);
  const url = `https://thebookx.in/blogs/${slug}`;
  const text = `${title} — TheBookX`;

  const native = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch (_) {}
    } else copy(); // most computers have no share menu
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (_) {}
  };

  const wa = `https://wa.me/?text=${encodeURIComponent(text + " " + url)}`;
  const tw = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;

  return (
    <div className="pst-share">
      <b>Share this post</b>
      <div>
        <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp">
          <FaWhatsapp size={21} color="#0f7049" />
        </a>
        <a href={tw} target="_blank" rel="noopener noreferrer" aria-label="Share on X">
          <FaXTwitter size={19} />
        </a>
        <a href={fb} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook">
          <Facebook size={20} />
        </a>
        <button type="button" onClick={copy} aria-label={copied ? "Link copied" : "Copy link"} data-no-busy>
          {copied ? <Check size={20} /> : <Link2 size={20} />}
        </button>
        <button type="button" onClick={native} aria-label="More ways to share" data-no-busy>
          <Share2 size={19} />
        </button>
      </div>
      <span role="status">{copied ? "Link copied" : ""}</span>
    </div>
  );
}
