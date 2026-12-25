/*
 * Apex Conference — the Secretary Seat.
 * A text seat on the board (Spec Addendum A1): it answers live interaction
 * from the excerpt library (js/secretary-excerpts.js — data, not logic), and
 * behind the excerpts it works as the STENOGRAPHER: a timestamped running
 * record of the sitting plus a DECISIONS LEDGER, both dumpable at close as
 * one journal file. The seat never improvises: no excerpt match -> the
 * message is recorded and a fallback line says exactly that.
 *
 * Board events (arrivals, departures, decor changes, join/leave) are fed in
 * through noteEvent() by the app, so the record covers the room, not just
 * the text panel.
 */
(function () {
  "use strict";

  function now() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  function fill(text, who) {
    return String(text).replace(/\{name\}/g, who || "friend");
  }

  function createSecretary(opts) {
    var room = opts.room;
    var feedEl = opts.feedEl;
    var record = [];    // {t, kind, who, text}  kind: seat|excerpt|event|decision
    var decisions = []; // {t, who, text}
    var fallbackIdx = 0;
    var startedAt = new Date();

    function renderLine(entry) {
      if (!feedEl) return;
      var row = document.createElement("div");
      row.className = "sec-line sec-" + entry.kind;
      var meta = document.createElement("span");
      meta.className = "sec-meta";
      meta.textContent = entry.t + " · " + entry.who;
      var body = document.createElement("span");
      body.className = "sec-body";
      body.textContent = entry.text;
      row.appendChild(meta);
      row.appendChild(body);
      feedEl.appendChild(row);
      feedEl.scrollTop = feedEl.scrollHeight;
    }

    function add(kind, who, text) {
      var entry = { t: now(), kind: kind, who: who, text: text };
      record.push(entry);
      renderLine(entry);
      return entry;
    }

    function matchExcerpt(text) {
      var low = " " + String(text).toLowerCase() + " ";
      var lib = window.APEX_EXCERPTS || [];
      for (var i = 0; i < lib.length; i++) {
        var ex = lib[i];
        for (var j = 0; j < ex.triggers.length; j++) {
          var tr = ex.triggers[j].toLowerCase();
          if (tr.charAt(0) === "/") {
            if (String(text).toLowerCase().indexOf(tr) === 0) return ex;
          } else if (low.indexOf(" " + tr) >= 0 || low.indexOf(tr + " ") >= 0 || low.indexOf(tr) >= 0) {
            return ex;
          }
        }
      }
      return null;
    }

    var seat = {
      /* A room member speaks in the text seat. */
      say: function (who, text) {
        text = String(text || "").trim();
        if (!text) return null;
        if (text.toLowerCase().indexOf("/decision") === 0) {
          var what = text.slice("/decision".length).trim();
          if (!what) {
            return add("excerpt", "SECRETARY", fill("A decision needs its words: /decision followed by what was settled.", who));
          }
          decisions.push({ t: now(), who: who, text: what });
          add("decision", who, "DECISION — " + what);
          var ack = matchExcerpt("/decision");
          return add("excerpt", "SECRETARY", fill(ack ? ack.text : "Ledgered.", who));
        }
        add("seat", who, text);
        var ex = matchExcerpt(text);
        if (ex) return add("excerpt", "SECRETARY", fill(ex.text, who));
        var fb = window.APEX_EXCERPT_FALLBACKS || ["In the record, {name}."];
        var line = fb[fallbackIdx % fb.length];
        fallbackIdx++;
        return add("excerpt", "SECRETARY", fill(line, who));
      },

      /* Board/room events land in the same record. */
      noteEvent: function (text) {
        return add("event", "BOARD", text);
      },

      /* The journal dump: the whole sitting in one file of plain text. */
      dumpText: function () {
        var out = [];
        out.push("APEX CONFERENCE — JOURNAL DUMP");
        out.push("Room: " + room);
        out.push("Sitting opened: " + startedAt.toString());
        out.push("Dumped: " + new Date().toString());
        out.push("");
        out.push("=== THE RECORD (as it landed) ===");
        record.forEach(function (e) {
          out.push("[" + e.t + "] " + e.who + ": " + e.text);
        });
        out.push("");
        out.push("=== DECISIONS LEDGER ===");
        if (!decisions.length) out.push("(no decisions were marked this sitting)");
        decisions.forEach(function (d, i) {
          out.push((i + 1) + ". [" + d.t + "] " + d.who + " — " + d.text);
        });
        out.push("");
        out.push("End of dump. What is in the book is what the room settled.");
        return out.join("\n");
      },

      dump: function () {
        var blob = new Blob([seat.dumpText()], { type: "text/plain" });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "apex-conference-journal.txt";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 400);
        add("event", "SECRETARY", "Journal dump handed down.");
      },

      record: record,
      decisions: decisions
    };
    return seat;
  }

  window.ApexSecretary = { create: createSecretary };
})();
