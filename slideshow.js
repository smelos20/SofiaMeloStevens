/* Slideshows + full-screen image viewer.
   Markup stays simple so the site editor can edit it: <div class="slideshow"> with <img> or <figure> children.
   This script only runs on the live site, never inside the editor. */
(function () {
  if (document.querySelector("base[data-ed]")) return; // inside the editor: leave the plain images editable

  /* ---------- email links: copy the address so they work without an email app ---------- */
  var toast;
  function showToast(msg) {
    if (!toast) { toast = document.createElement("div"); toast.className = "toast"; toast.setAttribute("role", "status"); document.body.appendChild(toast); }
    toast.textContent = msg; toast.classList.add("show");
    clearTimeout(showToast.t); showToast.t = setTimeout(function () { toast.classList.remove("show"); }, 4000);
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    var ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove(); return Promise.resolve();
  }
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (a) {
    a.addEventListener("click", function () {
      var email = a.getAttribute("href").slice(7).split("?")[0];
      copyText(email).then(function () { showToast("Email copied: " + email); }, function () { showToast("My email: " + email); });
      // the mailto link still opens an email app for people who have one
    });
  });

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DELAY = 3000;

  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; }
  function imgOf(item) { return item.tagName === "IMG" ? item : item.querySelector("img"); }
  function capOf(item) { var c = item.querySelector && item.querySelector("figcaption"); return c ? c.textContent : ""; }

  /* ---------- full-screen viewer ---------- */
  var box, boxImg, boxCap, boxCount, list = [], at = 0, lastFocus = null;
  function buildBox() {
    box = el("div", "lb");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Image viewer");
    box.innerHTML =
      '<button class="lb-close" aria-label="Close">&times;</button>' +
      '<button class="lb-nav lb-prev" aria-label="Previous image">&#8249;</button>' +
      '<figure class="lb-fig"><img alt=""><figcaption></figcaption></figure>' +
      '<button class="lb-nav lb-next" aria-label="Next image">&#8250;</button>' +
      '<div class="lb-count"></div>';
    document.body.appendChild(box);
    boxImg = box.querySelector("img"); boxCap = box.querySelector("figcaption"); boxCount = box.querySelector(".lb-count");
    box.querySelector(".lb-close").onclick = closeBox;
    box.querySelector(".lb-prev").onclick = function (e) { e.stopPropagation(); showBox(at - 1); };
    box.querySelector(".lb-next").onclick = function (e) { e.stopPropagation(); showBox(at + 1); };
    box.addEventListener("click", function (e) { if (e.target === box || e.target.classList.contains("lb-fig")) closeBox(); });
    document.addEventListener("keydown", function (e) {
      if (!box.classList.contains("open")) return;
      if (e.key === "Escape") closeBox();
      else if (e.key === "ArrowLeft") showBox(at - 1);
      else if (e.key === "ArrowRight") showBox(at + 1);
    });
    swipe(box, function () { showBox(at + 1); }, function () { showBox(at - 1); });
  }
  function showBox(i) {
    at = (i + list.length) % list.length;
    var it = list[at];
    boxImg.src = it.src; boxImg.alt = it.alt;
    boxCap.textContent = it.cap || it.alt || "";
    boxCount.textContent = list.length > 1 ? (at + 1) + " / " + list.length : "";
    box.classList.toggle("single", list.length < 2);
  }
  function openBox(items, i) {
    if (!box) buildBox();
    list = items; lastFocus = document.activeElement;
    showBox(i);
    box.classList.add("open"); document.documentElement.classList.add("lb-lock");
    box.querySelector(".lb-close").focus();
    document.dispatchEvent(new Event("lb-open"));
  }
  function closeBox() {
    box.classList.remove("open"); document.documentElement.classList.remove("lb-lock");
    if (lastFocus) lastFocus.focus();
    document.dispatchEvent(new Event("lb-close"));
  }
  function swipe(node, next, prev) {
    var x0 = null;
    node.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    node.addEventListener("touchend", function (e) {
      if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    });
  }

  /* ---------- slideshows ---------- */
  document.querySelectorAll(".slideshow").forEach(function (ss) {
    var items = [].slice.call(ss.children).filter(function (c) { return imgOf(c); });
    if (!items.length) return;
    var data = items.map(function (c) { var i = imgOf(c); return { src: i.currentSrc || i.src, alt: i.alt, cap: capOf(c) }; });

    var stage = el("div", "ss-stage");
    stage.setAttribute("tabindex", "0");
    stage.setAttribute("role", "button");
    stage.setAttribute("aria-label", "Open image full screen");
    items.forEach(function (c) { var i = imgOf(c); i.loading = "eager"; i.removeAttribute("style"); stage.appendChild(i); });
    var cap = el("p", "ss-cap");
    var prev = el("button", "ss-nav ss-prev", "&#8249;"); prev.setAttribute("aria-label", "Previous image");
    var next = el("button", "ss-nav ss-next", "&#8250;"); next.setAttribute("aria-label", "Next image");
    var count = el("span", "ss-count");
    var full = el("button", "ss-full", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>');
    full.setAttribute("aria-label", "View full screen");
    stage.appendChild(prev); stage.appendChild(next); stage.appendChild(count); stage.appendChild(full);

    var thumbs = el("div", "ss-thumbs");
    data.forEach(function (d, n) {
      var b = el("button", "ss-thumb"); b.setAttribute("aria-label", "Show image " + (n + 1));
      var t = new Image(); t.src = d.src; t.alt = ""; t.loading = "lazy"; b.appendChild(t);
      b.onclick = function () { go(n); stopAuto(); };
      thumbs.appendChild(b);
    });

    ss.innerHTML = "";
    ss.appendChild(stage);
    ss.appendChild(cap);
    if (data.length > 1) ss.appendChild(thumbs); else { prev.remove(); next.remove(); count.remove(); }
    ss.classList.add("ss-on");

    var cur = 0, timer = null, hovering = false, stopped = reduce, onScreen = false, lbOpen = false;
    var imgs = stage.querySelectorAll("img"), tbs = thumbs.querySelectorAll(".ss-thumb");
    function go(n) {
      cur = (n + data.length) % data.length;
      imgs.forEach(function (im, k) { im.classList.toggle("on", k === cur); });
      tbs.forEach(function (tb, k) { tb.classList.toggle("on", k === cur); if (k === cur && thumbs.scrollWidth > thumbs.clientWidth) thumbs.scrollTo({ left: tb.offsetLeft - thumbs.clientWidth / 2 + tb.clientWidth / 2, behavior: "smooth" }); });
      cap.textContent = data[cur].cap || "";
      cap.hidden = !data[cur].cap;
      count.textContent = (cur + 1) + " / " + data.length;
    }
    function tick() { clearTimeout(timer); if (!stopped && !hovering && onScreen && !lbOpen && !document.hidden && data.length > 1) timer = setTimeout(function () { go(cur + 1); tick(); }, DELAY); }
    function stopAuto() { stopped = true; clearTimeout(timer); }
    prev.onclick = function (e) { e.stopPropagation(); go(cur - 1); stopAuto(); };
    next.onclick = function (e) { e.stopPropagation(); go(cur + 1); stopAuto(); };
    full.onclick = function (e) { e.stopPropagation(); openBox(data, cur); };
    stage.addEventListener("click", function () { openBox(data, cur); });
    stage.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openBox(data, cur); }
      if (e.key === "ArrowRight") { go(cur + 1); stopAuto(); }
      if (e.key === "ArrowLeft") { go(cur - 1); stopAuto(); }
    });
    ss.addEventListener("mouseenter", function () { hovering = true; clearTimeout(timer); });
    ss.addEventListener("mouseleave", function () { hovering = false; tick(); });
    ss.addEventListener("focusin", function () { hovering = true; clearTimeout(timer); });
    ss.addEventListener("focusout", function () { hovering = false; tick(); });
    swipe(stage, function () { go(cur + 1); stopAuto(); }, function () { go(cur - 1); stopAuto(); });
    document.addEventListener("visibilitychange", tick);
    document.addEventListener("lb-open", function () { lbOpen = true; clearTimeout(timer); });
    document.addEventListener("lb-close", function () { lbOpen = false; tick(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; tick(); }, { threshold: 0.4 }).observe(ss);
    else onScreen = true;
    go(0); tick();
  });

  /* ---------- every other content image opens full screen too ---------- */
  var main = document.querySelector("main");
  if (!main || main.classList.contains("flush")) return; // not on the home page cards
  document.querySelectorAll("main .gallery, main .showcase").forEach(function (g) {
    var imgs = [].slice.call(g.querySelectorAll("img"));
    imgs.forEach(function (im, n) {
      im.classList.add("zoomable");
      im.addEventListener("click", function () {
        openBox(imgs.map(function (i) { return { src: i.currentSrc || i.src, alt: i.alt, cap: capOf(i.closest("figure") || i) }; }), n);
      });
    });
  });
  document.querySelectorAll("main img").forEach(function (im) {
    if (im.classList.contains("zoomable") || im.closest(".slideshow") || im.closest("a")) return;
    im.classList.add("zoomable");
    im.addEventListener("click", function () { openBox([{ src: im.currentSrc || im.src, alt: im.alt, cap: capOf(im.closest("figure") || im) }], 0); });
  });
})();
