"use client";
import "./page.styles.css";

import { useState, useEffect } from "react";
import { books } from "@/utils/book";
import { Bell, BookOpen, Check, ChevronRight, PencilLine, Plus, Search, StickyNote, Trash2, X } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import MobileBottomNav from "@/components/MobileBottomNav";
import AccountFrame from "@/components/account/AccountFrame";
import QuickCover from "@/components/quickreads/QuickCover";
import "@/components/quickreads/QuickReadsSection.styles.css";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import BookNameField, { FilledNote } from "@/components/reading/BookNameField";
import ReadingProgress from "@/components/reading/ReadingProgress";
import ReadingReminder, { clock, useReadingReminder, useReminderTime } from "@/components/reading/ReadingReminder";
import { dayKey, daysLeft, entryDay, lastWeek, streakOf } from "@/lib/readingStats";
import { fuzzyMatchBooks } from "@/utils/fuzzySearch";
import { tellReadToday } from "@/utils/webPush";
import { showToast } from "@/context/ToastContext";
import LoadingButton from "@/components/UI/LoadingButton";

function slugify(text) {
  return text
    ?.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const READING_DATA_KEY = "reading_tracker_data";

const GOAL_KEY = "tbx_reading_goal";
const PAGE_CHIPS = [5, 10, 20, 30, 50];
const NOTE_STARTS = ["Key idea: ", "Favourite line: ", "To try: "];

const EMPTY_BOOK = { name: "", author: "", pages: "", image: "/default-book.jpg", picked: null };

// Page count as a number: "320", "~128" or "300-420" (the longer one)
function getBookTotalPages(book) {
  const n = String(book.pages || "").match(/\d+/g);
  return (n && parseInt(n[n.length - 1], 10)) || 200;
}

const newNote = (text) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text, ts: Date.now() });
const newEntry = (book, pages) => ({
  id: Date.now(),
  bookId: book.id,
  bookName: book.name,
  pages,
  date: dayKey(),
  timestamp: Date.now(),
});

// Ways to begin a note, one tap each
function NoteStarts({ value, onPick }) {
  return (
    <div className="rtk-chips small" role="group" aria-label="Start a note with">
      {NOTE_STARTS.map((t) => (
        <button
          key={t}
          type="button"
          onClick={(e) => {
            const field = NOTE_STARTS.find((x) => value.startsWith(x));
            onPick(t + (field ? value.slice(field.length) : value));
            e.currentTarget.closest(".sheet")?.querySelector("textarea, .rtk-write input")?.focus();
          }}
        >
          {t.replace(": ", "")}
        </button>
      ))}
    </div>
  );
}

