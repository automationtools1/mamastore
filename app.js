// Radhey Interior — sofa catalogue. Edit the list below to change products.
var WHATSAPP = "918930755515";

var SOFAS = [
  { name: "Bottle Green L-Shape Sofa with Armchair", cat: "l", photos: ["07", "49"], text: "Bottle green velvet corner sofa with a matching armchair, studded centre table, two puffs and gold metal legs." },
  { name: "Charcoal L-Shape Sofa with Tufted Ottoman Table", cat: "l", photos: ["08", "50"], text: "Charcoal velvet corner sofa with diamond-quilted arms, gold trim and a crystal-button tufted ottoman table." },
  { name: "Grey L-Shape Sofa with Marble-Top Table", cat: "l", photos: ["09", "47"], text: "Grey velvet corner sofa with curved light-grey arms, a white marble-top centre table and two puffs." },
  { name: "Teal L-Shape Sofa with Tufted Ottoman Table", cat: "l", photos: ["10", "46", "39"], text: "Teal velvet corner sofa with channel-stitched seats, quilted cushions and a tufted ottoman table with puffs." },
  { name: "Charcoal L-Shape Sofa with Marble Ottoman", cat: "l", photos: ["11", "48"], text: "Charcoal velvet corner sofa with striped side panels, a marble-top ottoman table and two puffs." },
  { name: "Grey L-Shape Sofa with White Tufted Table", cat: "l", photos: ["15", "45"], text: "Grey velvet corner sofa with gold-button cushions, a white tufted centre table and quilted puffs." },
  { name: "Black Leatherette L-Shape Sofa with Diamond Table", cat: "leather", photos: ["14", "42"], text: "Black leatherette corner sofa with diamond-stitched arms, gold accents and a matching quilted centre table." },
  { name: "Black Leatherette L-Shape Sofa with Star Table", cat: "leather", photos: ["16", "40"], text: "Black leatherette corner sofa with a channel-stitched back and a star-pattern ottoman table with puffs." },
  { name: "Beige & Brown 3+2+1 Sofa Set", cat: "set", photos: ["12", "13", "43", "44"], text: "Classic 3+2+1 sofa set in cream with brown seats and cushions, with a glossy black centre table." },
  { name: "Mauve 3-Seater Sofa", cat: "set", photos: ["37", "41"], text: "Mauve and brown 3-seater sofa with V-stitched cushions." }
];
var CAT_LABEL = { l: "L-shape sofa", leather: "Leatherette sofa", set: "Sofa set" };

function waLink(msg) {
  return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg);
}
function enquiry(s) {
  return "Hi Radhey Interior, I'm interested in the \"" + s.name + "\". Please share the price and delivery time.";
}

// Every generic WhatsApp button on the page.
document.querySelectorAll("[data-wa]").forEach(function (a) {
  a.href = waLink(a.getAttribute("data-wa"));
  a.target = "_blank";
  a.rel = "noopener";
});
document.getElementById("yr").textContent = new Date().getFullYear();

// Product grid
var grid = document.getElementById("grid");
function render(filter) {
  grid.innerHTML = "";
  SOFAS.forEach(function (s, i) {
    if (filter !== "all" && s.cat !== filter) return;
    var card = document.createElement("article");
    card.className = "card";
    card.innerHTML =
      '<button class="card-img" type="button" aria-label="See all photos of ' + s.name + '">' +
        '<img src="images/sofa-' + s.photos[0] + '-card.webp" alt="' + s.name + '" width="720" height="540" loading="lazy">' +
        '<span class="badge">' + s.photos.length + " photos</span>" +
      "</button>" +
      '<div class="card-body">' +
        '<span class="card-cat">' + CAT_LABEL[s.cat] + "</span>" +
        "<h3>" + s.name + "</h3>" +
        "<p>" + s.text + "</p>" +
        '<span class="price">Price on request · made to your size</span>' +
        '<a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="' + waLink(enquiry(s)) + '">Enquire on WhatsApp</a>' +
      "</div>";
    card.querySelector(".card-img").addEventListener("click", function () { openViewer(i, 0); });
    grid.appendChild(card);
  });
}
render("all");

document.querySelectorAll(".filters button").forEach(function (b) {
  b.addEventListener("click", function () {
    document.querySelectorAll(".filters button").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); });
    render(b.getAttribute("data-f"));
  });
});

// Photo viewer
var viewer = document.getElementById("viewer");
var vImg = document.getElementById("v-img");
var cur = { s: 0, p: 0 };
function show() {
  var s = SOFAS[cur.s];
  vImg.src = "images/sofa-" + s.photos[cur.p] + ".webp";
  vImg.alt = s.name + " — photo " + (cur.p + 1);
  document.getElementById("v-title").textContent = s.name;
  document.getElementById("v-count").textContent = "Photo " + (cur.p + 1) + " of " + s.photos.length;
  document.getElementById("v-wa").href = waLink(enquiry(s));
  document.querySelectorAll(".v-nav").forEach(function (n) { n.hidden = s.photos.length < 2; });
}
function openViewer(s, p) {
  cur = { s: s, p: p };
  show();
  if (viewer.showModal) viewer.showModal(); else viewer.setAttribute("open", "");
}
function step(d) {
  var n = SOFAS[cur.s].photos.length;
  cur.p = (cur.p + d + n) % n;
  show();
}
document.querySelector(".v-prev").addEventListener("click", function () { step(-1); });
document.querySelector(".v-next").addEventListener("click", function () { step(1); });
document.querySelector(".v-close").addEventListener("click", function () { viewer.close(); });
viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
document.addEventListener("keydown", function (e) {
  if (!viewer.open) return;
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});
document.getElementById("v-wa").target = "_blank";
