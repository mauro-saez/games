"use strict";
/* gp-fit.js (11-Dic-2026) — escala .page para entrar SIEMPRE en el iframe del portal
 * (GamePix exige que el juego se ajuste a 800x450 / 620x349 / 640x360 sin overflow). */
(function () {
  function fit() {
    var page = document.querySelector(".page");
    if (!page) return;
    page.style.transform = "none";
    var w = page.offsetWidth || 1;
    var h = page.offsetHeight || 1;
    var s = Math.min(window.innerWidth / w, window.innerHeight / h);
    if (!isFinite(s) || s <= 0) s = 1;
    if (s > 1) s = 1; // nunca agrandar mas alla del tamano natural
    page.style.transform = "scale(" + s + ")";
    page.style.transformOrigin = "top center";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", fit);
  window.addEventListener("load", fit);
  document.addEventListener("DOMContentLoaded", fit);
  setTimeout(fit, 300);
  fit();
})();
