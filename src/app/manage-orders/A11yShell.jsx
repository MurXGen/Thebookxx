"use client";
// WCAG 2.2 AA shell for the admin: a main landmark (display: contents, so
// layout is untouched) and framer-motion honouring "Reduce motion" (2.3.3).
import { MotionConfig } from "framer-motion";

export default function A11yShell({ children }) {
  return (
    <MotionConfig reducedMotion="user">
      <main id="main-content" className="mo-a11y-main">
        {children}
      </main>
    </MotionConfig>
  );
}
