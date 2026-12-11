"use strict";
/* gamepix-v3-bridge.js (10-Dic-2026) — ciclo de vida y pausa/resume del SDK GamePix v3.
 * Requisitos oficiales (partners.gamepix.com/sdk/doc/javascript):
 *  - window.GamePixConfig = { lifecycle: 'manual' } ANTES del script del SDK.
 *  - lifecycle.loading(0..100), lifecycle.loaded(), lifecycle.gameStart().
 *  - events.on('pause'|'resume') OBLIGATORIOS; pause debe mutear el audio del juego.
 * Este build solo corre en el portal GamePix (el build script lo agrega ahí).
 */
(function () {
  if (!window.GamePix) return; // sin SDK (local/otros portales): no-op total
  var GP = window.GamePix;

  // trackear AudioContexts creados por el juego (se registra antes del código del juego)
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
        a.__gpMuted = true;
        a.muted = true;
        try { a.pause(); } catch (e) {}
      });
      (window.__audioCtxs || []).forEach(function (c) { try { c.suspend(); } catch (e) {} });
    } catch (e) {}
  }
  function unMuteAll() {
    try {
      document.querySelectorAll("audio, video").forEach(function (a) {
        a.__gpMuted = false;
        a.muted = false;
      });
      (window.__audioCtxs || []).forEach(function (c) { try { c.resume(); } catch (e) {} });
    } catch (e) {}
  }
  function safe(fn) { try { return fn(); } catch (e) {} }

  safe(function () { GP.lifecycle.loading(40); });

  // loaded: cuando la página terminó de cargar + 1 frame renderizado
  function notifyLoaded() {
    safe(function () { GP.lifecycle.loading(100); });
    safe(function () { GP.lifecycle.loaded(); });
  }
  if (document.readyState === "complete") setTimeout(notifyLoaded, 250);
  else window.addEventListener("load", function () { setTimeout(notifyLoaded, 250); });

  // gameStart: primera interacción real del jugador (con fallback para auto-start)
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
  setTimeout(markStart, 10000); // fallback: juegos que arrancan solos

  // pause/resume OBLIGATORIOS (idempotentes por diseño: muteAll/unMuteAll son absolutos)
  safe(function () { GP.events.on("pause", muteAll); });
  safe(function () { GP.events.on("resume", unMuteAll); });
})();
