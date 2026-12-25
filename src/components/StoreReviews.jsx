import "./StoreReviews.styles.css";
import { Stars } from "@/components/lab/ReaderTrust";
import { storeReviews } from "@/utils/storeReviews";

// What shoppers say about the store: shown on books without reviews of their
// own. Newest first, one row to swipe.
export default function StoreReviews() {
  return (
    <ul className="srv" tabIndex={0} aria-label="Store reviews">
      {[...storeReviews].reverse().map((r) => (
        <li key={r.id}>
          <Stars value={r.rating} label={`${r.rating} out of 5 stars`} />
          <p>{r.review}</p>
          <b>{r.name}</b>
          <small>
            {r.location} · {r.date}
          </small>
        </li>
      ))}
    </ul>
  );
}
