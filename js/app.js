/*
 * Apex Conference — app wiring.
 * Gate -> lobby -> room. The board deals squares from arrival events: the
 * Jitsi bridge's participant events in a live sitting, and — only under
 * ?bench=1, labeled on the face — the bench panel's simulated arrivals,
 * which drive the exact same deal/undeal code.
 * Failure law (carried from the Conference Door): no silent hangs. If the
 * bridge doesn't load or the room doesn't answer, a plain-words plate with
 * a working fallback appears.
 */
(function () {
  "use strict";

  var ROOM = "ApexFamily369";
  var DOMAIN = "meet.jit.si";
  var BENCH = /[?&]bench=1/.test(window.location.search);

  var $ = function (id) { return document.getElementById(id); };
  var gatePlate = $("gatePlate"), lobbyPlate = $("lobbyPlate"), roomView = $("roomView"),
      failPlate = $("failPlate"), infoPlate = $("infoPlate"),
      gateReason = $("gateReason"), statusLine = $("statusLine");

  var claims = null;
  var api = null;
  var joined = false;
  var failTimer = null;
  var secretary = null;
  var simNames = ["Merry", "Isa", "Holly", "Jev", "Melody", "Vicky", "Mark", "Kevin", "Tori"];
  var simIdx = 0, simIds = [];

  var board = window.ApexBoard.create({
    stripEl: $("squares"),
    countEl: $("boardCount"),
    skinLink: $("skinLink"),
    onEvent: function (text) { if (secretary) secretary.noteEvent(text); }
  });

  function show(el) {
    [gatePlate, lobbyPlate, failPlate, infoPlate].forEach(function (p) {
      if (p !== el) p.classList.add("state-hidden");
    });
    roomView.style.display = "none";
    if (el === roomView) { roomView.style.display = "flex"; }
    else if (el) { el.classList.remove("state-hidden"); }
  }

  /* ---------------- gate ---------------- */

  function runGate(token) {
    gateReason.textContent = "Checking your link…";
    return window.ApexGate.verifyToken(token).then(function (res) {
      if (res.ok) {
        claims = res.claims;
        enterLobby();
      } else {
        claims = null;
        gateReason.textContent = window.ApexGate.reasonText(res.reason);
        show(gatePlate);
      }
      return res;
    });
  }

  $("gateForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var token = window.ApexGate.tokenFromText($("gateText").value);
    if (!token) {
      gateReason.textContent = window.ApexGate.reasonText("malformed");
      return;
    }
    /* Carry the pasted token in the fragment, the same shape the host's link takes. */
    try {
      var raw = window.location.hash.replace(/^#/, "");
      var parts = raw ? raw.split("&").filter(function (p) { return p && p.indexOf("t=") !== 0; }) : [];
      parts.unshift("t=" + token);
      history.replaceState(null, "", window.location.pathname + window.location.search + "#" + parts.join("&"));
    } catch (e) {}
    runGate(token);
  });

  /* ---------------- lobby ---------------- */

  function enterLobby() {
    var tierLabel = { host: "HOST", "half-operator": "HALF OPERATOR", guest: "GUEST" }[claims.tier] || "GUEST";
    $("lobbyWho").innerHTML = "";
    var strong = document.createElement("strong");
    strong.textContent = claims.name;
    $("lobbyWho").appendChild(strong);
    $("lobbyWho").appendChild(document.createTextNode(
      " — your seat link checks out (" + tierLabel + "). The link is good until " +
      new Date(claims.exp * 1000).toLocaleString() + "."));
    $("secToggle").checked = claims.tier === "host";
    show(lobbyPlate);
  }

  /* ---------------- decor ---------------- */

  function buildDecorBar() {
    var wrap = $("skinBtns");
    wrap.innerHTML = "";
    window.ApexBoard.SKINS.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "skin-btn";
      b.textContent = s.label;
      b.setAttribute("data-skin-btn", s.id);
      b.setAttribute("aria-pressed", s.id === board.currentSkin() ? "true" : "false");
      if (claims && claims.tier !== "host") b.disabled = true;
      b.addEventListener("click", function () { setSkin(s.id, true); });
      wrap.appendChild(b);
    });
    $("decorNote").textContent = claims && claims.tier === "host"
      ? "You hold the room: the dress you set is the dress on the board."
      : "Decor is the host's setting — the board wears the dress the host set for the day.";
    $("decorBar").style.display = "flex";
  }

  function setSkin(id, broadcast) {
    board.applySkin(id);
    var btns = document.querySelectorAll("[data-skin-btn]");
    btns.forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-skin-btn") === id ? "true" : "false");
    });
    if (broadcast && api) {
      try {
        var parts = api.getParticipants ? api.getParticipants() : [];
        parts.forEach(function (p) {
          if (p && p.id) api.executeCommand("sendEndpointTextMessage", p.id, "APEXDECOR:" + id);
        });
      } catch (e) { /* decor sync is best-effort; the dress still changes here */ }
    }
  }

  /* ---------------- secretary ---------------- */

  function seatSecretary() {
    secretary = window.ApexSecretary.create({ room: ROOM, feedEl: $("secFeed") });
    board.deal("secretary", "SECRETARY", "secretary");
    secretary.noteEvent("The Secretary Seat is on the board. The record is open.");
    window.ApexSecretarySeat = secretary;
  }

  $("secForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!secretary) return;
    var v = $("secInput").value;
    $("secInput").value = "";
    secretary.say(claims ? claims.name : "Guest", v);
  });
  $("secDump").addEventListener("click", function () {
    if (secretary) secretary.dump();
  });

  /* ---------------- the room ---------------- */

  function fail(msg) {
    if (joined) return;
    if (failTimer) { clearTimeout(failTimer); failTimer = null; }
    if (msg) $("failText").textContent = msg;
    show(failPlate);
    $("joinBtn").disabled = false;
    $("joinBtn").textContent = "JOIN THE ROOM";
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("script load failed")); };
      document.head.appendChild(s);
    });
  }

  function enterRoom() {
    show(roomView);
    buildDecorBar();
    setSkin(board.skinFromFragment(), false);
    board.deal("self", claims.name, claims.tier === "host" ? "host" : "self");
    if ($("secToggle").checked) seatSecretary();
    if (secretary) secretary.noteEvent(claims.name + " joined the room.");

    if (BENCH) {
      $("benchStage").style.display = "flex";
      $("benchPanel").classList.remove("state-hidden");
      statusLine.textContent = "Bench mode: the board is live; the video bridge is not loaded on the bench.";
      return;
    }

    statusLine.textContent = "Ringing the room…";
    loadScript("https://" + DOMAIN + "/external_api.js").then(function () {
      if (typeof JitsiMeetExternalAPI === "undefined") {
        fail("The call plumbing loaded but didn't answer. Nothing is wrong with the room itself — the same room is open at Jitsi, and this button takes you straight into it:");
        return;
      }
      try {
        api = new JitsiMeetExternalAPI(DOMAIN, {
          roomName: ROOM,
          parentNode: $("stage"),
          width: "100%",
          height: "100%",
          userInfo: { displayName: claims.name },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinPageEnabled: true,
            disableDeepLinking: true
          },
          interfaceConfigOverwrite: {
            TILE_VIEW_MAX_COLUMNS: 5,
            MOBILE_APP_PROMO: false,
            SHOW_JITSI_WATERMARK: false
          }
        });
      } catch (e) {
        fail("The call couldn't start from this page. Nothing is wrong with the room itself — the same room is open at Jitsi, and this button takes you straight into it:");
        return;
      }
      api.addListener("videoConferenceJoined", function () {
        joined = true;
        if (failTimer) { clearTimeout(failTimer); failTimer = null; }
        statusLine.textContent = "You're in. The board above shows every seat in the room.";
      });
      api.addListener("participantJoined", function (p) {
        if (p && p.id) board.deal("jit-" + p.id, p.displayName || "Seat", "guest");
      });
      api.addListener("participantLeft", function (p) {
        if (p && p.id) board.undeal("jit-" + p.id);
      });
      api.addListener("displayNameChange", function (p) {
        /* A renamed seat renames its square: undeal/redeal keeps the plate honest. */
        if (p && p.id && board.has("jit-" + p.id)) {
          board.undeal("jit-" + p.id);
          board.deal("jit-" + p.id, p.displayName || "Seat", "guest");
        }
      });
      api.addListener("endpointTextMessageReceived", function (ev) {
        var text = ev && ev.data && ev.data.eventData && ev.data.eventData.text;
        if (text && text.indexOf("APEXDECOR:") === 0) setSkin(text.slice("APEXDECOR:".length), false);
      });
      api.addListener("videoConferenceLeft", function () { leaveRoom(); });
      failTimer = setTimeout(function () {
        if (!joined) {
          statusLine.textContent = "Still ringing — if the room doesn't open, leave and use the Jitsi button for the same room.";
        }
      }, 30000);
    }).catch(function () {
      fail("The call plumbing didn't load from this page. Nothing is wrong with the room itself — the same room is open at Jitsi, and this button takes you straight into it:");
    });
  }

  function leaveRoom() {
    joined = false;
    if (failTimer) { clearTimeout(failTimer); failTimer = null; }
    if (api) { try { api.dispose(); } catch (e) {} api = null; }
    $("stage").querySelectorAll("iframe").forEach(function (f) { f.remove(); });
    if (secretary) secretary.noteEvent(claims.name + " left the room.");
    simIds.slice().forEach(function (id) { board.undeal(id); });
    simIds = []; simIdx = 0;
    board.undeal("secretary");
    board.undeal("self");
    secretary = null;
    window.ApexSecretarySeat = null;
    show(lobbyPlate);
  }

  $("joinBtn").addEventListener("click", function () {
    $("joinBtn").disabled = true;
    $("joinBtn").textContent = "RINGING THE ROOM…";
    enterRoom();
    $("joinBtn").disabled = false;
    $("joinBtn").textContent = "JOIN THE ROOM";
  });
  $("leaveBtn").addEventListener("click", leaveRoom);
  $("retryBtn").addEventListener("click", function () { show(lobbyPlate); });

  /* ---------------- bench panel ---------------- */

  $("benchArrive").addEventListener("click", function () {
    if (simIdx >= simNames.length) return;
    var name = simNames[simIdx++];
    var id = "sim-" + name.toLowerCase();
    simIds.push(id);
    board.deal(id, name, "guest");
  });
  $("benchLeave").addEventListener("click", function () {
    var id = simIds.pop();
    if (id) { simIdx--; board.undeal(id); }
  });

  /* ---------------- info ---------------- */

  var lastPlate = gatePlate;
  $("infoBtn").addEventListener("click", function () {
    if (!infoPlate.classList.contains("state-hidden")) {
      infoPlate.classList.add("state-hidden");
      show(lastPlate === roomView ? roomView : lastPlate);
      return;
    }
    lastPlate = roomView.style.display === "flex" ? roomView
      : (!lobbyPlate.classList.contains("state-hidden") ? lobbyPlate : gatePlate);
    show(infoPlate);
  });
  $("infoClose").addEventListener("click", function () {
    show(lastPlate === roomView ? roomView : lastPlate);
  });

  /* ---------------- bench hooks + boot ---------------- */

  window.ApexApp = {
    board: board,
    bench: BENCH,
    getClaims: function () { return claims; },
    getSecretary: function () { return secretary; },
    setSkin: setSkin
  };

  var bootToken = window.ApexGate.extractToken();
  if (bootToken) runGate(bootToken);
  else {
    gateReason.textContent = window.ApexGate.reasonText("none");
    show(gatePlate);
  }
})();
