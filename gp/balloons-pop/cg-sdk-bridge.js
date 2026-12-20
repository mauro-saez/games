"use strict";
/* CrazyGames SDK v3 bridge — no interfiere si el SDK no está disponible.
 * API expuesta (opcional, todos no-op sin SDK):
 *   CGBridge.init()
 *   CGBridge.gameplayStart() / CGBridge.gameplayStop()
 *   CGBridge.showMidgameAd()
 *   CGBridge.crazyReady -> true si SDK v3 inicializado
 */
(function () {
  var callbacks = null;

  function sdk() {
    return (window.CrazyGames && window.CrazyGames.SDK) || null;
  }

  function safe(fn) {
    try {
      var s = sdk();
      if (s) fn(s);
    } catch (e) {
      /* SDK ausente o dominio no autorizado: silencioso */
    }
  }

  var CGBridge = {
    crazyReady: false,

    init: function () {
      var self = this;
      safe(function (s) {
        if (s.init && typeof s.init.then === "function") {
          s.init().then(function () {
            self.crazyReady = true;
          }).catch(function () {
            self.crazyReady = false;
          });
        }
      });
    },

    gameplayStart: function () {
      safe(function (s) {
        if (s.game && s.game.gameplayStart) s.game.gameplayStart();
      });
    },

    gameplayStop: function () {
      safe(function (s) {
        if (s.game && s.game.gameplayStop) s.game.gameplayStop();
      });
    },

    showMidgameAd: function () {
      safe(function (s) {
        if (s.ad && s.ad.requestAd) {
          s.ad.requestAd("midgame", {
            adFinished: function () {},
            adError: function () {},
            adStarted: function () {}
          });
        }
      });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { CGBridge.init(); });
  } else {
    CGBridge.init();
  }

  window.CGBridge = CGBridge;
})();
