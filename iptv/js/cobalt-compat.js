/* Cobalt 19 (~Chrome 47, no Blink) compatibility shim for the mdluex-iptv port.
   Loaded first, before legacy.js/platform.js. Keep it ES5-only. */
(function () {
  var ua = navigator.userAgent || '';
  var isCobalt = /Cobalt/i.test(ua);
  if (!isCobalt) return;
  // tag <html> early so CSS can provide inline-block / absolute fallbacks for
  // the flexbox layouts this old engine does not implement.
  try { document.documentElement.className += ' cobalt'; } catch (e) {}
  // Some Tizen globals are referenced defensively elsewhere; make sure the
  // missing $WEBAPIS script never leaves a hard ReferenceError path.
  try { if (typeof window.webapis === 'undefined') window.webapis = null; } catch (e) {}
  // Cheap feature probe recorded for the dashboard/debugging.
  try {
    var d = document.createElement('div');
    d.style.display = 'flex';
    window.__cobaltHasFlex = (d.style.display === 'flex');
  } catch (e) { window.__cobaltHasFlex = false; }
})();
