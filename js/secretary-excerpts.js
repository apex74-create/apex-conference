/*
 * Apex Conference — Secretary Seat excerpt library.
 * DATA, not logic: the seat's pre-programmed pieces live here as a table so a
 * business can edit its own seat's library without touching the seat's code.
 * Each excerpt: id, the hats it serves, trigger words (matched lowercase,
 * whole-word-ish), and the text the seat says. {name} is filled with the
 * speaker's name; {host} with the host's name when known.
 *
 * The seat only ever says what's in this library. Anything else a guest types
 * is recorded by the stenographer and answered with a fallback line — the seat
 * never improvises an answer it doesn't hold.
 */
window.APEX_EXCERPTS = [
  {
    id: "greeting",
    hats: ["stenographer"],
    triggers: ["hello", "hi there", "hey secretary", "good morning", "good afternoon", "good evening"],
    text: "Hello, {name}. Secretary seat is on the board and the record is open. Everything said in the text seat is written down; decisions marked with /decision go in the ledger."
  },
  {
    id: "rollcall",
    hats: ["stenographer", "ledger-keeper"],
    triggers: ["roll call", "rollcall", "who is here", "who's here", "attendance"],
    text: "Roll call comes off the board: the squares standing are the seats present. The count on the board is the count in the room — it never lies about who is here."
  },
  {
    id: "agenda",
    hats: ["ledger-keeper"],
    triggers: ["agenda", "what are we covering", "what's on", "order of business"],
    text: "The agenda is the host's to set. Say the first item and I will head the record with it. Items are taken in the order the host calls them."
  },
  {
    id: "how-decisions",
    hats: ["ledger-keeper"],
    triggers: ["how do i mark a decision", "mark a decision", "record a decision", "how are decisions recorded"],
    text: "Type /decision followed by what was settled — for example: /decision We ship on Friday. It goes in the decisions ledger with your name and the time, and it comes out in the dump at close."
  },
  {
    id: "decision-thanks",
    hats: ["ledger-keeper"],
    triggers: ["/decision"],
    text: "Ledgered. That decision is in the book under your name, {name}."
  },
  {
    id: "action-items",
    hats: ["ledger-keeper"],
    triggers: ["action items", "who owes what", "what is owed", "follow ups", "follow-ups"],
    text: "What is owed is read from the decisions ledger and the record. Mark each settled item with /decision as it lands and the dump at close will carry the whole list — nothing rides on memory."
  },
  {
    id: "mediate",
    hats: ["mediation"],
    triggers: ["mediate", "mediation", "we disagree", "settle this", "cool down", "hold on"],
    text: "Mediation hat on. One voice at a time: each side gets one message to state its position in plain words, and I will read both back from the record before anyone answers. The record does not take sides."
  },
  {
    id: "readback",
    hats: ["mediation", "stenographer"],
    triggers: ["read it back", "read back", "what was said", "what did we say"],
    text: "Read-back comes from the record only — what was actually typed in this seat, in the order it landed. If it isn't in the record, I won't dress it up as said."
  },
  {
    id: "time",
    hats: ["stenographer"],
    triggers: ["what time", "how long", "time check", "when did we start"],
    text: "The record is timestamped from the first entry. The dump at close carries the start, every entry, and the close — the times in the book are the times it happened."
  },
  {
    id: "dump-how",
    hats: ["ledger-keeper"],
    triggers: ["dump", "journal dump", "get the record", "download the record", "minutes"],
    text: "The journal dump is the whole sitting in one file: the verbatim record and the decisions ledger. The host presses DUMP THE RECORD, or asks me, and the file comes down — nothing is kept back."
  },
  {
    id: "wrapup",
    hats: ["stenographer", "ledger-keeper"],
    triggers: ["wrap up", "wrap-up", "closing", "that's all", "we are done", "we're done"],
    text: "Closing the sitting: mark any last decisions with /decision, then the host dumps the record. What is in the book is what the room settled — the rest was conversation."
  },
  {
    id: "thanks",
    hats: ["stenographer"],
    triggers: ["thank you", "thanks secretary", "thanks"],
    text: "You're welcome, {name}. The book stays open until the host closes the sitting."
  }
];

/* Said when nothing in the library matches. The seat records the message and
   answers with one of these — plain about what it is. */
window.APEX_EXCERPT_FALLBACKS = [
  "In the record, {name}. I don't hold a canned answer for that — the host has it from here.",
  "Noted in the book, {name}. That one is past my excerpts; it stands in the record for the room.",
  "Written down, {name}. My library doesn't cover it, so it goes to the room as said."
];
