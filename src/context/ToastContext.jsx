// context/ToastContext.jsx
"use client";
import "./ToastContext.styles.css";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { bagFxLeft } from "@/lib/bagFx";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  ShoppingBag,
  Heart,
} from "lucide-react";

const ToastContext = createContext(null);

// Module-level showToast, set once the Provider mounts so it can be
// imported and called from anywhere (utils, async handlers, non-React code).
let _showToast = null;
let _updateToast = null;
let _dismissToast = null;

/**
 * Trigger a toast from anywhere in the app.
 *
 *   import { showToast } from "@/context/ToastContext";
 *   showToast("Saved successfully", "success");
 *
 *   // Or with an options object:
 *   showToast("Custom timing", "info", { duration: 6000 });
 *
 * Types: "success" | "error" | "warning" | "info" (defaults to "info")
 */
export function showToast(message, type = "info", options = {}) {
  if (_showToast) {
    return _showToast(message, type, options);
  }
  // If the provider isn't mounted yet, log so it's debuggable
  if (typeof window !== "undefined") {
    console.warn("showToast called before ToastProvider mounted:", message);
  }
}

/**
 * Update fields of an existing toast (e.g. a live countdown message).
 *   const id = showToast("…", "warning", { duration: 0 });
 *   updateToast(id, { message: "…" });
 */
export function updateToast(id, patch = {}) {
  if (_updateToast) return _updateToast(id, patch);
}

/** Dismiss a toast by id from anywhere. */
export function dismissToast(id) {
  if (_dismissToast) return _dismissToast(id);
}

const ICON_BY_TYPE = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};
// Named icon overrides (pass via options.icon), e.g. for cart / wishlist toasts.
const ICON_BY_NAME = {
  cart: ShoppingBag,
  bag: ShoppingBag,
  wishlist: Heart,
  heart: Heart,
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

// Manage Orders keeps its own dark messages; the store uses the Marker theme.
const onStore = () => typeof document !== "undefined" && !document.querySelector(".mo-glass");

// A short buzz as the message lands (Android; iPhone browsers have no vibration).
// Sent a moment later: the tap that caused it buzzes too, and would cut this one off.
const BUZZ = { error: [45, 40, 45], warning: [30, 35, 30], success: [25, 30, 25], info: [28] };
const buzz = (type) =>
  setTimeout(() => {
    try {
      navigator.vibrate?.(BUZZ[type] || BUZZ.info);
    } catch {}
  }, 70);

// Slides down from the top edge and back up again.
const IN = { duration: 0.46, ease: [0.22, 1, 0.36, 1] };
const OUT = { duration: 0.32, ease: [0.64, 0, 0.78, 0] };

function Toast({ toast, onDismiss }) {
  const still = useReducedMotion();
  const Icon =
    (toast.icon && ICON_BY_NAME[toast.icon]) ||
    ICON_BY_TYPE[toast.type] ||
    Info;
  return (
    <motion.div
      layout={!still}
      initial={{ opacity: still ? 0 : 1, y: still ? 0 : "-140%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: still ? 0 : 1, y: still ? 0 : "-140%", transition: OUT }}
      transition={IN}
      className={`toast toast-${toast.type}`}
      role={toast.type === "error" ? "alert" : "status"}
      aria-live={toast.type === "error" ? "assertive" : "polite"}
    >
      <span className="toast-badge">
        <Icon size={onStore() ? 20 : 16} />
      </span>
      <div className="toast-text">
        {toast.title && <span className="toast-title">{toast.title}</span>}
        <span className={`toast-sub${toast.title ? "" : " solo"}`}>
          {toast.message}
        </span>
      </div>
      {toast.added && window.location.pathname !== "/bag" ? (
        <Link href="/bag" className="toast-go" onClick={() => onDismiss(toast.id)}>
          View bag
        </Link>
      ) : (
        <button
          type="button"
          aria-label="Dismiss"
          className="toast-close"
          onClick={() => onDismiss(toast.id)}
        >
          <X size={onStore() ? 18 : 15} />
        </button>
      )}
    </motion.div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const limitAtRef = useRef(0); // when the "too many tries" message last came

  const dismissToast = useCallback((id) => {
    setToasts((curr) => curr.filter((t) => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const addToast = useCallback(
    (message, type = "info", options = {}) => {
      // A click limit was just hit: the button's own "couldn't save" adds nothing.
      if (options.id === "limit") limitAtRef.current = Date.now();
      else if (type === "error" && Date.now() - limitAtRef.current < 1200) return "";

      // options.id: a message with the same id is updated in place, not stacked.
      const id = options.id ||
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `t_${Date.now()}_${Math.random()}`);

      // Long messages stay long enough to be read.
      const chars = `${options.title || ""}${message}`.length;
      const duration =
        typeof options.duration === "number" ? options.duration : Math.min(7000, Math.max(3000, chars * 65));

      // Also adds that send a plain message (combos): the bag is playing then.
      const added =
        type === "success" &&
        onStore() &&
        ((options.icon === "cart" && !!options.title) || bagFxLeft() > 0);
      const show = () => {
        if (options.haptic !== false) buzz(type);
        setToasts((curr) => [
          // A new "added" message takes the place of the last one.
          ...(added ? curr.filter((t) => !t.added) : curr.filter((t) => t.id !== id)),
          {
            id,
            message,
            type,
            duration,
            title: options.title || (added ? "Added to your bag" : ""),
            icon: options.icon || (added ? "cart" : ""),
            added,
          },
        ]);

        if (duration > 0) {
          const timer = setTimeout(() => dismissToast(id), duration);
          timersRef.current.set(id, timer);
        }
      };

      show();

      return id;
    },
    [dismissToast],
  );

  const updateToastById = useCallback((id, patch = {}) => {
    setToasts((curr) =>
      curr.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    );
  }, []);

  // Expose the function-call API at module level once mounted
  useEffect(() => {
    _showToast = addToast;
    _updateToast = updateToastById;
    _dismissToast = dismissToast;
    return () => {
      if (_showToast === addToast) _showToast = null;
      if (_updateToast === updateToastById) _updateToast = null;
      if (_dismissToast === dismissToast) _dismissToast = null;
    };
  }, [addToast, updateToastById, dismissToast]);

  // Clean up any pending timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, []);

  const contextValue = {
    toast: {
      success: (msg, opts) => addToast(msg, "success", opts),
      error: (msg, opts) => addToast(msg, "error", opts),
      warning: (msg, opts) => addToast(msg, "warning", opts),
      info: (msg, opts) => addToast(msg, "info", opts),
      dismiss: dismissToast,
    },
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="toast-container" aria-live="polite">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            // One place for "added" messages: a new one changes the words, it doesn't slide in again
            <Toast key={toast.added ? "added" : toast.id} toast={toast} onDismiss={dismissToast} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

// Optional hook if you ever want it from inside a component
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx.toast;
}
