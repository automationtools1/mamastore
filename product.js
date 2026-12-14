// Product page: photo gallery (thumbnails, swipe, full-screen viewer) + ViewContent.
(function () {
  var page = document.querySelector("[data-product-page]");
  if (!page) return;
  var name = page.getAttribute("data-name");
  var main = document.getElementById("g-main");
  var track = document.getElementById("g-track");
  var slides = track ? Array.prototype.slice.call(track.children) : [];
  var thumbs = Array.prototype.slice.call(document.querySelectorAll(".g-thumb"));
  var counter = document.getElementById("g-count");
  var cur = 0;

  function go(i, smooth) {
    cur = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[cur].offsetLeft, behavior: smooth === false ? "auto" : "smooth" });
    update();
  }
  function update() {
    thumbs.forEach(function (t, k) { t.setAttribute("aria-current", k === cur ? "true" : "false"); });
    if (counter) counter.textContent = (cur + 1) + " / " + slides.length;
  }
  thumbs.forEach(function (t, k) { t.addEventListener("click", function () { go(k); }); });
  var prev = document.querySelector(".g-prev"), next = document.querySelector(".g-next");
  if (prev) prev.addEventListener("click", function () { go(cur - 1); });
  if (next) next.addEventListener("click", function () { go(cur + 1); });
  // Swiping on a phone moves the track; keep thumbnails / counter in step.
  var t;
  if (track) track.addEventListener("scroll", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      var i = Math.round(track.scrollLeft / track.clientWidth);
      if (i !== cur) { cur = i; update(); }
    }, 80);
  }, { passive: true });
  update();

  // Full-screen viewer
  var viewer = document.getElementById("viewer");
  var vImg = document.getElementById("v-img");
  var vCount = document.getElementById("v-count");
  // Show what is already loaded at once, swap in the full-size photo when it arrives.
  function show() {
    var img = slides[cur].querySelector("img");
    var full = img.getAttribute("data-full") || img.src;
    vImg.src = img.currentSrc || img.getAttribute("data-small") || full;
    vImg.alt = img.alt;
    // Phones: the medium photo already fills the screen — skip the big download.
    if (window.innerWidth * (window.devicePixelRatio || 1) > 1100) {
      var want = cur, hi = new Image();
      hi.onload = function () { if (want === cur && viewer.open) vImg.src = full; };
      hi.src = full;
    }
    vCount.textContent = "Photo " + (cur + 1) + " of " + slides.length;
  }
  slides.forEach(function (s, k) {
    s.addEventListener("click", function () {
      cur = k; show();
      if (viewer.showModal) viewer.showModal(); else viewer.setAttribute("open", "");
    });
  });
  function step(d) { cur = (cur + d + slides.length) % slides.length; show(); go(cur, false); }
  document.querySelector(".v-prev").addEventListener("click", function () { step(-1); });
  document.querySelector(".v-next").addEventListener("click", function () { step(1); });
  document.querySelector(".v-close").addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
  document.addEventListener("keydown", function (e) {
    if (viewer.open) { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); return; }
    if (e.key === "ArrowRight") go(cur + 1);
    if (e.key === "ArrowLeft") go(cur - 1);
  });
  if (slides.length < 2) document.querySelectorAll(".g-nav, .v-nav").forEach(function (n) { n.hidden = true; });

  if (typeof sendEvent === "function") sendEvent("ViewContent", { content_name: name, content_category: "furniture" });
})();
