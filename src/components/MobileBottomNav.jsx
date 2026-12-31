"use client";
import "./MobileBottomNav.styles.css";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FaWhatsapp } from "react-icons/fa";
import { WA_NUMBER } from "@/lib/offerTimer";
import { ArrowRight, BookOpen, Home, LayoutGrid, Package, ShoppingBag } from "lucide-react";
import { readProfileCache } from "@/utils/profileCache";
import { useStore } from "@/context/StoreContext";
import useInBrowser from "@/lib/useInBrowser";

// The quick order stripe squeezes once each time the site is opened, not on every page
let squeezed = false;

/**
 * Fixed mobile-only bottom navigation for the storefront.
 * Tabs: Home · Cart · Categories · Reading (tracker) · Orders. Hidden on tablets/desktop
 * (>=768px). The floating Checkout bar (CartBar) stacks just above this nav —
 * handled in CSS via `body.has-bottom-nav`.
 */
export default function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  // The tapped tab lights up at once, before its page has loaded
  const [going, setGoing] = useState(null); // { href, from }
  const [orderCount, setOrderCount] = useState(0);
  const { cart, qrCart } = useStore();
  const inBrowser = useInBrowser();
  const cartCount = inBrowser ? cart.reduce((n, i) => n + (i.qty || 1), 0) + (qrCart?.length || 0) : 0;

  // The bottom nav (and the cart bar / offer strip stacked on it) stays put
  // while scrolling — only the top navbar hides on scroll.

  // Order count comes from the cached profile snapshot (saved phone). Read it on
  // mount and whenever the tab regains focus, so it reflects new orders.
  useEffect(() => {
    const readOrders = () => {
      try {
        const phone = localStorage.getItem("track_orders_phone");
        if (!phone) {
          setOrderCount(0);
          return;
        }
        const cached = readProfileCache(phone);
        const live = (cached?.orders || []).length;
        const pending = (cached?.pendingOrders || []).length;
        setOrderCount(live + pending);
      } catch {
        setOrderCount(0);
      }
    };
    readOrders();
    const onVisible = () => {
      if (document.visibilityState === "visible") readOrders();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", readOrders);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", readOrders);
    };
  }, []);

  // Flag the body so CartBar + page content can make room for the fixed nav.
  useEffect(() => {
    document.body.classList.add("has-bottom-nav");
    return () => document.body.classList.remove("has-bottom-nav");
  }, []);
  // The quick order stripe under the menu. Not in the bag: its own button is next.
  const quick = pathname !== "/bag";
  useEffect(() => {
    if (!quick) return;
    document.body.classList.add("has-quick");
    return () => document.body.classList.remove("has-quick");
  }, [quick]);
  const [squeeze, setSqueeze] = useState(false);
  useEffect(() => {
    if (!quick || squeezed) return;
    const t = setTimeout(() => {
      squeezed = true;
      setSqueeze(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [quick]);

  const tabs = [
    { key: "home", label: "Home", Icon: Home, href: "/" },
    { key: "cart", label: "Cart", Icon: ShoppingBag, href: "/bag", badge: cartCount },
    { key: "categories", label: "Categories", Icon: LayoutGrid, href: "/books" },
    { key: "reading", label: "Reading", Icon: BookOpen, href: "/reading-tracker" },
    // QuickReads tab hidden for now.
    {
      key: "orders",
      label: "Orders",
      Icon: Package,
      href: "/profile",
      badge: orderCount,
    },
  ];

  const next = going?.from === pathname ? going.href : null;
  const isActive = (href) =>
    next
      ? href === next
      : href === "/"
      ? pathname === "/"
      : pathname?.startsWith(href) || (href === "/books" && /^\/(category|book-sets|combos|1rupee)/.test(pathname || ""));

  return (
    <>
    <nav
      className="tbx-bottomnav"
      aria-label="Primary"
    >
      {tabs.map(({ key, label, Icon, href, badge }) => {
        const active = isActive(href);
        return (
          <button
            key={key}
            type="button"
            className={`tbx-bn-item${active ? " active" : ""}${next === href ? " going" : ""}`}
            onPointerDown={() => router.prefetch(href)}
            onClick={() => {
              if (href !== pathname) setGoing({ href, from: pathname });
              router.push(href);
            }}
            aria-current={active ? "page" : undefined}
            aria-label={
              badge ? `${label}, ${badge} item${badge > 1 ? "s" : ""}` : label
            }
          >
            <span className="tbx-bn-ic" data-bag-target={key === "cart" ? "" : undefined}>
              <Icon size={21} strokeWidth={active ? 2 : 1.75} />
              {badge > 0 && (
                <span className="tbx-bn-badge">{badge > 99 ? "99+" : badge}</span>
              )}
            </span>
            <span className="tbx-bn-label">{label}</span>
          </button>
        );
      })}
    </nav>
    {quick && (
      <div className={`tbx-quick${squeeze ? " squeeze" : ""}`}>
        <Link href="/quick-order" className="tbx-quick-go">
          <b>Quick order</b> <span>in 3 easy steps</span> <ArrowRight size={19} strokeWidth={2.6} aria-hidden="true" />
        </Link>
        <a
          className="tbx-quick-wa"
          href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Hi TheBookX, I want to place an order. Please help me.\n\nBooks I want: ")}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Get help to order on WhatsApp"
        >
          <FaWhatsapp size={19} aria-hidden="true" /> Help
        </a>
      </div>
    )}
    </>
  );
}
