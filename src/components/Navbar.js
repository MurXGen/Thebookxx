"use client";
import "./Navbar.styles.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Search, User, Wallet, Zap } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { HiOutlineShoppingBag } from "react-icons/hi2";
import { useStore } from "@/context/StoreContext";
import { trackEvent } from "@/lib/ga";
import { GetAppButton } from "@/components/AppInstall";
import DeliveryCheckBar, { openPincodeSheet } from "@/components/DeliveryCheckBar";
import useInBrowser from "@/lib/useInBrowser";
import SearchOverlay from "@/components/SearchOverlay";
import { NavbarGift } from "@/components/GiftButton";
import LabSpeed from "./lab/LabSpeed";
import usePlace from "./lab/usePlace";
import useWallet from "./lab/useWallet";

const LINKS = [
  { href: "/books", label: "Books" },
  { href: "/1rupee", label: "₹1 Books" },
  { href: "/combos", label: "Combos" },
  { href: "/quickreads", label: "QuickReads" },
];

export default function Navbar() {
  const path = usePathname();
  const { cart, qrCart } = useStore();
  // The saved bag is only known in the browser, so the server and the first
  // paint both show no count.
  const inBrowser = useInBrowser();
  const count = inBrowser ? cart.reduce((s, i) => s + (i.qty || 1), 0) + (qrCart?.length || 0) : 0;

  const [search, setSearch] = useState({ open: false, q: "" });
  const { pin, city, local: fast } = usePlace();
  const wallet = useWallet();
  const [hidden, setHidden] = useState(false);
  const [lifted, setLifted] = useState(false); // page scrolled under the bar
  const last = useRef(0);

  // Shared search links: ?q= opens search with the words filled in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get("q") || params.get("search") || "").trim();
    if (q) Promise.resolve().then(() => setSearch({ open: true, q }));
  }, []);

  // Scrolling down hides the bar, scrolling up brings it back.
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        setLifted(y > 8);
        if (y < 90) setHidden(false);
        else if (Math.abs(y - last.current) > 6) setHidden(y > last.current);
        last.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // How much of the screen the bar covers, for things that stick below it.
  const bar = useRef(null);
  useEffect(() => {
    const el = bar.current;
    const set = () => document.body.style.setProperty("--nav-h", `${hidden ? 0 : el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hidden]);

  // A book was just added: bring the bar back so the bag has somewhere to go.
  useEffect(() => {
    const show = () => setHidden(false);
    window.addEventListener("bag-fx", show);
    return () => window.removeEventListener("bag-fx", show);
  }, []);

  const openSearch = () => {
    trackEvent("search_opened", { source: "navbar" });
    setSearch({ open: true, q: "" });
  };

  const eta = fast ? "1–5 days" : "4–9 days";

  return (
    <>
      <header ref={bar} className={`ln${hidden ? " ln-hide" : ""}${lifted ? " ln-up" : ""}`} onFocus={() => setHidden(false)}>
        <LabSpeed />
        <div className="ln-in">
          <Link href="/" className="ln-brand" aria-label="TheBookX home">
            <span className="ln-logo" aria-hidden="true">
              TheBook<i>X</i>
            </span>
            <small>formerly Uskillbook</small>
          </Link>

          <nav className="ln-links" aria-label="Main">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path?.startsWith(l.href) ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="ln-find">
            <button type="button" className="ln-search" onClick={openSearch} data-no-busy>
              <Search size={19} />
              <span>
                Search books<em>, authors</em>
              </span>
            </button>
            <button
              type="button"
              className={`ln-pin${pin ? " set" : ""}`}
              onClick={openPincodeSheet}
              aria-label={pin ? `Delivery to ${pin} in ${eta}. Change pincode` : "Set your delivery pincode"}
              data-no-busy
            >
              {fast ? <Zap size={17} /> : <MapPin size={17} />}
              <span>
                <b>{pin ? eta : "Set pincode"}</b>
                {pin ? <small>to {city || pin}</small> : null}
              </span>
            </button>
          </div>

          <div className="ln-acts">
            <GetAppButton source="navbar" compact className="ln-app" />
            <Link href="/wallet" className={`ln-ic ln-wal${wallet > 0 ? " has" : ""}`} aria-label={wallet === null ? "Wallet" : `Wallet, ₹${wallet}`}>
              <Wallet size={21} />
              {wallet > 0 && <span>₹{wallet}</span>}
            </Link>
            <NavbarGift />
            <a href="https://wa.me/917710892108" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" className="ln-ic ln-wa">
              <FaWhatsapp size={23} />
            </a>
            <Link href="/profile" aria-label="Account" className="ln-ic">
              <User size={22} />
            </Link>
            <Link href="/bag" aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`} className="ln-ic ln-bag" id="cart-fly-target">
              <HiOutlineShoppingBag size={22} />
              {count > 0 && <b key={count}>{count > 99 ? "99+" : count}</b>}
            </Link>
          </div>
        </div>
        {/* Bar hidden by CSS; mounted so its pincode sheet can open */}
        <DeliveryCheckBar />
      </header>
      <div className="ln-space" aria-hidden="true" />
      <SearchOverlay open={search.open} onClose={() => setSearch({ open: false, q: "" })} initialQuery={search.q} />
    </>
  );
}
