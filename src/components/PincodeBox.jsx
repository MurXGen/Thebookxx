"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { savePincode } from "@/components/DeliveryCheckBar";

// Pincode check on the page itself (book page). Shares the saved pincode with
// the navbar; the page around it shows the new delivery date.
export default function PincodeBox({ pin, city }) {
  const [draft, setDraft] = useState("");
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const problem = await savePincode(draft);
    setBusy(false);
    setErr(problem);
    if (!problem) setEdit(false);
  };

  if (pin && !edit) {
    return (
      <p className="pb-set">
        <MapPin size={19} aria-hidden="true" />
        <span>
          To <b>{city ? `${city}, ${pin}` : pin}</b>
        </span>
        <button
          type="button"
          onClick={() => {
            setDraft("");
            setErr("");
            setEdit(true);
          }}
          data-no-busy
        >
          Change
        </button>
      </p>
    );
  }

  return (
    <form className="pb" onSubmit={submit} noValidate>
      <div className={`pb-field${err ? " bad" : ""}`}>
        <MapPin size={20} aria-hidden="true" />
        <input
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Enter pincode"
          aria-label="Delivery pincode"
          aria-invalid={!!err}
          aria-describedby={err ? "pb-err" : undefined}
          autoFocus={edit}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value.replace(/\D/g, "").slice(0, 6));
            setErr("");
          }}
        />
        <button type="submit" disabled={busy} data-no-busy>
          {busy ? "Checking…" : "Check"}
        </button>
      </div>
      {err && (
        <p className="pb-err" id="pb-err" role="alert">
          {err}
        </p>
      )}
    </form>
  );
}
