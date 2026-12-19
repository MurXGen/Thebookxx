"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import { books } from "@/utils/book";
import { trackAddSource } from "@/lib/addSource";
import { trackAddToCart } from "@/lib/ga";
import { bagFx, watchTaps } from "@/lib/bagFx";
import { priceMode } from "@/lib/offerTimer";
import {
  getOneRupeeOfferData,
  permanentlyUnlockOffer,
  expireTimer,
  getRemainingOfferTime,
} from "@/utils/book";
import { hydrateCustomBooks } from "@/utils/customBooks";
import { syncPushSnapshot } from "@/utils/webPush";
import { showToast } from "@/context/ToastContext";

const StoreContext = createContext(null);
const BUYNOW_KEY = "tbx_buynow_stash";

// One ₹1 book per order, one copy. Enforced here so every button, link and
// saved bag follows it.
const isRupeeBook = (id) => books.find((b) => b.id === id)?.discountedPrice === 1;
const oneRupeeOnce = (items) => {
  let taken = false;
  return (Array.isArray(items) ? items : []).flatMap((i) => {
    if (!isRupeeBook(i?.id)) return [i];
    if (taken) return [];
    taken = true;
    return [i.qty > 1 ? { ...i, qty: 1 } : i];
  });
};

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => {
    if (typeof window === "undefined") return [];
    const savedCart = localStorage.getItem("cart");
    if (savedCart) {
      try {
        return oneRupeeOnce(JSON.parse(savedCart));
      } catch {
        return [];
      }
    }
    return [];
  });

  const [wishlist, setWishlist] = useState(() => {
    if (typeof window === "undefined") return [];
    const savedWishlist = localStorage.getItem("wishlist");
    if (savedWishlist) {
      try {
        return JSON.parse(savedWishlist);
      } catch {
        return [];
      }
    }
    return [];
  });

  // Cart reward the shopper has applied (₹ value of a flat offer, 0 = none).
  // Rewards unlock by cart value but only count once applied.
  const [appliedOfferValue, setAppliedOfferValue] = useState(0);
  useEffect(() => {
    try {
      const v = parseInt(localStorage.getItem("tbx_applied_offer") || "0", 10);
      if (v > 0) setAppliedOfferValue(v);
    } catch {}
  }, []);
  const applyOffer = (value) => {
    const v = Math.max(0, Number(value) || 0);
    setAppliedOfferValue(v);
    try {
      localStorage.setItem("tbx_applied_offer", String(v));
    } catch {}
  };
  const removeOffer = () => applyOffer(0);

  const [oneRupeeOffer, setOneRupeeOffer] = useState(null);
  const [isOneRupeeEnabled, setIsOneRupeeEnabled] = useState(false);

  // Register any persisted custom products into the catalogue so a cart that
  // contains one still resolves after a reload, then nudge a recompute.
  useEffect(() => {
    hydrateCustomBooks();
    setCart((prev) => [...prev]);
  }, []);

  // ── QuickReads cart (separate slice; each is a one-time ₹49 unlock) ──
  const [qrCart, setQrCart] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = JSON.parse(localStorage.getItem("qr_cart") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("qr_cart", JSON.stringify(qrCart));
    } catch {}
  }, [qrCart]);
  const addQuickRead = (bookId) =>
    setQrCart((prev) => (prev.includes(bookId) ? prev : [...prev, bookId]));
  const removeQuickRead = (bookId) =>
    setQrCart((prev) => prev.filter((id) => id !== bookId));
  const isInQrCart = (bookId) => qrCart.includes(bookId);
  const clearQrCart = () => setQrCart([]);

  // Function to calculate cart total
  const calculateCartTotal = (cartItems) => {
    return cartItems.reduce((sum, item) => {
      const book = books.find((b) => b.id === item.id);
      if (book) {
        return sum + book.discountedPrice * item.qty;
      }
      return sum;
    }, 0);
  };

  // Derive the cart total during render (memoised) instead of via an effect +
  // setState. The old effect caused a SECOND full re-render of every cart
  // consumer on each add-to-cart (setCart → render, then setCartTotal → render
  // again), which is what made adding feel laggy.
  // Bumped when the post-offer price rise is applied (see OfferPricing).
  const [priceVersion, setPriceVersion] = useState(0);
  useEffect(() => {
    const bump = () => setPriceVersion((n) => n + 1);
    window.addEventListener("tbx:prices-changed", bump);
    return () => window.removeEventListener("tbx:prices-changed", bump);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cartTotal = useMemo(() => calculateCartTotal(cart), [cart, priceVersion]);

  // Load one rupee offer data on mount
  useEffect(() => {
    const offerData = getOneRupeeOfferData();
    setOneRupeeOffer(offerData);

    // Check if timer has expired
    if (
      offerData?.timerUnlocked &&
      !offerData?.timerExpired &&
      !offerData?.permanentUnlocked
    ) {
      const remainingTime = getRemainingOfferTime();
      if (remainingTime <= 0) {
        expireTimer();
      }
    }

    // Update enabled status
    updateOneRupeeEnabledStatus(offerData, cartTotal);
  }, []);

  // Update enabled status whenever cart total or offer data changes
  const updateOneRupeeEnabledStatus = (offerData, total) => {
    if (!offerData) {
      setIsOneRupeeEnabled(false);
      return;
    }

    // If timer unlocked and not expired
    if (offerData.timerUnlocked && !offerData.timerExpired) {
      const elapsedMinutes = (Date.now() - offerData.unlockTime) / 1000 / 60;
      if (elapsedMinutes <= 10) {
        setIsOneRupeeEnabled(true);
        return;
      } else {
        expireTimer();
        setIsOneRupeeEnabled(false);
        return;
      }
    }

    setIsOneRupeeEnabled(false);
  };

  // Check for permanent unlock whenever cart total changes
  useEffect(() => {
    const offerData = getOneRupeeOfferData();
    setOneRupeeOffer(offerData);

    // Update enabled status
    updateOneRupeeEnabledStatus(offerData, cartTotal);

    // Check if we should permanently unlock
    if (cartTotal >= 299) {
      const currentOfferData = getOneRupeeOfferData();
      // Only permanently unlock if not already permanently unlocked
      if (!currentOfferData?.permanentUnlocked) {
        console.log("Permanently unlocking ₹1 books, cart total:", cartTotal);
        permanentlyUnlockOffer();
        setOneRupeeOffer({
          ...currentOfferData,
          permanentUnlocked: true,
          timerUnlocked: true,
        });
        setIsOneRupeeEnabled(true);

        // Dispatch event for UI feedback
        if (typeof window !== "undefined") {
          const event = new CustomEvent("oneRupeePermanentUnlock");
          window.dispatchEvent(event);
        }
      }
    }
  }, [cartTotal]);

  // Persist cart
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("cart", JSON.stringify(cart));
      syncPushSnapshot();
    }
  }, [cart]);

  // ── Abandoned-cart tracking ────────────────────────────────────────────────
  // Upsert ONE row per shopper/device (keyed by phone when logged in, else a
  // persistent device id) whenever the cart changes. Debounced so rapid +/−
  // taps collapse into a single write.
  const cartSyncTimer = useRef(null);
  const cartSyncedOnce = useRef(false);
  // One cart save in flight per tab; a newer snapshot waits and replaces any
  // older queued one, so two saves never race to create the same sheet row.
  const cartSyncBusy = useRef(false);
  const cartSyncNext = useRef(null);

  const getDeviceId = () => {
    if (typeof window === "undefined") return "";
    try {
      let id = localStorage.getItem("tbx_device_id");
      if (!id) {
        id =
          "dev_" +
          Math.random().toString(36).slice(2, 10) +
          Date.now().toString(36);
        localStorage.setItem("tbx_device_id", id);
      }
      return id;
    } catch {
      return "";
    }
  };

  const getCartIdentity = () => {
    if (typeof window === "undefined")
      return { key: "", phone: "", name: "", deviceId: "" };
    let phone = "";
    let name = "";
    try {
      phone = String(localStorage.getItem("track_orders_phone") || "")
        .replace(/\D/g, "")
        .slice(-10);
      name = String(localStorage.getItem("track_orders_name") || "").trim();
    } catch {}
    const deviceId = getDeviceId();
    // Key by the DEVICE id (stable) so that when the shopper logs in or enters
    // their name/number later, we update that same row instead of creating a new
    // one. Phone & name are carried as columns.
    return { key: deviceId, phone, name, deviceId };
  };

  const sendCartSnapshot = () => {
    if (typeof window === "undefined") return;
    const { key, phone, name, deviceId } = getCartIdentity();
    if (!key) return;
    const lines = cart.map((ci) => {
      const b = books.find((x) => x.id === ci.id);
      const nm = b?.name || ci.id;
      const q = ci.qty || 1;
      return q > 1 ? `${nm} x${q}` : nm;
    });
    const itemCount = cart.reduce((s, ci) => s + (ci.qty || 1), 0);
    const payload = {
      cartKey: key,
      name,
      phone,
      deviceId,
      books: lines.join(", "),
      itemCount,
      cartValue: cartTotal,
      source: `${window.location.pathname || ""}`,
    };
    queueCartSave(payload);
  };

  // Send cart saves one at a time. `known` tells the server this device already
  // has a sheet row (remembered after the first successful save), so it
  // updates instead of checking a lagging read and appending a duplicate.
  const queueCartSave = (payload) => {
    if (cartSyncBusy.current) {
      cartSyncNext.current = payload;
      return;
    }
    cartSyncBusy.current = true;
    const fire = () => {
      let known = false;
      try {
        known = localStorage.getItem("tbx_cart_row") === payload.deviceId;
      } catch {}
      const done = () => {
        cartSyncBusy.current = false;
        const next = cartSyncNext.current;
        cartSyncNext.current = null;
        if (next) queueCartSave(next);
      };
      try {
        fetch("/api/abandoned-cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, known }),
          keepalive: true,
        })
          .then((r) => r.json())
          .then((j) => {
            if (j && j.row) {
              try {
                localStorage.setItem("tbx_cart_row", payload.deviceId);
              } catch {}
            }
          })
          .catch(() => {})
          .finally(done);
      } catch {
        done();
      }
    };
    // Run the write in idle time so it never competes with the add-to-cart tap.
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(fire, { timeout: 2000 });
    } else {
      fire();
    }
  };

  // Mark the shopper's cart row as Converted once an order is placed.
  const markCartConverted = (orderId, phone) => {
    if (typeof window === "undefined") return;
    const { key, deviceId } = getCartIdentity();
    const cartKey = key || deviceId;
    if (!cartKey) return;
    const digits = String(phone || "").replace(/\D/g, "").slice(-10);
    try {
      fetch("/api/abandoned-cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "convert",
          cartKey,
          orderId,
          phone: digits,
        }),
        keepalive: true,
      }).catch(() => {});
      // Same device in the Pincodes tab → Converted = Yes.
      if (deviceId)
        fetch("/api/pincodes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "convert", deviceId, orderId, phone: digits }),
          keepalive: true,
        }).catch(() => {});
      // Same device in the Timers tab → Converted = Yes, with the price it paid
      // (offer price, or after the +₹20 rise).
      if (deviceId)
        fetch("/api/timers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "convert", deviceId, orderId, phone: digits, priceMode: priceMode() }),
          keepalive: true,
        }).catch(() => {});
    } catch {}
  };

  // Push the shopper's name/number onto their existing cart row once they become
  // known (login, scratch-card modal, checkout) — without touching the books.
  const lastIdentSig = useRef("");
  const maybeSyncIdentity = () => {
    if (typeof window === "undefined") return;
    const { deviceId, phone, name } = getCartIdentity();
    if (!deviceId) return;
    if (!phone && !name) return;
    const sig = `${phone}|${name}`;
    if (sig === lastIdentSig.current) return;
    lastIdentSig.current = sig;
    try {
      fetch("/api/abandoned-cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "identity",
          cartKey: deviceId,
          phone,
          name,
          known: (() => {
            try {
              return localStorage.getItem("tbx_cart_row") === deviceId;
            } catch {
              return false;
            }
          })(),
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Only track once there's something in the bag; after that, keep syncing
    // (including emptying) so the sheet reflects the live cart.
    if (cart.length === 0 && !cartSyncedOnce.current) return;
    // A Buy-now checkout holds a temporary one-book bag: don't record it as
    // the shopper's cart.
    if (buyNowActive) return;
    cartSyncedOnce.current = true;
    if (cartSyncTimer.current) clearTimeout(cartSyncTimer.current);
    cartSyncTimer.current = setTimeout(sendCartSnapshot, 2500);
    return () => {
      if (cartSyncTimer.current) clearTimeout(cartSyncTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, cartTotal]);

  // Watch for the shopper becoming identified (phone/name saved by any modal in
  // this tab) and update their cart row. Same-tab localStorage writes don't fire
  // a storage event, so we poll lightly + check on focus/visibility.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const iv = setInterval(maybeSyncIdentity, 15000);
    const onFocus = () => maybeSyncIdentity();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(iv);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist wishlist
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("wishlist", JSON.stringify(wishlist));
      syncPushSnapshot();
    }
  }, [wishlist]);

  // -------- CART LOGIC --------
  useEffect(() => watchTaps(), []);

  // `source` ("detail" = book page, "card" = a book card/grid outside it)
  // feeds the per-device add counts in the Timers tab.
  // GA add_to_cart for every add (book cards, book page, combos, search…).
  const gaAdd = (id, qty = 1) => {
    try {
      const book = books.find((b) => b.id === id);
      if (book) trackAddToCart({ book, qty });
    } catch (_) {}
  };

  // Live copy of the bag: several adds in one tap (shared bag, combos) must see
  // each other before React re-renders.
  const cartRef = useRef(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  // Returns false when the ₹1 rule stopped it (the shopper has been told why).
  const addToCart = (id, source) => {
    if (isRupeeBook(id)) {
      const held = cartRef.current.find((i) => isRupeeBook(i.id));
      if (held) {
        if (held.id !== id)
          showToast("Just one ₹1 book per order 😊 Remove the one in your bag to pick this instead.", "info");
        else if (source) showToast("Just one copy of a ₹1 book per order 😊", "info");
        return false;
      }
      cartRef.current = [...cartRef.current, { id, qty: 1 }];
    }
    if (source) trackAddSource(source);
    gaAdd(id, 1);
    // First copy only: the + button on a book already in the bag stays quiet.
    if (!cart.some((i) => i.id === id)) bagFx(books.find((b) => b.id === id));
    setCart((prev) => {
      const item = prev.find((i) => i.id === id);
      let newCart;
      if (item) {
        newCart = prev.map((i) => (i.id === id ? { ...i, qty: i.qty + 1 } : i));
      } else {
        newCart = [...prev, { id, qty: 1 }];
      }
      return newCart;
    });
    return true;
  };

  const decreaseQty = (id) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0),
    );
  };

  const removeFromCart = (id) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => {
    cartRef.current = [];
    setCart([]);
  };

  // ── Buy now ────────────────────────────────────────────────────────────────
  // "Buy now" on a book page checks out ONLY that book: the bag is swapped to
  // just { id, qty } and the shopper's real cart is stashed, then restored when
  // checkout ends — exactly as it was after an order, or with the book added
  // (like Add to bag) if they leave without ordering.
  const [buyNowActive, setBuyNowActive] = useState(false);
  const startBuyNow = (id, qty = 1) => {
    try {
      const prev = localStorage.getItem(BUYNOW_KEY)
        ? JSON.parse(localStorage.getItem(BUYNOW_KEY)).cart
        : cart;
      localStorage.setItem(BUYNOW_KEY, JSON.stringify({ cart: prev || [], item: { id, qty }, at: Date.now() }));
    } catch {}
    setBuyNowActive(true);
    gaAdd(id, Math.max(1, Number(qty) || 1));
    setCart(oneRupeeOnce([{ id, qty: Math.max(1, Number(qty) || 1) }]));
  };
  const endBuyNow = (ordered = false) => {
    let stash = null;
    try {
      stash = JSON.parse(localStorage.getItem(BUYNOW_KEY) || "null");
      localStorage.removeItem(BUYNOW_KEY);
    } catch {}
    setBuyNowActive(false);
    if (!stash) return false;
    let next = Array.isArray(stash.cart) ? stash.cart : [];
    const it = stash.item;
    if (!ordered && it?.id) {
      next = next.some((i) => i.id === it.id)
        ? next.map((i) => (i.id === it.id ? { ...i, qty: Math.max(i.qty || 1, it.qty || 1) } : i))
        : [...next, { id: it.id, qty: it.qty || 1 }];
    }
    setCart(oneRupeeOnce(next));
    return true;
  };
  // A Buy-now checkout left open when the tab closed / reloaded → put the
  // real cart back (with the book kept, as if added to the bag).
  useEffect(() => {
    try {
      if (localStorage.getItem(BUYNOW_KEY)) endBuyNow(false);
    } catch {}
  }, []);
  // Leaving the bag mid Buy-now checkout (any route change away from /bag)
  // → restore the real cart too.
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);
  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    if (prev === "/bag" && pathname !== "/bag") {
      try {
        if (localStorage.getItem(BUYNOW_KEY)) endBuyNow(false);
      } catch {}
    }
  }, [pathname]);

  // -------- WISHLIST --------

  const toggleWishlist = (id) => {
    setWishlist((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  // Force refresh unlock status
  const refreshUnlockStatus = () => {
    const offerData = getOneRupeeOfferData();
    setOneRupeeOffer(offerData);
    updateOneRupeeEnabledStatus(offerData, cartTotal);
  };

  // Check if ₹1 book can be added to cart
  const canAddOneRupeeBook = () => {
    return isOneRupeeEnabled;
  };

  // Get reason why ₹1 book cannot be added
  const getOneRupeeBlockReason = () => {
    if (!isOneRupeeEnabled) {
      const remaining = 299 - cartTotal;
      if (remaining > 0) {
        return `Add ₹${remaining} more worth of books to unlock ₹1 books`;
      }
      return "Add more than ₹299 worth of books to unlock ₹1 books";
    }
    return null;
  };

  const getCartTotal = () => cartTotal;
  const hasOneRupeeItem = cart.some((cartItem) => {
    const book = books.find((b) => b.id === cartItem.id);
    return book && book.discountedPrice === 1;
  });

  // Get minimum checkout amount based on ₹1 items
  const getMinCheckoutAmount = () => {
    return hasOneRupeeItem ? 199 : 99;
  };

  // Check if cart meets minimum checkout
  const canCheckout = () => {
    return cartTotal >= getMinCheckoutAmount();
  };

  return (
    <StoreContext.Provider
      value={{
        cart,
        wishlist,
        cartTotal,
        hasOneRupeeItem, // Add this
        appliedOfferValue,
        applyOffer,
        removeOffer,
        getMinCheckoutAmount, // Add this
        canCheckout, // Add this
        addToCart,
        decreaseQty,
        removeFromCart,
        clearCart,
        buyNowActive,
        startBuyNow,
        endBuyNow,
        toggleWishlist,
        oneRupeeOffer,
        isOneRupeeEnabled,
        refreshUnlockStatus,
        canAddOneRupeeBook,
        getOneRupeeBlockReason,
        getCartTotal,
        markCartConverted,
        // QuickReads cart
        qrCart,
        addQuickRead,
        removeQuickRead,
        isInQrCart,
        clearQrCart,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
};
