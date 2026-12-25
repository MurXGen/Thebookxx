"use client";
import "./BlogSubscribe.styles.css";

import { useState, useEffect } from "react";
import {
  submitSubscription,
  isValidEmail,
  markSubscribed,
  hasSubscribed,
} from "@/utils/subscribeForm";

// Email capture box for the blog (listing + posts). Submits to a Google Sheet.
export default function BlogSubscribe({ source = "blog" }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle"); // idle | sending | done | error
  const [already, setAlready] = useState(false);

  useEffect(() => {
    setAlready(hasSubscribed());
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setStatus("error");
      return;
    }
    setStatus("sending");
    const res = await submitSubscription({ email, source });
    // Treat unconfigured as success for the visitor (owner sees the console note).
    if (res.ok || res.unconfigured) {
      markSubscribed(email);
      setStatus("done");
      setAlready(true);
    } else {
      setStatus("error");
    }
  };

  const joined = already || status === "done";

  return (
    <section className="bj-sub" aria-labelledby="bj-sub-h">
      <div>
        <h2 id="bj-sub-h">{joined ? "You're on the list" : "Get the best reads in your inbox"}</h2>
        <p>
          {joined
            ? "New book lists and reading guides are on the way."
            : "New book lists, trending picks & QuickReads. No spam, unsubscribe anytime."}
        </p>
      </div>
      {!joined && (
        <form onSubmit={onSubmit} noValidate>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@email.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === "error") setStatus("idle");
            }}
            aria-label="Email address"
            aria-invalid={status === "error"}
            aria-describedby="bj-sub-err"
          />
          <button type="submit" className="lab-btn lab-btn-main" disabled={status === "sending"}>
            {status === "sending" ? "Joining…" : "Subscribe"}
          </button>
          <p id="bj-sub-err" role="alert">
            {status === "error" && (isValidEmail(email) ? "That didn't go through. Please try again." : "Please enter a valid email address.")}
          </p>
        </form>
      )}
    </section>
  );
}
