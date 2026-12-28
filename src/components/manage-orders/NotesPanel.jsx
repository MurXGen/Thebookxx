"use client";

// Orders → Notes: a notepad for the admin, kept on this device only.
// Note text lives in localStorage; photos and files live in IndexedDB
// (they would fill localStorage's ~5 MB within a few pictures).
// Each note can carry order numbers and a date/time reminder.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Camera,
  Check,
  FileText,
  Hash,
  Image as ImageIcon,
  Paperclip,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { ask } from "./AdminSheet";
import "./NotesPanel.css";

const LS_KEY = "mo_notes_v1";
const FILE_DB = "tbx-admin-notes";
const FILE_STORE = "files";
const MAX_FILE = 15 * 1024 * 1024; // per attachment
const IMG_MAX_SIDE = 1600;

// ---------- storage ----------
const readNotes = () => {
  try {
    const l = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};
const writeNotes = (list) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};

let fileDbP = null;
const fileDb = () => {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (!fileDbP) {
    fileDbP = new Promise((resolve) => {
      try {
        const req = indexedDB.open(FILE_DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(FILE_STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return fileDbP;
};
const fileOp = async (mode, fn) => {
  const db = await fileDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FILE_STORE, mode);
      const r = fn(tx.objectStore(FILE_STORE));
      tx.oncomplete = () => resolve(r?.result ?? true);
      tx.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};
const putFile = (id, blob) => fileOp("readwrite", (s) => s.put(blob, id));
const getFile = (id) => fileOp("readonly", (s) => s.get(id));
const delFile = (id) => fileOp("readwrite", (s) => s.delete(id));

// ---------- helpers ----------
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const pad = (n) => String(n).padStart(2, "0");
// Date → value for <input type="datetime-local"> (local time).
const toLocalInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmtWhen = (ts) => {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day - today) / 86400000);
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  if (diff === 0) return `Today ${time}`;
  if (diff === 1) return `Tomorrow ${time}`;
  if (diff === -1) return `Yesterday ${time}`;
  return `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} ${time}`;
};
const fmtSize = (b) =>
  b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

// Big photos are shrunk to 1600 px JPEG so storage lasts.
const shrinkImage = (file) =>
  new Promise((resolve) => {
    if (!/^image\/(jpe?g|png|webp|heic|heif)$/i.test(file.type)) return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, IMG_MAX_SIDE / Math.max(img.width, img.height));
      if (k === 1 && file.size < 600 * 1024) return resolve(file);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => resolve(b && b.size < file.size ? b : file), "image/jpeg", 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });

// ---------- notes hook (used by the page for the tab badge + reminders) ----------
export function useAdminNotes({ showToast } = {}) {
  const [notes, setNotes] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let list = readNotes();
    // One-time copy of the older chat-style quick notes ("mo_notes").
    try {
      if (!localStorage.getItem(`${LS_KEY}_imported`)) {
        const old = JSON.parse(localStorage.getItem("mo_notes") || "[]");
        if (Array.isArray(old) && old.length) {
          const have = new Set(list.map((n) => n.id));
          const moved = old
            .filter((o) => o && String(o.text || "").trim() && !have.has(`q_${o.id}`))
            .map((o) => ({
              id: `q_${o.id}`,
              text: String(o.text),
              files: [],
              orders: [],
              remindAt: null,
              createdAt: o.ts || Date.now(),
              updatedAt: o.ts || Date.now(),
            }));
          if (moved.length) {
            list = [...list, ...moved];
            writeNotes(list);
          }
        }
        localStorage.setItem(`${LS_KEY}_imported`, "1");
      }
    } catch {}
    // Read after mount so the server render and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotes(list);
    setReady(true);
    // Another tab of the admin changed the notes.
    const onStorage = (e) => {
      if (e.key === LS_KEY) setNotes(readNotes());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback(
    (updater) => {
      setNotes((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (!writeNotes(next)) showToast?.("Couldn't save the note — storage is full", "error");
        return next;
      });
    },
    [showToast],
  );

  // Reminders: checked every 20 s while the admin is open. A due note shows a
  // toast (and a system notification when allowed), once.
  const [now, setNow] = useState(() => Date.now());
  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);
  const checkDue = useCallback(() => {
    const t = Date.now();
    setNow(t);
    const due = notesRef.current.filter((n) => n.remindAt && !n.done && !n.reminded && n.remindAt <= t);
    if (!due.length) return;
    due.forEach((n) => {
      const line = String(n.text || "").trim().split("\n")[0].slice(0, 80) || "Note reminder";
      showToast?.(`⏰ Reminder: ${line}`, "info");
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("TheBookX reminder", { body: line, tag: `note-${n.id}` });
        }
      } catch {}
      try {
        navigator.vibrate?.([120, 60, 120]);
      } catch {}
    });
    const ids = new Set(due.map((n) => n.id));
    save((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, reminded: true } : n)));
  }, [save, showToast]);
  useEffect(() => {
    if (!ready) return undefined;
    const first = setTimeout(checkDue, 1500);
    const t = setInterval(checkDue, 20000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [ready, checkDue]);

  const dueCount = notes.filter((n) => n.remindAt && !n.done && n.remindAt <= now).length;
  return { notes, save, now, dueCount, ready };
}

// ---------- attachment views ----------
function useFileUrl(id) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let u = "";
    let live = true;
    getFile(id).then((b) => {
      if (!live || !(b instanceof Blob)) return;
      u = URL.createObjectURL(b);
      setUrl(u);
    });
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return url;
}

