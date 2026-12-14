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

// ---- Meta Pixel ----
!function (f, b, e, v, n, t, s) {
  if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
  if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
  t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
}(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
fbq("init", PIXEL_ID);
// PageView only on the home page. Product pages send ViewContent instead (product.js).
var IS_HOME = location.pathname === "/" || location.pathname === "/index.html";
if (IS_HOME) fbq("track", "PageView");

function eventId() {
  return "ri_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
}
// Browser Pixel + server copy with the same event id → Meta counts it once.
function sendEvent(name, data) {
  var id = eventId();
  try { fbq("track", name, data, { eventID: id }); } catch (e) { /* blocked */ }
  try {
    var body = JSON.stringify({ event: name, id: id, url: location.href, data: data });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" })))) {
      fetch("/api/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
    }
  } catch (e) { /* never block the visitor */ }
}
function trackContact(method, name) {
  sendEvent("Contact", { content_name: name || "General enquiry", content_category: "furniture", method: method });
}
// Every WhatsApp / call link on the page, including ones added later.
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("a[href]");
  if (!a) return;
  var href = a.getAttribute("href") || "";
  if (href.indexOf("https://wa.me/") === 0) trackContact("whatsapp", a.getAttribute("data-product") || "General enquiry");
  else if (href.indexOf("tel:") === 0) trackContact("call", a.getAttribute("data-product") || "Phone call");
}, true);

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
