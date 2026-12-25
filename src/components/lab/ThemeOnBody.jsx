"use client";
import { useEffect } from "react";

// Messages, pop-ups and the bag animation sit outside <main>, straight in the
// body, so the theme class and fonts go there too while this page is open.
// When the theme goes store-wide, put these on <body> in the root layout and drop this.
export default function ThemeOnBody({ fonts = "" }) {
  useEffect(() => {
    const add = ["book-theme", ...fonts.split(" ").filter(Boolean)];
    document.body.classList.add(...add);
    return () => document.body.classList.remove(...add);
  }, [fonts]);
  return null;
}
