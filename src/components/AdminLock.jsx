// components/AdminLock.jsx
"use client";
import "./AdminLock.styles.css";

import { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { AdminLogo } from "@/components/manage-orders/AdminFrame";
import { PageLoader } from "@/components/manage-orders/LineLoader";
import { adminSignIn, adminSignedIn, adminSignOut } from "@/lib/adminCode";

// The sign-in page. The code is checked on the server, which answers with a
// cookie; every admin route checks that cookie again, so getting past this
// screen in DevTools shows an empty console and can't change anything.

// Left on devices by the old browser-only lock.
const OLD_KEYS = ["admin_unlocked", "admin_remember", "admin_code"];

export default function AdminLock({ children, pageName = "Admin" }) {
  const [checking, setChecking] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  // Signed out while working (cookie ran out): the form covers the page, so
  // nothing half-typed underneath is lost.
  const [expired, setExpired] = useState(false);
  const [code, setCode] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [shake, setShake] = useState(0); // bumps on a wrong code to replay the shake
  // Same light / dark choice as the pages behind it (set there, kept on the device).
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let live = true;
    const isDark = () => {
      try {
        return localStorage.getItem("mo_dark") === "1";
      } catch {
        return false;
      }
    };
    OLD_KEYS.forEach((k) => {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {}
    });
    adminSignedIn()
      .then((ok) => live && setIsUnlocked(ok))
      .catch(() => live && setError("Couldn't reach the server. Reload the page"))
      .finally(() => {
        if (!live) return;
        setDark(isDark());
        setChecking(false);
      });

    // noindex belt-and-suspenders (primary noindex is the page metadata export)
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow, noarchive, nosnippet";
    document.head.appendChild(meta);
    return () => {
      live = false;
      meta.remove();
    };
  }, []);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (busy || !code) return;
    setBusy(true);
    const r = await adminSignIn(code, rememberMe);
    setBusy(false);
    setCode("");
    if (r.ok) {
      setIsUnlocked(true);
      setExpired(false);
      setError("");
      setAttempts(0);
      return;
    }
    setAttempts((a) => a + 1);
    setShake((n) => n + 1);
    setError(r.message);
  };

  // Logout helper for pages, and the "signed out" signal from any admin call
  // the server refused (sent by the site-wide fetch hook in ClickFeedback).
  useEffect(() => {
    if (!isUnlocked) return;
    const onOut = () => {
      try {
        setDark(localStorage.getItem("mo_dark") === "1");
      } catch {}
      setError("Your sign-in ran out. Enter the code to carry on");
      setExpired(true);
    };
    window.__adminLogout = async () => {
      await adminSignOut();
      setIsUnlocked(false);
      setExpired(false);
    };
    window.addEventListener("tbx:signed-out", onOut);
    return () => {
      delete window.__adminLogout;
      window.removeEventListener("tbx:signed-out", onOut);
    };
  }, [isUnlocked]);

  if (checking) return <PageLoader full label="Checking your sign-in" />;
  const lock = (
    <main className={`admin-lock-page${expired ? " over" : ""}${dark ? " dark" : ""}`}>
      <section className="admin-lock-main">
        <AdminLogo />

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

            <label className="admin-lock-remember">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Keep me signed in on this device
            </label>

            {error && (
              <span className="admin-lock-error" id="admin-lock-error" role="alert">
                {error}
                {attempts >= 3 && ". Check with the admin if you forgot it."}
              </span>
            )}

            <button type="submit" className="admin-lock-btn" disabled={!code || busy}>
              {busy ? "Checking…" : "Unlock"}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
  // Same tree shape in both states, so the page underneath keeps its state.
  return isUnlocked ? (
    <>
      {children}
      {expired && lock}
    </>
  ) : (
    lock
  );
}
