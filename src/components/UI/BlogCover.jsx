"use client";
import "./BlogCover.styles.css";
import { useState } from "react";
import { optImg } from "@/lib/optImg";

// Picture of a blog post. Many posts name a picture that was never added, so the
// covers of the books in the post stand underneath and stay when it can't load.
export default function BlogCover({ src, alt = "", books = [], width = 400, eager = false }) {
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(!src);
  const [flat, setFlat] = useState({}); // cover → is it a plain front cover?

  // A loaded picture may finish before React wakes up, so check both ways
  const look = (el) => {
    if (!el?.complete) return;
    if (el.naturalWidth) setReady(true);
    else setGone(true);
  };
  const judge = (b, el) => {
    if (!el?.complete || flat[b] !== undefined) return;
    setFlat((f) => (f[b] !== undefined ? f : { ...f, [b]: el.naturalWidth > 0 && el.naturalWidth / el.naturalHeight < 0.8 }));
  };
  const fan = books.filter((b) => flat[b] !== false).slice(0, 3);
  const photo = !fan.length && books[0]; // only photos: show one, edge to edge

  return (
    <div className={`bcv${ready ? " bcv-pic" : ""}`}>
      {!ready &&
        (photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="bcv-full" src={optImg(photo, width)} alt="" loading="lazy" />
        ) : fan.length ? (
          <span className={`bcv-fan n${fan.length}`} aria-hidden="true">
            {fan.map((b) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={b} ref={(el) => judge(b, el)} onLoad={(e) => judge(b, e.currentTarget)} onError={(e) => judge(b, e.currentTarget)} src={optImg(b, 120)} alt="" loading={eager ? "eager" : "lazy"} />
            ))}
          </span>
        ) : (
          <span className="bcv-word" aria-hidden="true">
            The<span className="lab-mark">BookX</span>
          </span>
        ))}
      {!gone && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={`bcv-main${ready ? " on" : ""}`} ref={look} onLoad={() => setReady(true)} onError={() => setGone(true)} src={optImg(src, width)} alt={alt} loading={eager ? "eager" : "lazy"} />
      )}
    </div>
  );
}
