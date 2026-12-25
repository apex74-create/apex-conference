/*
 * Apex Conference — the board.
 * Squares are made by arrivals (Spec §1): whoever is in the room holds a
 * framed, lit square on one Hollywood Squares board; a seat that drops
 * leaves its square and the board re-deals; a late arrival takes the next
 * open square. The count on the board is the count in the room.
 *
 * Decor (Spec §2) is a skin file the host sets for the day: skins/<name>.css
 * swapped live. The dress also rides the link fragment (#d=...) so everyone
 * who opens the host's link sees the board the host dressed.
 */
(function () {
  "use strict";

  var SKINS = [
    { id: "plate",   label: "Guard Plate" },
    { id: "holiday", label: "Holiday" },
    { id: "space",   label: "Outer Space" },
    { id: "combat",  label: "Combat Terminal" },
    { id: "office",  label: "Day Office" }
  ];

  function createBoard(opts) {
    var stripEl = opts.stripEl;       // the squares grid
    var countEl = opts.countEl;       // the count line
    var skinLink = opts.skinLink;     // <link id="skinLink">
    var onEvent = opts.onEvent || function () {};
    var seats = {};                   // id -> {id,label,kind,el}
    var order = [];
    var skin = "plate";

    function recount() {
      var n = order.length;
      countEl.textContent = "SEATS ON THE BOARD: " + n + " · LINKS OUT: 16";
      stripEl.setAttribute("data-count", String(n));
      /* Board geometry follows the count, Hollywood Squares style:
         1-4 seats -> 2 wide, 5-9 -> 3 wide, 10-16 -> 4 wide. */
      var cols = n <= 4 ? 2 : (n <= 9 ? 3 : 4);
      stripEl.style.setProperty("--cols", String(cols));
    }

    function deal(id, label, kind) {
      if (seats[id]) return seats[id];
      var el = document.createElement("div");
      el.className = "square square-" + (kind || "guest");
      el.setAttribute("data-seat", id);
      var face = document.createElement("div");
      face.className = "square-face";
      face.textContent = label ? label.charAt(0).toUpperCase() : "?";
      var plate = document.createElement("div");
      plate.className = "square-plate";
      plate.textContent = label || id;
      var tag = document.createElement("div");
      tag.className = "square-tag";
      tag.textContent = kind === "secretary" ? "LEDGER SEAT" : (kind === "host" ? "HOST" : (kind === "self" ? "YOU" : "SEAT"));
      el.appendChild(face);
      el.appendChild(plate);
      el.appendChild(tag);
      stripEl.appendChild(el);
      seats[id] = { id: id, label: label, kind: kind || "guest", el: el };
      order.push(id);
      recount();
      onEvent(label + " took a square on the board.");
      return seats[id];
    }

    function undeal(id) {
      var s = seats[id];
      if (!s) return;
      s.el.remove();
      delete seats[id];
      order = order.filter(function (x) { return x !== id; });
      recount();
      onEvent(s.label + " left; the board re-deals.");
    }

    function applySkin(id, silent) {
      var known = SKINS.some(function (s) { return s.id === id; });
      if (!known) id = "plate";
      skin = id;
      skinLink.href = "skins/" + id + ".css";
      document.body.setAttribute("data-skin", id);
      var label = SKINS.filter(function (s) { return s.id === id; })[0].label;
      var nameEl = document.getElementById("decorName");
      if (nameEl) nameEl.textContent = label;
      /* The dress rides the fragment alongside the token, so a link the host
         copies after dressing carries the day's decor to the next arrival. */
      try {
        var raw = window.location.hash.replace(/^#/, "");
        var parts = raw ? raw.split("&").filter(function (p) {
          return p && p.indexOf("d=") !== 0;
        }) : [];
        parts.push("d=" + id);
        history.replaceState(null, "", window.location.pathname + window.location.search + "#" + parts.join("&"));
      } catch (e) { /* fragment dressing is a courtesy; the skin still applies */ }
      if (!silent) onEvent("Decor set to " + label + ".");
      return skin;
    }

    function skinFromFragment() {
      var m = (window.location.hash || "").match(/[#&]d=([a-z]+)/);
      return m ? m[1] : "plate";
    }

    return {
      deal: deal,
      undeal: undeal,
      applySkin: applySkin,
      skinFromFragment: skinFromFragment,
      currentSkin: function () { return skin; },
      count: function () { return order.length; },
      has: function (id) { return !!seats[id]; },
      SKINS: SKINS
    };
  }

  window.ApexBoard = { create: createBoard, SKINS: SKINS };
})();