export default function ReadingTrackerPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);
  const [showBookModal, setShowBookModal] = useState(false);
  const [showAddCustomBookModal, setShowAddCustomBookModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [bookToDelete, setBookToDelete] = useState(null);
  const [dailyPages, setDailyPages] = useState("");
  const [readingEntries, setReadingEntries] = useState([]);
  const [dailyNote, setDailyNote] = useState("");
  const [goal, setGoal] = useState(20);
  const reminder = useReadingReminder();
  const reminderTime = useReminderTime();
  const [trackedBooks, setTrackedBooks] = useState([]);

  // Import-ordered-books state
  const [showImportModal, setShowImportModal] = useState(false);
  const [orderedBooks, setOrderedBooks] = useState([]);
  const [importSelected, setImportSelected] = useState([]); // ids chosen to import

  // Per-book notes / action items: { [bookId]: [{ id, text, ts }] }
  const [bookNotes, setBookNotes] = useState({});
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesBook, setNotesBook] = useState(null);
  const [noteText, setNoteText] = useState("");

  // Custom book form
  const [customBook, setCustomBook] = useState(EMPTY_BOOK);

  // Load saved reading data + the shopper's ordered books (cached by profile)
  useEffect(() => {
    const savedData = localStorage.getItem(READING_DATA_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setReadingEntries(parsed.entries || []);
        setTrackedBooks(parsed.trackedBooks || []);
        setBookNotes(parsed.bookNotes || {});
      } catch (e) {
        console.error("Error loading reading data", e);
      }
    }
    const g = parseInt(localStorage.getItem(GOAL_KEY), 10);
    if (g > 0) setGoal(g);
    try {
      const ob = JSON.parse(localStorage.getItem("user_ordered_books") || "[]");
      if (Array.isArray(ob)) setOrderedBooks(ob);
    } catch {}
  }, []);

  // Open the import modal, preselecting books not already tracked
  const openImportModal = () => {
    setImportSelected(
      orderedBooks
        .filter((b) => !trackedBooks.some((t) => t.id === b.id))
        .map((b) => b.id),
    );
    setShowImportModal(true);
  };

  const toggleImportSelect = (id) => {
    setImportSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleImportOrderedBooks = () => {
    const toAdd = orderedBooks.filter(
      (b) =>
        importSelected.includes(b.id) &&
        !trackedBooks.some((t) => t.id === b.id),
    );
    if (!toAdd.length) {
      setShowImportModal(false);
      return;
    }
    const updated = [
      ...trackedBooks,
      ...toAdd.map((b) => ({
        id: b.id,
        name: b.name,
        author: b.author || "Unknown",
        pages: b.pages || 200,
        image: b.image || "/default-book.jpg",
        isCustom: false,
      })),
    ];
    setTrackedBooks(updated);
    saveReadingData(readingEntries, updated);
    setShowImportModal(false);
  };

  // Save reading data
  const saveReadingData = (entries, books, notes = bookNotes) => {
    localStorage.setItem(
      READING_DATA_KEY,
      JSON.stringify({
        entries: entries,
        trackedBooks: books,
        bookNotes: notes,
      }),
    );
  };

  // ── Per-book notes / action items ──
  const openNotes = (book) => {
    setNotesBook(book);
    setNoteText("");
    setShowNotesModal(true);
  };
  const withNote = (bookId, text) => ({
    ...bookNotes,
    [bookId]: [
      ...(bookNotes[bookId] || []),
      newNote(text),
    ],
  });
  const addBookNote = () => {
    const text = noteText.trim();
    if (!text || !notesBook) return;
    const next = withNote(notesBook.id, text);
    setBookNotes(next);
    saveReadingData(readingEntries, trackedBooks, next);
    setNoteText("");
  };
  const deleteBookNote = (bookId, noteId) => {
    const next = {
      ...bookNotes,
      [bookId]: (bookNotes[bookId] || []).filter((n) => n.id !== noteId),
    };
    setBookNotes(next);
    saveReadingData(readingEntries, trackedBooks, next);
  };

  const query = searchQuery.trim();
  let filteredBooks = query ? books.filter((b) => `${b.name} ${b.author}`.toLowerCase().includes(query.toLowerCase())) : [];
  if (query.length > 2 && !filteredBooks.length) filteredBooks = fuzzyMatchBooks(query, books, { limit: 6 }).map((m) => m.book);

  const changeGoal = (g) => {
    setGoal(g);
    localStorage.setItem(GOAL_KEY, String(g));
  };

  const openAddOwn = (name = "") => {
    setCustomBook({ ...EMPTY_BOOK, name });
    setShowAddCustomBookModal(true);
  };

  const handleBookSelect = (book) => {
    setSelectedBook(book);
    setShowBookModal(true);
    setDailyPages("");
    setDailyNote("");
  };

  // A suggestion fills in the author, pages and cover
  const pickSuggestion = (b) =>
    setCustomBook({
      name: b.name,
      author: b.author || "",
      pages: b.pages ? String(b.pages) : "",
      image: b.image || EMPTY_BOOK.image,
      picked: b,
    });
  // Another name typed after that: what the suggestion filled in goes again
  const typeName = (name) =>
    setCustomBook((c) =>
      c.picked
        ? {
            ...EMPTY_BOOK,
            name,
            author: c.author === (c.picked.author || "") ? "" : c.author,
            pages: c.pages === String(c.picked.pages || "") ? "" : c.pages,
          }
        : { ...c, name },
    );

  const handleAddCustomBook = () => {
    if (!customBook.name) {
      alert("Please enter book name");
      return;
    }

    // One of our own books keeps its id, so it is never tracked twice
    const shop = customBook.picked?.shop;
    const newBook = {
      id: shop ? shop.id : `custom_${Date.now()}`,
      name: customBook.name.trim(),
      author: customBook.author || "Unknown",
      pages: customBook.pages ? parseInt(customBook.pages) : 200,
      image: customBook.image || "/default-book.jpg",
      isCustom: !shop,
    };

    setSelectedBook(newBook);
    setShowAddCustomBookModal(false);
    setShowBookModal(true);
    setDailyPages("");
    setDailyNote("");
    setCustomBook(EMPTY_BOOK);
  };

  const handleAddReadingEntry = () => {
    const pagesRead = Math.max(0, parseInt(dailyPages, 10) || 0);
    const note = dailyNote.trim();
    if (!selectedBook || (!pagesRead && !note)) return;

    const today = dayKey();
    const had = readingEntries.some((e) => e.bookId === selectedBook.id && entryDay(e) === today);
    let newEntries = readingEntries;
    if (pagesRead && had) {
      newEntries = readingEntries.map((e) =>
        e.bookId === selectedBook.id && entryDay(e) === today ? { ...e, pages: e.pages + pagesRead } : e,
      );
    } else if (pagesRead) {
      newEntries = [
        ...readingEntries,
        newEntry(selectedBook, pagesRead),
      ];
    }
    const newNotes = note ? withNote(selectedBook.id, note) : bookNotes;

    // Add to tracked books if not already
    let updatedTrackedBooks = [...trackedBooks];
    if (!trackedBooks.some((b) => b.id === selectedBook.id)) {
      updatedTrackedBooks.push({
        id: selectedBook.id,
        name: selectedBook.name,
        author: selectedBook.author,
        pages: selectedBook.pages || 200,
        image: selectedBook.image,
        isCustom: selectedBook.isCustom || false,
      });
    }

    setReadingEntries(newEntries);
    setTrackedBooks(updatedTrackedBooks);
    setBookNotes(newNotes);
    saveReadingData(newEntries, updatedTrackedBooks, newNotes);
    setShowBookModal(false);
    setSelectedBook(null);
    setDailyPages("");
    setDailyNote("");

    if (!pagesRead) return showToast("Find it under Notes.", "success", { title: "Note saved" });
    tellReadToday(selectedBook.name);
    const left = goal - lastWeek(newEntries)[6].pages;
    const finished = getTotalPagesRead(selectedBook.id) + pagesRead >= getBookTotalPages(selectedBook);
    showToast(
      left > 0 ? `${left} more to reach today's goal.` : "You reached today's goal.",
      "success",
      { title: finished ? `You finished ${selectedBook.name}` : `${pagesRead} ${pagesRead === 1 ? "page" : "pages"} added` },
    );
  };

  // Delete tracked book and all its entries
  const handleDeleteBook = () => {
    if (!bookToDelete) return;

    // Remove all entries for this book
    const newEntries = readingEntries.filter(
      (entry) => entry.bookId !== bookToDelete.id,
    );

    // Remove book from tracked books
    const newTrackedBooks = trackedBooks.filter(
      (book) => book.id !== bookToDelete.id,
    );

    setReadingEntries(newEntries);
    setTrackedBooks(newTrackedBooks);
    saveReadingData(newEntries, newTrackedBooks);
    setShowDeleteConfirmModal(false);
    setBookToDelete(null);
  };

  // Delete single reading entry
  const handleDeleteEntry = (entryId) => {
    const newEntries = readingEntries.filter((entry) => entry.id !== entryId);
    setReadingEntries(newEntries);
    saveReadingData(newEntries, trackedBooks);
  };

  // Calculate total pages read for a book
  const getTotalPagesRead = (bookId) => {
    return readingEntries
      .filter((entry) => entry.bookId === bookId)
      .reduce((sum, entry) => sum + entry.pages, 0);
  };

  // Calculate progress percentage
  const getProgressPercentage = (book) => {
    const totalRead = getTotalPagesRead(book.id);
    const totalPages = getBookTotalPages(book);
    const percentage = Math.round((totalRead / totalPages) * 100);
    return isNaN(percentage) ? 0 : Math.min(percentage, 100);
  };

  const totalPagesRead = readingEntries.reduce((sum, e) => sum + e.pages, 0);

  const streak = streakOf(readingEntries);
  // Page amounts to tap: the usual ones, the last one used, and all that is left
  const pagesLeft = selectedBook ? Math.max(0, getBookTotalPages(selectedBook) - getTotalPagesRead(selectedBook.id)) : 0;
  const lastPages = selectedBook ? readingEntries.filter((e) => e.bookId === selectedBook.id).at(-1)?.pages : 0;
  const pageChips = [...new Set([...PAGE_CHIPS, lastPages || 0])]
    .filter((n) => n > 0 && (!pagesLeft || n < pagesLeft))
    .sort((a, b) => a - b);

  const importCount = importSelected.filter((id) => !trackedBooks.some((t) => t.id === id)).length;

  return (
    <>
      <AccountFrame
        title="Reading Tracker"
        mark="Tracker"
        note="Log your pages, keep your streak"
        className="rtk"
      >
        {/* At a glance */}
        <ul className="rtk-stats">
          {[
            [streak, "day streak"],
            [totalPagesRead, "pages"],
            [readingEntries.length, readingEntries.length === 1 ? "session" : "sessions"],
            [trackedBooks.length, trackedBooks.length === 1 ? "book" : "books"],
          ].map(([n, label]) => (
            <li key={label}>
              <b>{n}</b>
              {label}
            </li>
          ))}
        </ul>

        {/* Add a book */}
        <div className="rtk-add">
          <label className="rtk-find">
            <Search size={20} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by book or author"
              aria-label="Search a book to track"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear search">
                <X size={18} />
              </button>
            )}
          </label>
          <div className="rtk-ways">
            <button type="button" onClick={() => openAddOwn()}>
              <PencilLine size={20} aria-hidden="true" /> Add my own
            </button>
            <button type="button" onClick={openImportModal}>
              <BookOpen size={20} aria-hidden="true" /> From my orders
            </button>
          </div>
        </div>

        <button type="button" className="rtk-remind" onClick={reminder.start}>
          <Bell size={20} aria-hidden="true" />
          <span>
            {reminderTime ? (
              <>
                Daily reminder at <b>{clock(reminderTime)}</b>
              </>
            ) : (
              "Remind me to read every day"
            )}
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>

        {/* Search results */}
        {query && (
          <section className="rtk-found" aria-label="Search results">
            <p role="status">
              {filteredBooks.length} {filteredBooks.length === 1 ? "book" : "books"} found
            </p>
            <ul>
              {filteredBooks.slice(0, 10).map((book) => (
                <li key={book.id}>
                  <button type="button" onClick={() => handleBookSelect(book)}>
                    <QuickCover book={book} className="rtk-cov" sizes="60px" />
                    <span className="rtk-tx">
                      <strong>{book.name}</strong>
                      <span>{book.author}</span>
                    </span>
                    <span className="rtk-btn">
                      <Plus size={17} /> Add
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="rtk-own" onClick={() => openAddOwn(query)}>
              <Plus size={20} aria-hidden="true" />
              <span>
                Not here? Add <b>{query}</b> as my own
              </span>
            </button>
          </section>
        )}

        {/* Nothing tracked yet */}
        {trackedBooks.length === 0 && !searchQuery && (
          <div className="acct-empty">
            <BookOpen size={36} strokeWidth={1.7} />
            <h2>Start your reading journey</h2>
            <p>Add a book above, then log the pages you read each day.</p>
          </div>
        )}

        {trackedBooks.length > 0 && <ReadingProgress entries={readingEntries} goal={goal} onGoal={changeGoal} />}

        {/* Books being read */}
        {trackedBooks.length > 0 && (
          <section className="rtk-sec">
            <h2>Reading now</h2>
            <ul className="rtk-books">
              {trackedBooks.map((book) => {
                const totalRead = getTotalPagesRead(book.id);
                const totalPages = getBookTotalPages(book);
                const progress = getProgressPercentage(book);
                const isCompleted = totalRead >= totalPages;
                const notes = (bookNotes[book.id] || []).length;
                const lastNote = bookNotes[book.id]?.at(-1)?.text;
                const left = daysLeft(readingEntries, book.id, totalPages);

                return (
                  <li key={book.id}>
                    <QuickCover book={book} className="rtk-cov big" sizes="110px" />
                    <div className="rtk-tx">
                      <h3>{book.name}</h3>
                      <span>
                        {totalRead} of {totalPages} pages, {progress}%
                      </span>
                      <span className="rtk-bar" aria-hidden="true">
                        <i style={{ width: `${progress}%` }} />
                      </span>
                      {isCompleted && (
                        <span className="rtk-done">
                          <Check size={17} aria-hidden="true" /> Finished
                        </span>
                      )}
                      {left && <span>About {left} more {left === 1 ? "day" : "days"} at your pace</span>}
                      {lastNote && (
                        <button type="button" className="rtk-last" onClick={() => openNotes(book)} aria-label={`Notes of ${book.name}`}>
                          {lastNote}
                        </button>
                      )}
                    </div>
                    <div className="rtk-acts">
                      <button type="button" className="rtk-btn main" onClick={() => handleBookSelect(book)}>
                        <Plus size={18} /> Add pages
                      </button>
                      <button
                        type="button"
                        className="rtk-btn"
                        onClick={() => openNotes(book)}
                        title="Key points & action items"
                      >
                        <StickyNote size={17} /> {notes > 0 ? "Notes" : "Add note"}
                        {notes > 0 && <b>{notes}</b>}
                      </button>
                      <button
                        type="button"
                        className="rtk-ic"
                        onClick={() => {
                          setBookToDelete(book);
                          setShowDeleteConfirmModal(true);
                        }}
                        aria-label={`Remove ${book.name} from tracker`}
                        title="Remove"
                      >
                        <Trash2 size={19} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Reading history */}
        {readingEntries.length > 0 && (
          <section className="rtk-sec">
            <h2>Reading history</h2>
            <ul className="rtk-days">
              {[...readingEntries]
                .sort((a, b) => b.timestamp - a.timestamp)
                .slice(0, 20)
                .map((entry) => (
                  <li key={entry.id}>
                    <time dateTime={entry.date}>
                      {new Date(entry.timestamp || entry.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </time>
                    <span className="rtk-tx">
                      <strong>{entry.bookName}</strong>
                      <span>
                        {entry.pages} {entry.pages === 1 ? "page" : "pages"}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="rtk-ic"
                      onClick={() => handleDeleteEntry(entry.id)}
                      aria-label={`Remove ${entry.pages} pages of ${entry.bookName}`}
                      title="Remove"
                    >
                      <X size={19} />
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        )}

        <aside className="rtk-tip">
          <h2>20 pages a day</h2>
          <p>That is 7,300 pages in a year, or about 30 books.</p>
        </aside>
      </AccountFrame>

      <MobileBottomNav />

      {/* Add pages */}
      <AnimatePresence>
        {showBookModal && selectedBook && (
          <Sheet onClose={() => setShowBookModal(false)} title="Add pages" className="rtk-sheet">
            <div className="rtk-pick">
              <QuickCover book={selectedBook} className="rtk-cov big" sizes="110px" />
              <span className="rtk-tx">
                <strong>{selectedBook.name}</strong>
                <span>{selectedBook.author}</span>
                <span>
                  {getTotalPagesRead(selectedBook.id)} of {getBookTotalPages(selectedBook)} pages read
                </span>
              </span>
            </div>
            <label className="rtk-field">
              Pages read today
              <input
                type="number"
                inputMode="numeric"
                placeholder="20"
                value={dailyPages}
                onChange={(e) => setDailyPages(e.target.value)}
                min="1"
              />
            </label>
            <div className="rtk-chips" role="group" aria-label="Pages to fill in">
              {pageChips.map((n) => (
                <button key={n} type="button" className={String(n) === dailyPages ? "on" : ""} aria-pressed={String(n) === dailyPages} onClick={() => setDailyPages(String(n))}>
                  {n}
                </button>
              ))}
              {pagesLeft > 0 && (
                <button type="button" className={String(pagesLeft) === dailyPages ? "on" : ""} aria-pressed={String(pagesLeft) === dailyPages} onClick={() => setDailyPages(String(pagesLeft))}>
                  All {pagesLeft} left
                </button>
              )}
            </div>
            <label className="rtk-field rtk-note">
              Note (optional)
              <textarea rows={2} maxLength={600} placeholder="What do you want to remember?" value={dailyNote} onChange={(e) => setDailyNote(e.target.value)} />
            </label>
            <NoteStarts value={dailyNote} onPick={setDailyNote} />
            <div className="rtk-foot">
              <LoadingButton
                className="pri-big-btn width100"
                onClick={handleAddReadingEntry}
                disabled={!(parseInt(dailyPages, 10) > 0) && !dailyNote.trim()}
              >
                {!(parseInt(dailyPages, 10) > 0) && dailyNote.trim() ? "Save note" : "Save pages"}
              </LoadingButton>
              <button
                type="button"
                className="rtk-text"
                onClick={() => {
                  setShowBookModal(false);
                  reminder.start();
                }}
              >
                <Bell size={18} /> {reminderTime ? `Daily reminder at ${clock(reminderTime)}` : "Remind me every day"}
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      {/* Add books from orders */}
      <AnimatePresence>
        {showImportModal && (
          <Sheet
            onClose={() => setShowImportModal(false)}
            title="Books you ordered"
            sub={orderedBooks.length ? "Pick the ones you want to track." : undefined}
            className="rtk-sheet"
          >
            {orderedBooks.length === 0 ? (
              <>
                <p className="rtk-say">
                  We couldn&apos;t find your orders on this phone yet. Open your orders once, then come
                  back here.
                </p>
                <Link href="/profile" className="rtk-golink">
                  Open my orders
                </Link>
              </>
            ) : (
              <>
                <div className="rtk-picks">
                  {orderedBooks.map((b) => {
                    const already = trackedBooks.some((t) => t.id === b.id);
                    const checked = importSelected.includes(b.id);
                    return (
                      <label key={b.id} className={already ? "already" : ""}>
                        <input
                          type="checkbox"
                          checked={already || checked}
                          disabled={already}
                          onChange={() => toggleImportSelect(b.id)}
                        />
                        <QuickCover book={b} className="rtk-cov" sizes="60px" />
                        <span className="rtk-tx">
                          <strong>{b.name}</strong>
                          <span>{already ? "Already tracking" : b.author}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="rtk-foot stick">
                  <button type="button" className="pri-big-btn width100" onClick={handleImportOrderedBooks}>
                    {importCount === 0 ? "Done" : `Add ${importCount} ${importCount === 1 ? "book" : "books"}`}
                  </button>
                </div>
              </>
            )}
          </Sheet>
        )}
      </AnimatePresence>

      {/* Notes of one book */}
      <AnimatePresence>
        {showNotesModal && notesBook && (
          <Sheet
            onClose={() => setShowNotesModal(false)}
            title="Key points"
            sub={notesBook.name}
            className="rtk-sheet"
          >
            {(bookNotes[notesBook.id] || []).length === 0 && (
              <p className="rtk-say">No notes yet. Write down what you want to remember or do.</p>
            )}
            <ul className="rtk-notes">
              {(bookNotes[notesBook.id] || []).map((n) => (
                <li key={n.id}>
                  <p>
                    {n.text}
                    <time>
                      {new Date(n.ts).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </time>
                  </p>
                  <button
                    type="button"
                    className="rtk-ic"
                    onClick={() => deleteBookNote(notesBook.id, n.id)}
                    aria-label="Delete note"
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ul>
            <NoteStarts value={noteText} onPick={setNoteText} />
            <div className="rtk-foot stick rtk-write">
              <input
                type="text"
                placeholder="Add a key point"
                aria-label="Add a key point or action item"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addBookNote();
                }}
              />
              <button type="button" className="pri-big-btn" onClick={addBookNote} disabled={!noteText.trim()}>
                Add
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      {/* Add my own book */}
      <AnimatePresence>
        {showAddCustomBookModal && (
          <Sheet onClose={() => setShowAddCustomBookModal(false)} title="Add my own book" className="rtk-sheet">
            <BookNameField
              value={customBook.name}
              onChange={typeName}
              onPick={pickSuggestion}
              pagesOf={getBookTotalPages}
            />
            <label className="rtk-field">
              Author (optional)
              <input
                type="text"
                placeholder="Author name"
                value={customBook.author}
                onChange={(e) => setCustomBook({ ...customBook, author: e.target.value })}
              />
            </label>
            <label className="rtk-field">
              Total pages (optional)
              <input
                type="number"
                inputMode="numeric"
                placeholder="200"
                value={customBook.pages}
                onChange={(e) => setCustomBook({ ...customBook, pages: e.target.value })}
                min="1"
              />
            </label>
            {customBook.picked && <FilledNote pages={customBook.picked.pages} />}
            <div className="rtk-foot">
              <LoadingButton
                className="pri-big-btn width100"
                onClick={handleAddCustomBook}
                disabled={!customBook.name.trim()}
              >
                Continue
              </LoadingButton>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      {/* Remove a book */}
      <AnimatePresence>
        {showDeleteConfirmModal && bookToDelete && (
          <Sheet onClose={() => setShowDeleteConfirmModal(false)} title="Remove this book?" className="rtk-sheet">
            <p className="rtk-say">
              <b>{bookToDelete.name}</b> and all the pages you logged for it will be deleted. You
              can&apos;t undo this.
            </p>
            <div className="rtk-foot rtk-two">
              <button type="button" className="sec-big-btn" onClick={() => setShowDeleteConfirmModal(false)}>
                Keep it
              </button>
              <LoadingButton className="pri-big-btn rtk-red" onClick={handleDeleteBook}>
                Remove
              </LoadingButton>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      {/* Daily reminder */}
      <AnimatePresence>
        {reminder.step && (
          <ReadingReminder
            step={reminder.step}
            book={selectedBook?.name || trackedBooks.at(-1)?.name || ""}
            onRetry={reminder.start}
            onClose={reminder.close}
          />
        )}
      </AnimatePresence>
    </>
  );
}
