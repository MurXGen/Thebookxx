"use client";
import "./PageSkeleton.styles.css";
import { ArrowLeft } from "lucide-react";

// Calm full-page loading skeleton (profile, order details): back arrow, a wide
// pill, then grouped white cards of grey bars, and a bottom bar. One shimmer
// sweeps across every bar together.
const Bar = ({ w, h = 14, r = 4, style }) => (
  <span className="psk-bar" style={{ width: w, height: h, borderRadius: r, ...style }} />
);

export default function PageSkeleton({ label = "Loading", bottomBar = true, onBack }) {
  return (
    <div className="psk" role="status" aria-busy="true" aria-label={label}>
      <div className="psk-top">
        {onBack ? (
          <button type="button" className="psk-back" onClick={onBack} aria-label="Back">
            <ArrowLeft size={22} />
          </button>
        ) : (
          <span className="psk-back" aria-hidden="true">
            <ArrowLeft size={22} />
          </span>
        )}
      </div>
      <Bar w="100%" h={42} r={21} />

      <Bar w="30%" style={{ marginTop: 34 }} />
      <div className="psk-card">
        <div className="psk-row">
          <Bar w="56%" />
          <Bar w="19%" />
        </div>
        <div className="psk-row">
          <Bar w="37%" />
          <Bar w="19%" />
        </div>
        <div className="psk-div" />
        <div className="psk-row">
          <Bar w="74%" />
          <span className="psk-bar psk-dot" />
        </div>
      </div>

      <Bar w="45%" style={{ marginTop: 34 }} />
      <div className="psk-card">
        <Bar w="37%" />
        <Bar w="56%" h={11} />
      </div>
      <div className="psk-card">
        <Bar w="37%" />
        <Bar w="70%" h={11} />
        <Bar w="70%" h={11} />
      </div>

      <Bar w="55%" style={{ marginTop: 34 }} />
      <div className="psk-card">
        <Bar w="37%" />
        <Bar w="70%" h={11} />
        <Bar w="70%" h={11} />
      </div>

      {bottomBar && (
        <div className="psk-foot" aria-hidden="true">
          <span className="psk-foot-tx">
            <Bar w="55%" />
            <Bar w="85%" h={11} />
          </span>
          <Bar w="50%" h={42} r={6} />
        </div>
      )}
    </div>
  );
}
