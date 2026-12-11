"use strict";
/* portal-sdk-bridge.js — puente universal de SDKs de portales (19-Oct-2026)
 *
 * Reemplaza a cg-sdk-bridge.js. Mantiene EXACTAMENTE la misma API que ya usan
 * los 7 juegos, así no hay que tocar el código de los juegos:
 *   CGBridge.init() / CGBridge.gameplayStart() / CGBridge.gameplayStop()
 *   CGBridge.showMidgameAd()      -> devuelve Promise
 *   CGBridge.crazyReady           -> true si el SDK del portal quedó inicializado
 *   CGBridge.portal               -> "crazygames" | "gamedistribution" | "gamepix" | "poki" | "none"
 *
 * Detecta el portal por la presencia del SDK en window, así el mismo build
 * funciona en los cuatro (y en itch.io / GitHub Pages sin SDK: todo no-op).
 *
 * SDKs que busca:
 *   CrazyGames       window.CrazyGames.SDK            (v3)
 *   GameDistribution window.gdsdk                     (main.min.js)
 *   GamePix          window.gamepix                   (sdk v2)
 *   Poki             window.PokiSDK                   (poki-sdk.js)
 */
(function () {
  function detect() {
    if (window.CrazyGames && window.CrazyGames.SDK) return "crazygames";
    if (window.gdsdk) return "gamedistribution";
    if (window.GamePix) return "gamepix";
    if (/\.?gamepix\.com$/i.test(location.hostname)) return "gamepix";
    if (window.PokiSDK) return "poki";
    return "none";
  }

  var portal = detect();
  var ready = false;
  var started = false;

  function safe(fn) {
    try {
      return fn();
    } catch (e) {
      return undefined;
    }
  }

  var bridge = {
    portal: portal,
    crazyReady: false,

    init: function () {
      var self = this;
      self.portal = detect();
      var p = self.portal;

      function done() {
        ready = true;
        self.crazyReady = true;
      }
      function fail() {
        ready = false;
        self.crazyReady = false;
      }

      if (p === "crazygames") {
        safe(function () {
          var s = window.CrazyGames.SDK;
          var r = s.init && s.init();
          if (r && typeof r.then === "function") r.then(done).catch(fail);
          else done();
        });
      } else if (p === "gamedistribution") {
        safe(function () {
          var g = window.gdsdk;
          if (g && typeof g.showAd === "function") return done();
          if (g && g.init) {
            var r = g.init();
            if (r && typeof r.then === "function") r.then(done).catch(fail);
            else done();
          } else {
            // gdsdk carga async: esperar el evento si existe
            window.addEventListener("gdsdk_ready", done, { once: true });
            setTimeout(function () { if (!ready) fail(); }, 8000);
          }
        });
      } else if (p === "gamepix") {
        safe(function () {
          var g = window.gamepix;
          if (g && g.init) {
            var r = g.init();
            if (r && typeof r.then === "function") r.then(done).catch(fail);
            else done();
          } else {
            done();
          }
        });
      } else if (p === "poki") {
        safe(function () {
          var r = window.PokiSDK.init();
          if (r && typeof r.then === "function") r.then(done).catch(fail);
          else done();
        });
      } else {
        fail(); // sin SDK: modo web normal (itch.io, GitHub Pages)
      }
      return this;
    },

    gameplayStart: function () {
      started = true;
      var p = this.portal;
      if (p === "crazygames") safe(function () { window.CrazyGames.SDK.game.gameplayStart(); });
      else if (p === "poki") safe(function () { window.PokiSDK.gameplayStart(); });
      else if (p === "gamepix") safe(function () { window.gamepix.gameplayStart && window.gamepix.gameplayStart(); });
      else if (p === "gamedistribution") safe(function () { window.gdsdk && window.gdsdk.gameplayStart && window.gdsdk.gameplayStart(); });
      return this;
    },

    gameplayStop: function () {
      started = false;
      var p = this.portal;
      if (p === "crazygames") safe(function () { window.CrazyGames.SDK.game.gameplayStop(); });
      else if (p === "poki") safe(function () { window.PokiSDK.gameplayStop(); });
      else if (p === "gamepix") safe(function () { window.gamepix.gameplayStop && window.gamepix.gameplayStop(); });
      else if (p === "gamedistribution") safe(function () { window.gdsdk && window.gdsdk.gameplayStop && window.gdsdk.gameplayStop(); });
      return this;
    },

    /* Anuncio entre partidas. Devuelve Promise; NUNCA rechaza (el juego no debe
     * romperse si el portal no puede mostrar el ad). */
    showMidgameAd: function () {
      var p = this.portal;
      return new Promise(function (resolve) {
        var finish = function () { resolve(); };
        try {
          if (p === "crazygames") {
            window.CrazyGames.SDK.ad.requestAd("midgame", {
              adStarted: function () {},
              adFinished: finish,
              adError: finish,
            });
          } else if (p === "gamedistribution") {
            var r = window.gdsdk.showAd();
            if (r && typeof r.then === "function") r.then(finish).catch(finish);
            else finish();
          } else if (p === "gamepix") {
            var gpx = window.GamePix;
            var r2 = (gpx && gpx.ads && gpx.ads.interstitial) ? gpx.ads.interstitial() : null;
            if (r2 && typeof r2.then === "function") r2.then(finish).catch(finish);
            else finish();
          } else if (p === "poki") {
            var r3 = window.PokiSDK.commercialBreak();
            if (r3 && typeof r3.then === "function") r3.then(finish).catch(finish);
            else finish();
          } else {
            finish();
          }
        } catch (e) {
          finish();
        }
      });
    },
  };

  window.CGBridge = bridge;
  window.PortalBridge = bridge; // nombre nuevo, mismo objeto
})();
