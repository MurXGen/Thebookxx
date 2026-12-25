"use client";
import { useEffect, useState } from "react";
import { optImg } from "@/lib/optImg";

// Three covers fanned out. Tall pictures are flat front covers; square and wide
// ones are photos with a table or a hand in them, so those are skipped.
export default function CoverFan({ images }) {
  const [covers, setCovers] = useState([]);
  useEffect(() => {
    let on = true;
    const tall = (src) =>
      new Promise((done) => {
        const img = new Image();
        img.onload = () => done(img.naturalWidth / img.naturalHeight < 0.75 ? src : null);
        img.onerror = () => done(null);
        img.src = src;
      });
    Promise.all(images.slice(0, 9).map((s) => tall(optImg(s, 160)))).then((all) => {
      const good = all.filter(Boolean).slice(0, 3);
      if (on && good.length === 3) setCovers(good);
    });
    return () => {
      on = false;
    };
  }, [images]);
  return (
    <div className="br-fan" aria-hidden="true">
      {covers.map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" />
      ))}
    </div>
  );
}
