import Link from "next/link";

const STAR = "M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.2l7.1-.9z";

export function Stars({ value, label }) {
  return (
    <span className="rt-stars" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {[0, 1, 2, 3, 4].map((i) => {
        const lit = Math.max(0, Math.min(1, value - i));
        return (
          <svg key={i} viewBox="0 0 24 24" style={{ "--i": i }}>
            {lit < 1 && <path d={STAR} className="off" />}
            {lit > 0 && <path d={STAR} style={lit < 1 ? { clipPath: `inset(0 ${100 - lit * 100}% 0 0)` } : undefined} />}
          </svg>
        );
      })}
    </span>
  );
}

// Average of the reviews readers left on /review. Shows nothing if it could
// not be read.
export default function ReaderTrust({ rating }) {
  if (!rating?.avg) return null;
  const avg = rating.avg.toFixed(1);
  return (
    <Link href="/review" className="rt" aria-label={`Rated ${avg} out of 5 by our readers. See reviews`}>
      <Stars value={rating.avg} />
      <span>
        <b>{avg}</b> <u>rated by readers</u>
      </span>
    </Link>
  );
}
