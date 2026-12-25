import "./LabExtras.styles.css";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Short "About us" (copy mirrors /about-us and the live homepage)
export default function LabAbout() {
  return (
    <section id="hs-about" className="la2" aria-labelledby="la2-h">
      <h2 id="la2-h">
        Great books, <span className="lab-mark">priced for</span> every reader
      </h2>
      <div>
        <h3>Genuine books, honest prices, delivered with care</h3>
        <p>
          TheBookX (formerly Uskillbook) is an India-first online bookstore. We hand-pick genuine bestsellers, self-help
          and fiction, pack them with care and deliver them across India — with friendly help a WhatsApp message away.
        </p>
        <Link href="/about-us">
          Read our story <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
