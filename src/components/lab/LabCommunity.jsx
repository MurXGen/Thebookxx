"use client";
import "./LabExtras.styles.css";
import { useEffect, useState } from "react";
import { BookPlus, ShoppingBag, Star, Zap } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import CommunityJoin from "@/components/CommunityJoin";

const ICONS = { order: ShoppingBag, faster: Zap, cart: BookPlus, review: Star };
const SHARE_URL = `https://wa.me/917710892108?text=${encodeURIComponent("Hi TheBookX! Sharing a photo of the books I received 📚")}`;

// Under the reviews: what readers are ordering now, the community, share a photo.
// The orders come from /api/live-activity (first names only) and are left out if it has none.
export default function LabCommunity() {
  const [events, setEvents] = useState(null); // null: still asking
  useEffect(() => {
    let alive = true;
    fetch("/api/live-activity")
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d) => alive && setEvents(d?.events || []));
    return () => {
      alive = false;
    };
  }, []);
  const list = !events ? [] : events.length < 5 ? [...events, ...events, ...events] : events;

  return (
    <div className="lv">
      {/* Its place is kept while asking; with no orders to show it goes away */}
      {!(events && !list.length) && (
      <div className="lv-view">
        {list.length > 0 && (
          <div className="lv-track" style={{ "--t": `${Math.max(32, list.length * 6)}s` }}>
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 || undefined}>
                {list.map((e, i) => {
                  const Icon = ICONS[e.type] || ShoppingBag;
                  return (
                    <li key={i}>
                      <Icon size={17} aria-hidden="true" />
                      <span><b>{e.name}</b>{e.city ? `, ${e.city}` : ""}: {e.text}</span>
                      <small>{e.time}</small>
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        )}
      </div>
      )}
      <div className="lv-acts">
        <CommunityJoin variant="hero" className="lv-join" />
        <a href={SHARE_URL} target="_blank" rel="noopener noreferrer" className="lv-share">
          <FaWhatsapp size={19} /> Got your books? Share a photo
        </a>
      </div>
    </div>
  );
}