function Thumb({ file, onRemove, onOpen }) {
  const url = useFileUrl(file.id);
  return (
    <div className="nt-thumb">
      <button type="button" className="nt-thumb-img" onClick={() => url && onOpen?.(url, file)} aria-label={`Open ${file.name}`}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={file.name} />
        ) : (
          <span className="nt-skel" />
        )}
      </button>
      {onRemove && (
        <button type="button" className="nt-x" onClick={onRemove} aria-label={`Remove ${file.name}`}>
          <X size={12} />
        </button>
      )}
    </div>
  );
}

function FileChip({ file, onRemove }) {
  const url = useFileUrl(file.id);
  return (
    <div className="nt-file">
      <FileText size={16} aria-hidden="true" />
      <a href={url || undefined} download={file.name} className="nt-file-name" onClick={(e) => e.stopPropagation()}>
        {file.name}
      </a>
      <small>{fmtSize(file.size)}</small>
      {onRemove && (
        <button type="button" className="nt-x inline" onClick={onRemove} aria-label={`Remove ${file.name}`}>
          <X size={12} />
        </button>
      )}
    </div>
  );
}

// ---------- editor ----------
function NoteEditor({ note, orders, now, onSave, onDelete, onClose, showToast }) {
  const [text, setText] = useState(note?.text || "");
  const [files, setFiles] = useState(note?.files || []);
  const [orderIds, setOrderIds] = useState(note?.orders || []);
  const [remindAt, setRemindAt] = useState(note?.remindAt || null);
  const [pinned, setPinned] = useState(!!note?.pinned);
  const [showOrder, setShowOrder] = useState(false);
  const [showRemind, setShowRemind] = useState(!!note?.remindAt);
  const [orderQ, setOrderQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState(null);
  const added = useRef([]); // files stored during this edit (cleanup on discard)
  const taRef = useRef(null);
  const imgIn = useRef(null);
  const camIn = useRef(null);
  const fileIn = useRef(null);
  const isNew = !note;

  useEffect(() => {
    if (isNew) setTimeout(() => taRef.current?.focus(), 60);
  }, [isNew]);
  // Grow the writing area with its text.
  useEffect(() => {
    const t = taRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${Math.max(160, t.scrollHeight)}px`;
  }, [text]);

  const addFiles = async (list, kind) => {
    const arr = [...(list || [])];
    if (!arr.length) return;
    setBusy(true);
    const out = [];
    for (const f of arr) {
      // eslint-disable-next-line no-await-in-loop
      const blob = kind === "image" ? await shrinkImage(f) : f;
      if (blob.size > MAX_FILE) {
        showToast?.(`${f.name} is over 15 MB — skipped`, "error");
        continue;
      }
      const id = `nf_${uid()}`;
      // eslint-disable-next-line no-await-in-loop
      const ok = await putFile(id, blob);
      if (!ok) {
        showToast?.(`Couldn't store ${f.name} on this device`, "error");
        continue;
      }
      added.current.push(id);
      out.push({
        id,
        name: f.name || (kind === "image" ? "photo.jpg" : "file"),
        type: blob.type || f.type || "",
        size: blob.size,
        kind: kind === "image" || /^image\//.test(f.type) ? "image" : "file",
      });
    }
    setFiles((p) => [...p, ...out]);
    setBusy(false);
  };
  const removeFile = (id) => setFiles((p) => p.filter((f) => f.id !== id));

  const matches = useMemo(() => {
    const q = orderQ.trim().toLowerCase();
    if (!q) return [];
    const digits = q.replace(/\D/g, "");
    return orders
      .filter((o) => {
        const id = String(o["Order ID"] || "").toLowerCase();
        if (!id || orderIds.includes(String(o["Order ID"]))) return false;
        const name = String(o["Customer Name"] || "").toLowerCase();
        const phone = String(o["Phone Number"] || "").replace(/\D/g, "");
        return id.includes(q) || name.includes(q) || (digits.length >= 4 && phone.includes(digits));
      })
      .slice(0, 6);
  }, [orderQ, orders, orderIds]);
  const orderById = useMemo(() => {
    const m = new Map();
    orders.forEach((o) => m.set(String(o["Order ID"]), o));
    return m;
  }, [orders]);
  const addOrder = (id) => {
    const v = String(id || "").trim();
    if (!v || orderIds.includes(v)) return;
    setOrderIds((p) => [...p, v]);
    setOrderQ("");
  };

  const quick = [
    { label: "In 1 hour", at: () => Date.now() + 3600000 },
    {
      label: "Tonight 8 PM",
      at: () => {
        const d = new Date();
        d.setHours(20, 0, 0, 0);
        if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
        return d.getTime();
      },
    },
    {
      label: "Tomorrow 10 AM",
      at: () => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(10, 0, 0, 0);
        return d.getTime();
      },
    },
  ];
  const setReminder = (ts) => {
    setRemindAt(ts);
    try {
      if (ts && typeof Notification !== "undefined" && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    } catch {}
  };

  const empty = !text.trim() && !files.length && !orderIds.length;
  const save = () => {
    if (empty) {
      discard();
      return;
    }
    const kept = new Set(files.map((f) => f.id));
    // eslint-disable-next-line react-hooks/purity -- runs on tap, not render
    const ts = Date.now();
    // Files removed during this edit are deleted from storage.
    (note?.files || []).forEach((f) => !kept.has(f.id) && delFile(f.id));
    added.current.filter((id) => !kept.has(id)).forEach((id) => delFile(id));
    const remindChanged = (note?.remindAt || null) !== (remindAt || null);
    onSave({
      ...(note || { id: `n_${uid()}`, createdAt: ts }),
      text,
      files,
      orders: orderIds,
      remindAt: remindAt || null,
      reminded: remindChanged ? false : !!note?.reminded,
      pinned,
      updatedAt: ts,
    });
  };
  // Close without saving: drop the files added in this edit.
  const discard = () => {
    added.current.forEach((id) => delFile(id));
    onClose();
  };

  const images = files.filter((f) => f.kind === "image");
  const docs = files.filter((f) => f.kind !== "image");
  const overdue = remindAt && remindAt <= now;

  return (
    <div className="nt-editor" role="dialog" aria-modal="true" aria-label={isNew ? "New note" : "Edit note"}>
      <div className="nt-ed-head">
        <button type="button" className="nt-icon-btn" onClick={save} aria-label="Save and close">
          <ArrowLeft size={20} />
        </button>
        <span className="nt-ed-title">{isNew ? "New note" : "Edit note"}</span>
        <button
          type="button"
          className={`nt-icon-btn nt-pin${pinned ? " on" : ""}`}
          onClick={() => setPinned((v) => !v)}
          aria-pressed={pinned}
          aria-label={pinned ? "Unpin note" : "Pin note"}
        >
          <Pin size={18} />
        </button>
        {!isNew && (
          <button
            type="button"
            className="nt-icon-btn"
            onClick={async () => {
              if (await ask({ title: "Delete this note?", body: "Its photos and files go with it. This can't be undone.", yes: "Delete note", danger: true })) onDelete(note);
            }}
            aria-label="Delete note"
          >
            <Trash2 size={18} />
          </button>
        )}
        <button type="button" className="nt-save" onClick={save} disabled={busy}>
          <Check size={16} /> Save
        </button>
      </div>

      <div className="nt-ed-body">
        <textarea
          ref={taRef}
          className="nt-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Write a note…\nThe first line shows as the title."}
          aria-label="Note text"
        />

        {images.length > 0 && (
          <div className="nt-thumbs">
            {images.map((f) => (
              <Thumb key={f.id} file={f} onRemove={() => removeFile(f.id)} onOpen={(url) => setViewer(url)} />
            ))}
          </div>
        )}
        {docs.length > 0 && (
          <div className="nt-files">
            {docs.map((f) => (
              <FileChip key={f.id} file={f} onRemove={() => removeFile(f.id)} />
            ))}
          </div>
        )}
        {busy && <div className="nt-busy">Saving attachment…</div>}

        {(orderIds.length > 0 || showOrder) && (
          <div className="nt-sec">
            <div className="nt-sec-h">
              <Hash size={14} /> Orders
            </div>
            {orderIds.length > 0 && (
              <div className="nt-chips">
                {orderIds.map((id) => {
                  const o = orderById.get(id);
                  return (
                    <span key={id} className="nt-chip">
                      <b>{id}</b>
                      {o?.["Customer Name"] ? <span>{String(o["Customer Name"]).replace(/\s*\(unconfirmed\)\s*/i, "")}</span> : null}
                      <button type="button" onClick={() => setOrderIds((p) => p.filter((x) => x !== id))} aria-label={`Remove order ${id}`}>
                        <X size={12} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {showOrder && (
              <div className="nt-order-add">
                <input
                  className="nt-input"
                  value={orderQ}
                  onChange={(e) => setOrderQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addOrder(matches[0]?.["Order ID"] || orderQ);
                    }
                  }}
                  placeholder="Order ID, name or phone"
                  aria-label="Find an order"
                  autoFocus
                />
                {matches.length > 0 && (
                  <div className="nt-sugg" role="listbox">
                    {matches.map((o) => (
                      <button key={o["Order ID"]} type="button" role="option" aria-selected="false" onClick={() => addOrder(o["Order ID"])}>
                        <b>{o["Order ID"]}</b>
                        <span>{String(o["Customer Name"] || "").replace(/\s*\(unconfirmed\)\s*/i, "")}</span>
                        <small>{o["Order Status"] || o.status || ""}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {showRemind && (
          <div className="nt-sec">
            <div className="nt-sec-h">
              <Bell size={14} /> Remind me
            </div>
            <div className="nt-quick">
              {quick.map((q) => (
                <button key={q.label} type="button" className="nt-pill" onClick={() => setReminder(q.at())}>
                  {q.label}
                </button>
              ))}
            </div>
            <div className="nt-remind-row">
              <input
                type="datetime-local"
                className="nt-input"
                value={remindAt ? toLocalInput(new Date(remindAt)) : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  setReminder(v ? new Date(v).getTime() : null);
                }}
                aria-label="Reminder date and time"
              />
              {remindAt && (
                <button type="button" className="nt-pill" onClick={() => setRemindAt(null)}>
                  Clear
                </button>
              )}
            </div>
            {remindAt && (
              <div className={`nt-remind-note${overdue ? " due" : ""}`}>
                {overdue ? "Time has passed — " : "Reminds you "}
                {fmtWhen(remindAt)}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="nt-tools" role="toolbar" aria-label="Add to note">
        <button type="button" onClick={() => imgIn.current?.click()}>
          <ImageIcon size={18} />
          <span>Photo</span>
        </button>
        <button type="button" onClick={() => camIn.current?.click()}>
          <Camera size={18} />
          <span>Camera</span>
        </button>
        <button type="button" onClick={() => fileIn.current?.click()}>
          <Paperclip size={18} />
          <span>File</span>
        </button>
        <button type="button" className={showOrder ? "on" : ""} onClick={() => setShowOrder((v) => !v)}>
          <Hash size={18} />
          <span>Order</span>
        </button>
        <button type="button" className={showRemind || remindAt ? "on" : ""} onClick={() => setShowRemind(true)}>
          <Bell size={18} />
          <span>Remind</span>
        </button>
        <input ref={imgIn} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files, "image"); e.target.value = ""; }} />
        <input ref={camIn} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files, "image"); e.target.value = ""; }} />
        <input ref={fileIn} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files, "file"); e.target.value = ""; }} />
      </div>

      {viewer && (
        <div className="nt-viewer" onClick={() => setViewer(null)} role="dialog" aria-label="Photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewer} alt="" />
          <button type="button" className="nt-icon-btn" aria-label="Close photo">
            <X size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- list ----------
function NoteCard({ note, now, orderById, onOpen, onToggleDone, onOpenOrder }) {
  const lines = String(note.text || "").trim().split("\n");
  const title = lines[0] || (note.files?.length ? "Attachment" : "Untitled");
  const body = lines.slice(1).join("\n").trim();
  const images = (note.files || []).filter((f) => f.kind === "image");
  const docs = (note.files || []).filter((f) => f.kind !== "image");
  const due = note.remindAt && !note.done && note.remindAt <= now;
  return (
    <article className={`nt-card${note.done ? " done" : ""}${due ? " due" : ""}${note.pinned ? " pinned" : ""}`}>
      <button
        type="button"
        className={`nt-check${note.done ? " on" : ""}`}
        onClick={() => onToggleDone(note)}
        aria-pressed={!!note.done}
        aria-label={note.done ? "Mark not done" : "Mark done"}
      >
        <Check size={14} strokeWidth={3} />
      </button>
      <button type="button" className="nt-card-main" onClick={() => onOpen(note)}>
        <span className="nt-card-title">
          {note.pinned && <Pin size={13} className="nt-card-pin" aria-label="Pinned" />}
          {title}
        </span>
        {body && <span className="nt-card-body">{body}</span>}
      </button>
      {images.length > 0 && (
        <div className="nt-card-thumbs" onClick={() => onOpen(note)}>
          {images.slice(0, 4).map((f) => (
            <Thumb key={f.id} file={f} />
          ))}
          {images.length > 4 && <span className="nt-more">+{images.length - 4}</span>}
        </div>
      )}
      {(docs.length > 0 || note.orders?.length > 0 || note.remindAt) && (
        <div className="nt-card-meta">
          {note.remindAt && (
            <span className={`nt-tag${due ? " due" : ""}`}>
              {due ? <BellRing size={12} /> : <Bell size={12} />} {fmtWhen(note.remindAt)}
            </span>
          )}
          {(note.orders || []).map((id) => {
            const o = orderById.get(id);
            return (
              <button key={id} type="button" className="nt-tag order" onClick={() => onOpenOrder?.(id)} title="Show this order">
                #{id}
                {o?.["Customer Name"] ? ` · ${String(o["Customer Name"]).replace(/\s*\(unconfirmed\)\s*/i, "").split(" ")[0]}` : ""}
              </button>
            );
          })}
          {docs.length > 0 && (
            <span className="nt-tag">
              <Paperclip size={12} /> {docs.length} file{docs.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}
      <small className="nt-card-time">Edited {fmtWhen(note.updatedAt || note.createdAt)}</small>
    </article>
  );
}

export default function NotesPanel({ store, orders = [], showToast, onOpenOrder }) {
  const { notes, save, now } = store;
  const [editing, setEditing] = useState(null); // note | "new" | null
  const [q, setQ] = useState("");
  const [view, setView] = useState("open"); // open | remind | done

  const orderById = useMemo(() => {
    const m = new Map();
    orders.forEach((o) => m.set(String(o["Order ID"]), o));
    return m;
  }, [orders]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return notes
      .filter((n) => (view === "done" ? n.done : !n.done))
      .filter((n) => (view === "remind" ? !!n.remindAt : true))
      .filter((n) => {
        if (!s) return true;
        const hay = [n.text, ...(n.orders || []), ...(n.files || []).map((f) => f.name)].join(" ").toLowerCase();
        return hay.includes(s);
      })
      .sort((a, b) => {
        if (view === "remind") return (a.remindAt || 0) - (b.remindAt || 0);
        const ad = a.remindAt && !a.done && a.remindAt <= now ? 1 : 0;
        const bd = b.remindAt && !b.done && b.remindAt <= now ? 1 : 0;
        return (
          bd - ad ||
          (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          (b.updatedAt || 0) - (a.updatedAt || 0)
        );
      });
  }, [notes, q, view, now]);

  const counts = {
    open: notes.filter((n) => !n.done).length,
    remind: notes.filter((n) => !n.done && n.remindAt).length,
    done: notes.filter((n) => n.done).length,
  };

  const onSave = (n) => {
    save((prev) => (prev.some((x) => x.id === n.id) ? prev.map((x) => (x.id === n.id ? n : x)) : [n, ...prev]));
    setEditing(null);
  };
  const onDelete = (n) => {
    (n.files || []).forEach((f) => delFile(f.id));
    save((prev) => prev.filter((x) => x.id !== n.id));
    setEditing(null);
    showToast?.("Note deleted", "info");
  };
  const toggleDone = (n) =>
    save((prev) => prev.map((x) => (x.id === n.id ? { ...x, done: !x.done, updatedAt: Date.now() } : x)));

  return (
    <section className="nt-panel" aria-label="Notes">
      <div className="nt-head">
        <div className="nt-head-t">
          <StickyNote size={18} aria-hidden="true" />
          <div>
            <b>Notes</b>
            <small>Saved on this device only</small>
          </div>
        </div>
        <button type="button" className="nt-add" onClick={() => setEditing("new")}>
          <Plus size={18} /> Add note
        </button>
      </div>

      <div className="nt-bar">
        <label className="nt-search">
          <Search size={15} aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, order IDs, files" aria-label="Search notes" />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </label>
        <div className="nt-views" role="group" aria-label="Show">
          {[
            ["open", "Notes"],
            ["remind", "Reminders"],
            ["done", "Done"],
          ].map(([k, l]) => (
            <button key={k} type="button" className={view === k ? "on" : ""} aria-pressed={view === k} onClick={() => setView(k)}>
              {l} <span>{counts[k]}</span>
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="nt-empty">
          <StickyNote size={28} aria-hidden="true" />
          <b>{q ? "No notes match" : view === "done" ? "Nothing done yet" : view === "remind" ? "No reminders" : "No notes yet"}</b>
          {!q && view === "open" && <span>Tap Add note to write something, attach photos or files, link orders and set a reminder.</span>}
        </div>
      ) : (
        <div className="nt-grid">
          {list.map((n) => (
            <NoteCard
              key={n.id}
              note={n}
              now={now}
              orderById={orderById}
              onOpen={setEditing}
              onToggleDone={toggleDone}
              onOpenOrder={onOpenOrder}
            />
          ))}
        </div>
      )}

      <button type="button" className="nt-fab" onClick={() => setEditing("new")} aria-label="Add note">
        <Plus size={24} />
      </button>

      {editing && (
        <NoteEditor
          key={editing === "new" ? "new" : editing.id}
          note={editing === "new" ? null : editing}
          orders={orders}
          now={now}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
          showToast={showToast}
        />
      )}
    </section>
  );
}
