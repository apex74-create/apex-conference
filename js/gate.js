/*
 * Apex Conference — the gate.
 * Portable signed-token admission, the Ember CB pattern: the seat carries a
 * signed token in the link fragment (#t=...); the door checks the signature
 * against the host's PUBLIC key (js/gate-config.js) and admits at the tier
 * the token names. No accounts, no passwords, no self-signup.
 *
 * Every outcome is a plain state, never a hang:
 *   { ok:true,  claims:{name,tier,exp} }
 *   { ok:false, reason:"none" | "malformed" | "signature" | "expired" | "room" }
 */
(function () {
  "use strict";

  function b64urlToBytes(s) {
    s = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function extractToken() {
    var frag = window.location.hash || "";
    var m = frag.match(/[#&]t=([^&]+)/);
    if (m) return decodeURIComponent(m[1]);
    return null;
  }

  /* A guest may paste a whole link or a bare token into the gate form. */
  function tokenFromText(text) {
    if (!text) return null;
    var m = String(text).match(/[#&]t=([^&\s]+)/);
    if (m) return decodeURIComponent(m[1]);
    var bare = String(text).trim();
    if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(bare)) return bare;
    return null;
  }

  function verifyToken(token) {
    if (!token) return Promise.resolve({ ok: false, reason: "none" });
    var parts = String(token).split(".");
    if (parts.length !== 2) return Promise.resolve({ ok: false, reason: "malformed" });
    var payloadBytes, claims;
    try {
      payloadBytes = b64urlToBytes(parts[0]);
      claims = JSON.parse(new TextDecoder().decode(payloadBytes));
    } catch (e) {
      return Promise.resolve({ ok: false, reason: "malformed" });
    }
    var cfg = window.APEX_GATE_CONFIG;
    if (!cfg || !cfg.publicKeyJwk) return Promise.resolve({ ok: false, reason: "malformed" });
    return crypto.subtle
      .importKey("jwk", cfg.publicKeyJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])
      .then(function (key) {
        return crypto.subtle.verify(
          { name: "ECDSA", hash: "SHA-256" },
          key,
          b64urlToBytes(parts[1]),
          new TextEncoder().encode(parts[0])
        );
      })
      .then(function (valid) {
        if (!valid) return { ok: false, reason: "signature" };
        if (claims.room !== cfg.room) return { ok: false, reason: "room" };
        if (!claims.exp || Math.floor(Date.now() / 1000) > claims.exp) {
          return { ok: false, reason: "expired", claims: claims };
        }
        return { ok: true, claims: claims };
      })
      .catch(function () {
        return { ok: false, reason: "signature" };
      });
  }

  var REASONS = {
    none: "No seat link was found. This room is closed: seats enter by a signed Apex link from the host. If the host sent you a link, open that link — or paste it below.",
    malformed: "That link doesn't read as an Apex seat link. Check that the whole link came across — or paste the full link below and try again.",
    signature: "That link's signature doesn't check out. Seat links are signed by the host and can't be edited or forwarded into a different seat. Ask the host for your own link.",
    expired: "That seat link has expired. Links carry an expiry so old links don't stay live forever. Ask the host for a fresh one.",
    room: "That link is signed for a different room. It won't open this one — ask the host for a link to this room."
  };

  window.ApexGate = {
    extractToken: extractToken,
    tokenFromText: tokenFromText,
    verifyToken: verifyToken,
    reasonText: function (r) { return REASONS[r] || REASONS.malformed; }
  };
})();
