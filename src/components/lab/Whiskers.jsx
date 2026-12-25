import "./Whiskers.styles.css";

// Hand-drawn lines above a button that twitch like a mouse's whiskers, three on
// each side. Goes inside a positioned element; decoration only.
const Side = ({ className }) => (
  <svg className={className} viewBox="0 0 46 34" width="46" height="34" fill="none" aria-hidden="true">
    <path d="M7 25C5.5 20 4.5 14 5 6" />
    <path d="M15 24C16.5 18 19.5 11.5 25 5" />
    <path d="M22 29C27 24 33 20.5 41 19" />
  </svg>
);

export default function Whiskers() {
  return (
    <span className="wsk" aria-hidden="true">
      <Side className="wsk-l" />
      <Side className="wsk-r" />
    </span>
  );
}
