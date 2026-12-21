"use strict";
/* gp-fit.js v5 — escala TODO el contenido de .page con margen de seguridad (no flush al borde) */
(function () {
  window.__gpFit = true;
  function fit() {
    var page = document.querySelector(".page");
    if (!page) return;
    page.style.transform = "none";
    var pr = page.getBoundingClientRect();
    var maxB = pr.bottom, maxR = pr.right, minL = pr.left;
    var els = page.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width > 0 || r.height > 0) {
        if (r.bottom > maxB) maxB = r.bottom;
        if (r.right > maxR) maxR = r.right;
        if (r.left < minL) minL = r.left;
      }
    }
    var sw = Math.max(maxR - minL, maxR - pr.left, page.scrollWidth || 0, page.offsetWidth || 0, 1);
    var sh = Math.max(maxB - pr.top, page.scrollHeight || 0, page.offsetHeight || 0, 1);
    var availW = Math.max(1, window.innerWidth - 8);
    var availH = Math.max(1, window.innerHeight - 16);
    var s = Math.min(availW / sw, availH / sh, 1);
    if (!isFinite(s) || s <= 0) s = 1;
    var tx = Math.max(4, (window.innerWidth - sw * s) / 2);
    page.style.transformOrigin = "top left";
    page.style.transform = "translate(" + tx + "px,4px) scale(" + s + ")";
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
