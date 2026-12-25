"use client";
import Image from "next/image";
import { useState } from "react";
import { BookOpen } from "lucide-react";
import { coverShape } from "@/lib/coverShape";

// Cover on the light grey panel used across the store. Photos fill the panel.
export default function QuickCover({ book, className = "", sizes = "240px", priority = false }) {
  const [shape, setShape] = useState("");
  const [broken, setBroken] = useState(false);
  return (
    <span className={`qcov ${className}`.trim()}>
      {book.image && book.image !== "/default-book.jpg" && !broken ? (
        <Image
          src={book.image}
          alt={`${book.name} book cover`}
          width={240}
          height={360}
          sizes={sizes}
          priority={priority}
          unoptimized={/^https?:/.test(book.image)}
          className={shape}
          onError={() => setBroken(true)}
          onLoad={(e) => setShape(coverShape(e.currentTarget))}
        />
      ) : (
        <BookOpen size={26} />
      )}
    </span>
  );
}
