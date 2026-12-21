"use strict";
/* gp-fit.js v7 — escala TODO el contenido de .page y lo centra usando el
   bounding box REAL (incluye desbordes negativos arriba/izquierda del overlay).
   v6 ademas detecta overlays cuyo contenido no entra en su caja (flex centrado
   que recorta titulo arriba y boton abajo) y aplica modo compacto antes de
   medir, porque transform:scale NO cambia el layout y el recorte persiste. */
(function () {
  window.__gpFit = true;
  function ensureCompactCss() {
    if (document.getElementById("gp-compact-css")) return;
    var st = document.createElement("style");
    st.id = "gp-compact-css";
    st.textContent =
      ".gp-compact .overlay{padding:10px!important}" +
      ".gp-compact .overlay h1{font-size:1.35rem!important;margin-bottom:4px!important}" +
      ".gp-compact .overlay h2{font-size:1.25rem!important;margin-bottom:8px!important}" +
      ".gp-compact .overlay .tagline{font-size:.82rem!important;margin-bottom:6px!important;line-height:1.2!important}" +
      ".gp-compact .overlay .tutorial{padding:6px 8px!important;margin-bottom:8px!important;border-radius:12px!important}" +
      ".gp-compact .overlay .t-item{font-size:.76rem!important;margin:2px 0!important;padding-bottom:2px!important}" +
      ".gp-compact .overlay .btn-play{padding:10px 30px!important;font-size:1rem!important;box-shadow:0 4px 0 #1c5980,0 8px 14px rgba(0,0,0,.35)!important}" +
      ".gp-compact .overlay .best{font-size:.78rem!important;margin-top:2px!important}" +
      ".gp-compact .overlay .stats-box{padding:10px 16px!important;margin-bottom:10px!important}";
    document.head.appendChild(st);
  }
  function overlayOverflows() {
    var ovs = document.querySelectorAll(".overlay");
    for (var i = 0; i < ovs.length; i++) {
      var o = ovs[i];
      if (!o.offsetWidth || !o.offsetHeight) continue;
      if (o.scrollHeight > o.clientHeight + 1) return true;
      var or = o.getBoundingClientRect();
      var ch = o.querySelectorAll("*");
      for (var j = 0; j < ch.length; j++) {
        var r = ch[j].getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (r.bottom > or.bottom + 1 || r.top < or.top - 1) return true;
      }
    }
    return false;
  }
  function fit() {
    var page = document.querySelector(".page");
    if (!page) return;
    ensureCompactCss();
    document.body.classList.remove("gp-compact");
    page.style.transform = "none";
    if (overlayOverflows()) document.body.classList.add("gp-compact");
    var pr = page.getBoundingClientRect();
    var left = 0, top = 0, right = pr.width, bottom = pr.height;
    var els = page.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width > 0 || r.height > 0) {
        var l = r.left - pr.left, t = r.top - pr.top;
        var rr = r.right - pr.left, bb = r.bottom - pr.top;
        if (l < left) left = l;
        if (t < top) top = t;
        if (rr > right) right = rr;
        if (bb > bottom) bottom = bb;
      }
    }
    var bw = Math.max(1, right - left);
    var bh = Math.max(1, bottom - top);
    var mW = 8, mH = 8;
    var availW = Math.max(1, window.innerWidth - 2 * mW);
    var availH = Math.max(1, window.innerHeight - 2 * mH);
    var s = Math.min(availW / bw, availH / bh, 1);
    if (!isFinite(s) || s <= 0) s = 1;
    var tx = (window.innerWidth - bw * s) / 2 - pr.left - left * s;
    var ty = (window.innerHeight - bh * s) / 2 - pr.top - top * s;
    page.style.transformOrigin = "top left";
    page.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + s + ")";
    page.style.margin = "0";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", fit);
  window.addEventListener("load", fit);
  document.addEventListener("DOMContentLoaded", fit);
  setTimeout(fit, 300);
  setTimeout(fit, 1200);
  setTimeout(fit, 2500);
  fit();
})();
