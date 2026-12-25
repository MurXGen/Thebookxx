"use client";
// "Remind me every day": the browser asks for permission first, then the reader
// picks a time. The time is saved with the device's push row, and
// netlify/functions/push-reading.mjs sends it (every half hour, India time).
import "./ReadingReminder.styles.css";
import { useState, useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import LoadingButton from "@/components/UI/LoadingButton";
import { showToast } from "@/context/ToastContext";
import { askPushPermission, enablePush, getPushPrefs, isIosBrowser, isPushOn, readingReminderTime, saveReadingReminder } from "@/utils/webPush";

const QUICK = ["07:00", "13:00", "18:00", "21:00", "22:30"];
const ALL = Array.from({ length: 38 }, (_, i) => `${String(5 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export const clock = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const listen = (cb) => {
  window.addEventListener("tbx:push-changed", cb);
  window.addEventListener("focus", cb);
  return () => {
    window.removeEventListener("tbx:push-changed", cb);
    window.removeEventListener("focus", cb);
  };
};
export const useReminderTime = () => useSyncExternalStore(listen, readingReminderTime, () => "");

export function useReadingReminder() {
  const [step, setStep] = useState(""); // "" | ask | time | blocked | ios | none
  // Straight from the tap: browsers only show their question then
  const start = async () => {
    setStep("ask");
    const r = await askPushPermission();
    const to = { granted: "time", denied: "blocked", "ios-install": "ios", unsupported: "none" }[r] || "";
    setStep((now) => (now ? to : now));
  };
  return { step, start, close: () => setStep("") };
}

const HELP = {
  blocked: {
    say: "Your browser is blocking messages from TheBookX. To allow them:",
    steps: ["Tap the icon at the left of the web address.", "Open Permissions or Site settings, then Notifications.", "Choose Allow and come back here."],
  },
  ios: {
    say: "iPhone sends reminders only from sites on your Home Screen:",
    steps: ["Tap Share in Safari.", "Choose Add to Home Screen, then Add.", "Open TheBookX from there and tap Remind me again."],
  },
};

export default function ReadingReminder({ step, book, onRetry, onClose }) {
  const saved = useReminderTime();
  const [time, setTime] = useState(saved || "21:00");
  const [busy, setBusy] = useState("");
  const [bad, setBad] = useState(false);
  const [wasOn] = useState(isPushOn);
  const help = HELP[step];

  const save = async () => {
    setBusy("save");
    setBad(false);
    // Someone new asked for this reminder only: no offers or bag messages
    const prefs = wasOn ? getPushPrefs() : { orders: true, arrivals: false, offers: false, cart: false, wishlist: false };
    const ok = (await enablePush(prefs, { reading: { time, book } })) === "granted";
    setBusy("");
    if (!ok) return setBad(true);
    showToast(`Every day at ${clock(time)}.`, "success", { title: "Reminder set" });
    onClose();
  };
  const stop = async () => {
    setBusy("stop");
    setBad(false);
    const ok = await saveReadingReminder("");
    setBusy("");
    if (!ok) return setBad(true);
    showToast("Daily reminder turned off.", "info");
    onClose();
  };

  return (
    <Sheet
      onClose={() => !busy && onClose()}
      title={step === "ios" ? "One step on iPhone" : step === "blocked" ? "Allow reminders" : "Daily reminder"}
      sub={step === "time" ? "When should we remind you to read?" : undefined}
      className="rtk-sheet"
    >
      {step === "ask" && (
        <div className="rrm-ask" role="status">
          <BellRing size={38} strokeWidth={1.7} aria-hidden="true" />
          <p>
            Tap <b>Allow</b> in the message from your browser. Then pick a time.
          </p>
        </div>
      )}

      {step === "time" && (
        <>
          <div className="rtk-chips rrm-times" role="group" aria-label="Reminder time">
            {QUICK.map((t) => (
              <button key={t} type="button" className={t === time ? "on" : ""} aria-pressed={t === time} onClick={() => setTime(t)}>
                {clock(t)}
              </button>
            ))}
          </div>
          <label className="rtk-field rrm-other">
            Another time
            <select value={time} onChange={(e) => setTime(e.target.value)}>
              {ALL.map((t) => (
                <option key={t} value={t}>{clock(t)}</option>
              ))}
            </select>
          </label>
          <p className="rrm-fine">
            We skip the days you have already logged pages.
            {!wasOn && " Updates about your orders will come here too."}
          </p>
          {bad && <p className="rrm-bad" role="alert">That did not save. Please try again in a moment.</p>}
          <div className="rtk-foot">
            <LoadingButton className="pri-big-btn width100" onClick={save} disabled={!!busy}>
              Remind me at {clock(time)}
            </LoadingButton>
            {saved && (
              <button type="button" className="rtk-text" onClick={stop} disabled={!!busy}>
                {busy === "stop" ? "Turning off…" : "Turn off the reminder"}
              </button>
            )}
          </div>
        </>
      )}

      {help && (
        <>
          <p className="rtk-say">{help.say}</p>
          <ol className="rrm-steps">
            {help.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <div className="rtk-foot">
            <button type="button" className="pri-big-btn width100" onClick={step === "ios" ? onClose : onRetry}>
              {step === "ios" ? "Got it" : "I have allowed it"}
            </button>
          </div>
        </>
      )}

      {step === "none" && (
        <>
          <p className="rtk-say">This browser cannot show reminders. Open TheBookX in Chrome{isIosBrowser() ? " or Safari" : ""} and try again.</p>
          <div className="rtk-foot">
            <button type="button" className="pri-big-btn width100" onClick={onClose}>Got it</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
