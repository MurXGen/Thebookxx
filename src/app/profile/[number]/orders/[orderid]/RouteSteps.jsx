// Order progress: five steps on one line.
import "./RouteSteps.styles.css";
import { Check, X } from "lucide-react";

export default function RouteSteps({ steps, reached, cancelled }) {
  const end = steps.length - 1;
  const fill = cancelled ? 0 : (Math.max(0, reached) / end) * 100;
  return (
    <div className="rts">
      <span className="rts-track">
        <i style={{ width: `${fill}%` }} />
      </span>
      <ol aria-label="Order progress">
        {steps.map((label, k) => {
          const off = cancelled && k === end;
          const on = !off && k <= reached;
          return (
            <li key={label} className={`${on ? "on" : ""}${off ? " off" : ""}${k === reached ? " now" : ""}`} aria-current={k === reached ? "step" : undefined}>
              <span className="rts-dot">{off ? <X size={15} strokeWidth={3.5} /> : on ? <Check size={15} strokeWidth={3.5} /> : null}</span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
