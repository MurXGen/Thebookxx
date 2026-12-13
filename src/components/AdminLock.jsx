// components/AdminLock.jsx
"use client";
import "./AdminLock.styles.css";

import { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { isValidAdminCode, ADMIN_CODE_KEY } from "@/lib/adminCode";

// Client-side gate only. Anyone with DevTools can bypass it.
// For real protection use server-side auth.
//
// The code is checked by lib/adminCode (shared with the server routes).
// "Remember me" keeps this device unlocked across visits.

const SESSION_KEY = "admin_unlocked"; // sessionStorage — clears on tab close
const PERSIST_KEY = "admin_remember"; // localStorage — persists across visits

// A code is valid when it is a long-enough substring of the secret string.
// The secret + check live in lib/adminCode so server routes can verify the
// same code (sent as "x-admin-code") for admin-only actions.
const isValidCode = isValidAdminCode;

export default function AdminLock({ children, pageName = "Admin" }) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [code, setCode] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [rememberCode, setRememberCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [shake, setShake] = useState(0); // bumps on a wrong code to replay the shake

  // On mount: persistent unlock (localStorage) OR this-session unlock.
  useEffect(() => {
    try {
      if (
        localStorage.getItem(PERSIST_KEY) === "true" ||
        sessionStorage.getItem(SESSION_KEY) === "true"
      ) {
        setIsUnlocked(true);
      }
    } catch (e) {
      // storage may be unavailable (SSR, private mode, etc.)
    }
    setChecking(false);

    // noindex belt-and-suspenders (primary noindex is the page metadata export)
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow, noarchive, nosnippet";
    document.head.appendChild(meta);
    return () => {
      try {
        document.head.removeChild(meta);
      } catch {}
    };
  }, []);

  const handleSubmit = (e) => {
    e?.preventDefault();

    // "Remember me" path: validate the remember code and persist the unlock.
    if (rememberMe) {
      if (isValidCode(rememberCode)) {
        try {
          localStorage.setItem(PERSIST_KEY, "true");
          sessionStorage.setItem(SESSION_KEY, "true");
          localStorage.setItem(ADMIN_CODE_KEY, rememberCode.trim());
        } catch {}
        setIsUnlocked(true);
        setError("");
        setCode("");
        setRememberCode("");
        return;
      }
      setAttempts((a) => a + 1);
      setShake((n) => n + 1);
      setError("Incorrect code");
      setRememberCode("");
      return;
    }

    // Normal path: validate the session code.
    if (isValidCode(code)) {
      try {
        sessionStorage.setItem(SESSION_KEY, "true");
        sessionStorage.setItem(ADMIN_CODE_KEY, code.trim());
      } catch {}
      setIsUnlocked(true);
      setError("");
      setCode("");
      return;
    }
    setAttempts((a) => a + 1);
    setShake((n) => n + 1);
    setError("Incorrect code");
    setCode("");
  };

  // Expose a logout helper on window so pages can call it from their UI.
  useEffect(() => {
    if (isUnlocked) {
      window.__adminLogout = () => {
        try {
          sessionStorage.removeItem(SESSION_KEY);
          localStorage.removeItem(PERSIST_KEY);
          sessionStorage.removeItem(ADMIN_CODE_KEY);
          localStorage.removeItem(ADMIN_CODE_KEY);
        } catch {}
        setIsUnlocked(false);
      };
    }
    return () => {
      delete window.__adminLogout;
    };
  }, [isUnlocked]);

  if (checking) return null;
  if (isUnlocked) return <>{children}</>;

  const canSubmit = rememberMe ? !!rememberCode : !!code;

  return (
    <main className="admin-lock-page">
      <aside className="admin-lock-side" aria-hidden="true">
        <div className="admin-lock-brand">
          <img src="/icon-192.png" alt="" width={28} height={28} />
          <span>TheBookX</span>
        </div>
        <p className="admin-lock-side-name">{pageName}</p>
      </aside>

      <section className="admin-lock-main">
        <div className="admin-lock-brand admin-lock-brand--top">
          <img src="/icon-192.png" alt="" width={28} height={28} />
          <span>TheBookX</span>
        </div>

        <div key={shake} className={`admin-lock-form-wrap${shake ? " shake" : ""}`}>
          <h1 className="admin-lock-title">Sign in</h1>
          <p className="admin-lock-subtitle">Enter your access code to open {pageName}.</p>

          <form onSubmit={handleSubmit} className="admin-lock-form">
            <div className={`admin-lock-field${error ? " err" : ""}`}>
              <input
                type={showCode ? "text" : "password"}
                placeholder="Access code"
                aria-label="Access code"
                aria-invalid={!!error}
                aria-describedby={error ? "admin-lock-error" : undefined}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError("");
                }}
                autoFocus
                autoComplete="current-password"
                inputMode="numeric"
                spellCheck={false}
              />
              <button
                type="button"
                className="admin-lock-eye"
                onClick={() => setShowCode((s) => !s)}
                aria-label={showCode ? "Hide code" : "Show code"}
                aria-pressed={showCode}
              >
                {showCode ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>

            {rememberMe && (
              <div className={`admin-lock-field${error ? " err" : ""}`}>
                <input
                  type={showCode ? "text" : "password"}
                  placeholder="Device code"
                  aria-label="Device code"
                  value={rememberCode}
                  onChange={(e) => {
                    setRememberCode(e.target.value);
                    if (error) setError("");
                  }}
                  autoFocus
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  spellCheck={false}
                />
              </div>
            )}

            <label className="admin-lock-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => {
                  setRememberMe(e.target.checked);
                  setError("");
                  if (!e.target.checked) setRememberCode("");
                }}
              />
              Keep me signed in on this device
            </label>

            {error && (
              <span className="admin-lock-error" id="admin-lock-error" role="alert">
                {error}
                {attempts >= 3 && ". Check with the admin if you forgot it."}
              </span>
            )}

            <button type="submit" className="admin-lock-btn" disabled={!canSubmit}>
              Unlock
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}

// Convenience hook for pages that want to gate their own API calls
// even after unlock (e.g. before firing fetchOrders).
export function useAdminUnlocked() {
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    const read = () => {
      try {
        setUnlocked(
          localStorage.getItem(PERSIST_KEY) === "true" ||
            sessionStorage.getItem(SESSION_KEY) === "true",
        );
      } catch {}
    };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);
  return unlocked;
}
