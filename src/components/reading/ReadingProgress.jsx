"use client";
// Today's pages against the daily goal, and the last 7 days as bars.
import "./ReadingProgress.styles.css";
import { useState } from "react";
import { Check } from "lucide-react";
import { lastWeek } from "@/lib/readingStats";

const GOALS = [10, 20, 30, 50];
const pagesText = (n) => `${n} ${n === 1 ? "page" : "pages"}`;

export default function ReadingProgress({ entries, goal, onGoal }) {
  const [day, setDay] = useState(6);
  const week = lastWeek(entries);
  const today = week[6].pages;
  const done = today >= goal;
  const top = Math.max(goal, ...week.map((d) => d.pages));
  const total = week.reduce((s, d) => s + d.pages, 0);
  const picked = week[day];

  return (
    <section className="rpg" aria-label="Your progress">
      <div className="rpg-day">
        <h2>Today</h2>
        <p className="rpg-now">
          <b>{today}</b> of {goal} pages
        </p>
        <span
          className="rpg-bar"
          role="progressbar"
          aria-label="Pages read today"
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-valuenow={Math.min(today, goal)}
        >
          <i style={{ transform: `scaleX(${Math.min(1, today / goal)})` }} />
        </span>
        <p className={`rpg-say${done ? " done" : ""}`}>
          {done && <Check size={18} aria-hidden="true" />}
          {done ? "Goal reached for today" : `${pagesText(goal - today)} to go`}
        </p>
        <div className="rpg-goal" role="group" aria-label="Daily goal in pages">
          <span>Daily goal</span>
          {GOALS.map((g) => (
            <button key={g} type="button" className={g === goal ? "on" : ""} aria-pressed={g === goal} onClick={() => onGoal(g)}>
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="rpg-week">
        <h2>Last 7 days</h2>
        <p className="rpg-pick" aria-live="polite">
          <b>{picked.name}</b> {pagesText(picked.pages)}
        </p>
        <div className="rpg-bars">
          <span className="rpg-line" style={{ bottom: `${(goal / top) * 100}%` }} aria-hidden="true" />
          {week.map((d, i) => (
            <button
              key={d.key}
              type="button"
              className={`${i === day ? "on" : ""}${d.pages >= goal ? " hit" : ""}`}
              aria-label={`${d.name}, ${pagesText(d.pages)}`}
              onClick={() => setDay(i)}
            >
              <i style={{ height: `${Math.max(d.pages ? 6 : 2, (d.pages / top) * 100)}%`, animationDelay: `${i * 45}ms` }} />
            </button>
          ))}
        </div>
        <div className="rpg-names" aria-hidden="true">
          {week.map((d, i) => (
            <span key={d.key} className={i === day ? "on" : ""}>{d.short}</span>
          ))}
        </div>
        <p className="rpg-sum">
          {pagesText(total)} this week, about {pagesText(Math.round(total / 7))} a day
        </p>
      </div>
    </section>
  );
}
