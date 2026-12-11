"use strict";
/* gamepix-v3-bridge.js v2 (11-Dic-2026) — ciclo de vida y pausa/resume del SDK GamePix v3.
 * v2: ESPERA ACTIVA de window.GamePix (el SDK puede inicializar despues de este script).
 * Requisitos oficiales (partners.gamepix.com/sdk/doc/javascript):
 *  - window.GamePixConfig = { lifecycle: 'manual' } ANTES del script del SDK.
 *  - lifecycle.loading(0..100), lifecycle.loaded(), lifecycle.gameStart().
 *  - events.on('pause'|'resume') OBLIGATORIOS; pause debe mutear el audio del juego.
 */
(function () {
  // tracker de AudioContexts: instalar SIEMPRE (antes del codigo del juego), sin depender del SDK
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !window.__audioCtxs) {
      window.__audioCtxs = [];
      var Wrapped = function () {
        var c = new AC();
        window.__audioCtxs.push(c);
        return c;
      };
      Wrapped.prototype = AC.prototype;
      window.AudioContext = Wrapped;
      if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
    }
  } catch (e) {}

  function muteAll() {
    try {
      document.querySelectorAll("audio, video").forEach(function (a) {
        a.muted = true;
        try { a.pause(); } catch (e) {}
      });
      (window.__audioCtxs || []).forEach(function (c) { try { c.suspend(); } catch (e) {} });
    } catch (e) {}
  }
  function unMuteAll() {
    try {
      document.querySelectorAll("audio, video").forEach(function (a) {
        a.muted = false;
      });
      (window.__audioCtxs || []).forEach(function (c) { try { c.resume(); } catch (e) {} });
    } catch (e) {}
  }
  function safe(fn) { try { return fn(); } catch (e) {} }

  var wired = false;
  function wire(GP) {
    if (wired) return;
    wired = true;
    safe(function () { GP.lifecycle.loading(20); });
    safe(function () { GP.lifecycle.loading(60); });

    function notifyLoaded() {
      safe(function () { GP.lifecycle.loading(100); });
      safe(function () { GP.lifecycle.loaded(); });
    }
    if (document.readyState === "complete") setTimeout(notifyLoaded, 150);
    else window.addEventListener("load", function () { setTimeout(notifyLoaded, 150); });
    setTimeout(notifyLoaded, 4000); // fallback duro: SIEMPRE avisar loaded

    var started = false;
    function markStart() {
      if (started) return;
      started = true;
      safe(function () { GP.lifecycle.gameStart(); });
      window.removeEventListener("pointerdown", markStart);
      window.removeEventListener("keydown", markStart);
      window.removeEventListener("touchstart", markStart);
    }
    window.addEventListener("pointerdown", markStart);
    window.addEventListener("keydown", markStart);
    window.addEventListener("touchstart", markStart);
    setTimeout(markStart, 8000);

    safe(function () { GP.events.on("pause", muteAll); });
    safe(function () { GP.events.on("resume", unMuteAll); });
  }

  // espera activa: el SDK puede definir window.GamePix de forma diferida
  var tries = 0;
  function waitSdk() {
    if (window.GamePix && window.GamePix.lifecycle && window.GamePix.events) {
      wire(window.GamePix);
      return;
    }
    if (++tries < 120) setTimeout(waitSdk, 100); // hasta ~12 s
  }
  waitSdk();
  if (document.readyState === "complete") setTimeout(waitSdk, 0);
  else window.addEventListener("load", waitSdk);
})();
