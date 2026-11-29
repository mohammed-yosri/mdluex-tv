/* Loader. index.html fetches this file with a fresh ?t= every start, so the TV always gets the current
   VERSION even when it keeps an old index.html cached. All other files are loaded with ?v=VERSION.
   When the app comes back from the background, it checks VERSION again and reloads if a new one is out.
   Deploy: change VERSION (any new value) and push. Plain ES5 for old TV browsers. */
(function () {
  'use strict';
  var VERSION = '1795990000';
  var CSS = ['css/app.css', 'css/cobalt-fixes.css'];
  var JS = ['js/cobalt-compat.js', 'js/hls.min.js', 'js/legacy.js', 'js/platform.js', 'js/storage.js', 'js/i18n.js',
    'js/api.js', 'js/focus.js', 'js/player.js', 'js/youtube.js', 'js/qrcode.js', 'js/phonelink.js', 'js/app.js',
    'js/views.js', 'js/quran.js', 'js/playerui.js'];

  window.APP_VERSION = VERSION;
  var head = document.getElementsByTagName('head')[0];
  CSS.forEach(function (href) {
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href + '?v=' + VERSION;
    head.appendChild(l);
  });

  // one after another, so each file can use the ones before it
  var i = 0;
  (function next() {
    if (i >= JS.length) { window.App.start(); return; }
    var s = document.createElement('script');
    s.src = JS[i++] + '?v=' + VERSION;
    s.onload = next;
    s.onerror = next;   // a missing optional file must not stop the app
    document.body.appendChild(s);
  })();

  /* back from the background (the TV keeps apps suspended): reload if a newer version was pushed */
  var lastCheck = Date.now();
  function checkForUpdate() {
    if (Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    var x = new XMLHttpRequest();
    x.open('GET', 'js/boot.js?t=' + Date.now(), true);
    x.timeout = 10000;
    x.onload = function () {
      var m = /VERSION = '([^']+)'/.exec(x.responseText || '');
      var playing = document.getElementById('player-layer');
      if (m && m[1] !== VERSION && !(playing && !/\bhidden\b/.test(playing.className))) location.reload();
    };
    x.send();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkForUpdate(); });
  window.addEventListener('focus', checkForUpdate);
})();
