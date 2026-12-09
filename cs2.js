/* Project pages: hero render cycle, step galleries, zoom viewer. */
(function () {
  if (document.querySelector("base[data-ed]")) return;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* hero: fade through final renders */
  document.querySelectorAll(".p2-hero").forEach(function (h) {
    var imgs = h.querySelectorAll(".slides img"), dots = h.querySelectorAll(".dots button"), i = 0, t;
    function go(n) { i = (n + imgs.length) % imgs.length; imgs.forEach(function (im, k) { im.classList.toggle("on", k === i); }); dots.forEach(function (d, k) { d.classList.toggle("on", k === i); }); }
    function tick() { clearTimeout(t); if (!reduce && imgs.length > 1) t = setTimeout(function () { go(i + 1); tick(); }, 5000); }
    dots.forEach(function (d, k) { d.addEventListener("click", function () { go(k); tick(); }); });
    go(0); tick();
  });

  /* zoom viewer */
  var zv, zimg, ztop, zpct, list = [], at = 0, scale = 1, tx = 0, ty = 0;
  function build() {
    zv = document.createElement("div"); zv.className = "zv"; zv.setAttribute("role", "dialog"); zv.setAttribute("aria-modal", "true"); zv.setAttribute("aria-label", "Image viewer");
    zv.innerHTML = '<div class="top"></div><button class="x" aria-label="Close">&times;</button><button class="nav p" aria-label="Previous image">&#8249;</button><div class="stage"><img alt=""></div><button class="nav n" aria-label="Next image">&#8250;</button>' +
      '<div class="ctl"><button data-z="-1">&minus; Zoom out</button><span class="pct">100%</span><button data-z="1">+ Zoom in</button><button data-z="0">Reset</button><button class="fs">&#x26F6; Full screen</button></div>';
    document.body.appendChild(zv);
    zimg = zv.querySelector("img"); ztop = zv.querySelector(".top"); zpct = zv.querySelector(".pct");
    zv.querySelector(".x").onclick = close;
    zv.querySelector(".p").onclick = function () { show(at - 1); };
    zv.querySelector(".n").onclick = function () { show(at + 1); };
    zv.querySelectorAll("[data-z]").forEach(function (b) { b.onclick = function () { var z = +b.dataset.z; if (!z) reset(); else zoom(z > 0 ? 1.4 : 1 / 1.4); }; });
    zv.querySelector(".fs").onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else if (zv.requestFullscreen) zv.requestFullscreen(); };
    var st = zv.querySelector(".stage");
    st.addEventListener("click", function (e) { if (e.target === st) close(); });
    st.addEventListener("wheel", function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
    var drag = null;
    zimg.addEventListener("pointerdown", function (e) { if (scale <= 1) return; drag = { x: e.clientX - tx, y: e.clientY - ty }; zimg.classList.add("drag"); zimg.setPointerCapture(e.pointerId); });
    zimg.addEventListener("pointermove", function (e) { if (!drag) return; tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); });
    zimg.addEventListener("pointerup", function () { drag = null; zimg.classList.remove("drag"); });
    zimg.addEventListener("dblclick", function () { if (scale > 1) reset(); else zoom(2); });
    document.addEventListener("keydown", function (e) {
      if (!zv.classList.contains("open")) return;
      if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") show(at - 1); else if (e.key === "ArrowRight") show(at + 1);
      else if (e.key === "+" || e.key === "=") zoom(1.4); else if (e.key === "-") zoom(1 / 1.4);
    });
  }
  function apply() { zimg.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + scale + ")"; zpct.textContent = Math.round(scale * 100) + "%"; }
  function zoom(f) { scale = Math.min(6, Math.max(1, scale * f)); if (scale === 1) { tx = ty = 0; } apply(); }
  function reset() { scale = 1; tx = ty = 0; apply(); }
  function show(n) { at = (n + list.length) % list.length; var it = list[at]; zimg.src = it.src; zimg.alt = it.alt || ""; ztop.textContent = (it.cap ? it.cap + " · " : "") + (at + 1) + " of " + list.length; reset(); }
  function open(items, n) { if (!zv) build(); list = items; zv.classList.toggle("single", items.length < 2); zv.classList.add("open"); document.documentElement.classList.add("zv-lock"); show(n); zv.querySelector(".x").focus(); }
  function close() { zv.classList.remove("open"); document.documentElement.classList.remove("zv-lock"); if (document.fullscreenElement) document.exitFullscreen(); }

  /* single zoomable images */
  document.querySelectorAll(".p2 .zwrap img").forEach(function (im) {
    im.addEventListener("click", function () { open([{ src: im.dataset.full || im.currentSrc || im.src, alt: im.alt, cap: im.dataset.cap || "" }], 0); });
  });

  /* step galleries: data-items = JSON list of {s, c} ; optional data-pair = [a,b,labelA,labelB] */
  document.querySelectorAll(".gal").forEach(function (g) {
    var items = JSON.parse(g.dataset.items), pair = g.dataset.pair ? JSON.parse(g.dataset.pair) : null;
    var main = g.querySelector(".main"), count = g.querySelector(".count"), cap = g.querySelector(".cap"), thumbs = g.querySelectorAll(".th button");
    var cur = 0, t, hover = false;
    // viewer list: pair images first, then the rest (no repeats)
    var vlist = [], seen = {};
    function add(s, c) { if (seen[s]) return; seen[s] = 1; vlist.push({ src: s, cap: c }); }
    if (pair) { add(pair[0], pair[2]); add(pair[1], pair[3]); }
    items.forEach(function (it) { add(it.s, it.c); });
    var slides = pair ? [{ pair: pair }].concat(items.slice(1)) : items;
    function render() {
      var s = slides[cur], html;
      if (s.pair) html = '<div class="two"><div style="flex:' + g.dataset.ra + ' 1 0"><span class="tag">' + s.pair[2] + '</span><img src="' + s.pair[0] + '" alt="' + s.pair[2] + '" data-v="' + s.pair[0] + '"></div><div style="flex:' + g.dataset.rb + ' 1 0"><span class="tag after">' + s.pair[3] + '</span><img src="' + s.pair[1] + '" alt="' + s.pair[3] + '" data-v="' + s.pair[1] + '"></div></div>';
      else html = '<img class="one" src="' + s.s + '" alt="' + (s.c || "") + '" data-v="' + s.s + '">';
      main.querySelector(".slot").innerHTML = html;
      main.classList.toggle("pair", !!s.pair);
      if (count) count.textContent = (cur + 1) + " / " + slides.length;
      if (cap) cap.textContent = s.pair ? s.pair[2] + " vs " + s.pair[3] : (s.c || "");
      thumbs.forEach(function (b, k) { b.classList.toggle("on", k === cur); });
    }
    function go(n) { cur = (n + slides.length) % slides.length; render(); }
    function tick() { clearTimeout(t); if (!reduce && !hover && slides.length > 1 && !document.hidden && !(zv && zv.classList.contains("open"))) t = setTimeout(function () { go(cur + 1); tick(); }, 5000); }
    thumbs.forEach(function (b, k) { b.addEventListener("click", function () { go(k); tick(); }); });
    var p = g.querySelector(".prev"), nx = g.querySelector(".next");
    if (p) p.addEventListener("click", function (e) { e.stopPropagation(); go(cur - 1); tick(); });
    if (nx) nx.addEventListener("click", function (e) { e.stopPropagation(); go(cur + 1); tick(); });
    main.addEventListener("click", function (e) {
      var im = e.target.closest("img"); var src = im ? im.dataset.v : null;
      var idx = 0; vlist.forEach(function (v, k) { if (v.src === src) idx = k; });
      open(vlist, idx);
    });
    g.addEventListener("mouseenter", function () { hover = true; clearTimeout(t); });
    g.addEventListener("mouseleave", function () { hover = false; tick(); });
    document.addEventListener("visibilitychange", tick);
    render(); tick();
  });
})();
