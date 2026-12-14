// Shared on every page: WhatsApp links, Meta Pixel + Conversions API, floating button.
// The CAPI access token lives ONLY on the server (/etc/radheyinterior/site.env).
var WHATSAPP = "918930755515";
var PIXEL_ID = "794125690127984";
var CAT_LABEL = { l: "L-shape sofa", leather: "Leatherette sofa", set: "Sofa set" };

function waLink(msg) {
  return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg);
}
function enquiry(p) {
  return "Hi Radhey Interior, I'm interested in the \"" + p.name + "\" (" + location.origin + "/sofas/" + p.slug + "/). Please share the price.";
}

// ---- Visitor identity for Event Match Quality ---------------------------------
// The site has no login or form, so what we can match on is: a stable anonymous
// visitor id (external_id, SHA-256), Meta's _fbp / _fbc cookies (fbclid from ads),
// and — added by the server — IP address and user agent.
function sha256(ascii) { // small synchronous SHA-256 (hex)
  function r(v, a) { return (v >>> a) | (v << (32 - a)); }
  var mp = Math.pow, max = mp(2, 32), res = "", words = [], len = ascii.length * 8, i, j;
  var hash = sha256.h = sha256.h || [], k = sha256.k = sha256.k || [], pl = k.length, comp = {};
  for (var c = 2; pl < 64; c++) { if (!comp[c]) { for (i = 0; i < 313; i += c) comp[i] = c; hash[pl] = (mp(c, .5) * max) | 0; k[pl++] = (mp(c, 1 / 3) * max) | 0; } }
  hash = hash.slice(0, 8); ascii += "\x80";
  while (ascii.length % 64 - 56) ascii += "\x00";
  for (i = 0; i < ascii.length; i++) { j = ascii.charCodeAt(i); words[i >> 2] |= j << ((3 - i) % 4) * 8; }
  words[words.length] = ((len / max) | 0); words[words.length] = len;
  for (j = 0; j < words.length;) {
    var w = words.slice(j, j += 16), old = hash; hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
      var t1 = hash[7] + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
        (w[i] = i < 16 ? w[i] : (w[i - 16] + (r(w15, 7) ^ r(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (r(w2, 17) ^ r(w2, 19) ^ (w2 >>> 10))) | 0);
      var t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(t1 + t2) | 0].concat(hash); hash[4] = (hash[4] + t1) | 0;
    }
    for (i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
  }
  for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { var b = (hash[i] >> (j * 8)) & 255; res += (b < 16 ? 0 : "") + b.toString(16); }
  return res;
}
function getCookie(n) { var m = document.cookie.match(new RegExp("(?:^|;\\s*)" + n + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : ""; }
function setCookie(n, v, days) { document.cookie = n + "=" + encodeURIComponent(v) + ";path=/;max-age=" + days * 86400 + ";SameSite=Lax" + (location.protocol === "https:" ? ";Secure" : ""); }
var VISITOR = getCookie("ri_vid");
if (!VISITOR) { VISITOR = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); }
setCookie("ri_vid", VISITOR, 730);
var EXTERNAL_ID = sha256(VISITOR);
// Coming from a Meta ad: keep the click id as _fbc (Meta's own format) for 90 days.
(function () {
  var fbclid = new URLSearchParams(location.search).get("fbclid");
  if (fbclid && getCookie("_fbc").split(".").pop() !== fbclid) setCookie("_fbc", "fb.1." + Date.now() + "." + fbclid, 90);
})();

// ---- Meta Pixel ----
!function (f, b, e, v, n, t, s) {
  if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
  if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
  t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
}(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
// No automatic events (SubscribedButtonClick etc.) — we send exactly the events we mean.
fbq("set", "autoConfig", false, PIXEL_ID);
fbq("init", PIXEL_ID, { external_id: EXTERNAL_ID });
// PageView only on the home page. Product pages send ViewContent instead (product.js).
var IS_HOME = location.pathname === "/" || location.pathname === "/index.html";
if (IS_HOME) fbq("track", "PageView");

function eventId() {
  return "ri_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}
// Browser Pixel + server copy with the same event name + id → Meta counts it once.
function sendEvent(name, data, fixedId, serverOnly) {
  var id = fixedId || eventId();
  var STANDARD = { Contact: 1, ViewContent: 1, Lead: 1, PageView: 1 };
  if (!serverOnly) { try { fbq(STANDARD[name] ? "track" : "trackCustom", name, data, { eventID: id }); } catch (e) { /* blocked */ } }
  try {
    var body = JSON.stringify({
      event: name, id: id, url: location.href, data: data,
      user: { external_id: EXTERNAL_ID, fbp: getCookie("_fbp"), fbc: getCookie("_fbc") },
    });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" })))) {
      fetch("/api/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
    }
  } catch (e) { /* never block the visitor */ }
}
// Every visit is noted on our server (not sent to Meta) so a visitor who never
// calls or WhatsApps within 8 hours can be reported as a JunkLead later.
setTimeout(function () { sendEvent("Visit", {}, null, true); }, 2500); // after Meta sets _fbp

function today() { var d = new Date(); return d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2); }
// One Contact per button per 2 seconds — a double tap must not count twice.
var lastContact = {};
function trackContact(method, name) {
  var key = method + "|" + name, now = Date.now();
  if (lastContact[key] && now - lastContact[key] < 2000) return;
  lastContact[key] = now;
  sendEvent("Contact", { content_name: name || "General enquiry", content_category: "furniture", method: method });
  // QualifiedLead (custom event) — optimise ads on it via a Custom Conversion.
  // Same event id from browser and server (and for repeat clicks) → counted once.
  // Once per visitor per day for EACH of Call and WhatsApp.
  var day = today(), seen = "", slot = "ri_lead_" + method;
  try { seen = localStorage.getItem(slot) || ""; } catch (e) { /* storage blocked */ }
  if (seen !== day) {
    try { localStorage.setItem(slot, day); } catch (e) { /* storage blocked */ }
    sendEvent("QualifiedLead", { content_name: name || "General enquiry", content_category: "furniture", lead_type: "qualified", method: method },
      "lead_" + method + "_" + EXTERNAL_ID.slice(0, 20) + "_" + day);
  }
}
// Every WhatsApp / call link on the page, including ones added later.
if (!window.__riClicks) {
  window.__riClicks = true;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (href.indexOf("https://wa.me/") === 0) trackContact("whatsapp", a.getAttribute("data-product") || "General enquiry");
    else if (href.indexOf("tel:") === 0) trackContact("call", a.getAttribute("data-product") || "Phone call");
  }, true);
}

// Generic WhatsApp buttons: <a data-wa="message">
document.querySelectorAll("[data-wa]").forEach(function (a) {
  a.href = waLink(a.getAttribute("data-wa"));
  a.target = "_blank";
  a.rel = "noopener";
});
var yr = document.getElementById("yr");
if (yr) yr.textContent = new Date().getFullYear();

// Floating WhatsApp button: only after the first screen (which has its own buttons).
var floatWa = document.querySelector(".float-wa");
if (floatWa) {
  var toggleFloat = function () { floatWa.classList.toggle("show", window.scrollY > 520); };
  window.addEventListener("scroll", toggleFloat, { passive: true });
  toggleFloat();
}
