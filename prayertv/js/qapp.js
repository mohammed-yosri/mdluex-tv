/* qapp.js — minimal ES5 app shell so the IPTV Quran feature (quran.js + focus.js)
   runs standalone inside PrayerTV. Provides the globals those files expect:
   App (router/menu/hints/toast), T, I18N, Store, Platform, and QuranUI.open/close. */
(function () {
  'use strict';

  /* ---- i18n / settings / platform shims ---- */
  window.T = function (str) {
    var a = arguments;
    return String(str).replace(/\{(\d+)\}/g, function (_, i) {
      return a[(+i) + 1] !== undefined ? a[(+i) + 1] : '';
    });
  };
  window.I18N = { get rtl() { try { return localStorage.getItem('pt.qlang') === 'ar'; } catch (e) { return false; } } };
  window.Platform = { colorKeys: false, menuKey: 'MENU', touch: false };
  // IPTV helper: format a millisecond position as "m:ss" (or "h:mm:ss"); used by
  // the reader's recitation progress label. (PrayerTV's own fmtTime is a private
  // Date formatter inside its bundle; this global is a different function.)
  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  window.fmtTime = function (ms) {
    ms = Math.max(0, Math.floor((ms || 0) / 1000));
    var hh = Math.floor(ms / 3600), mm = Math.floor((ms % 3600) / 60), ss = ms % 60;
    return (hh ? hh + ':' + pad2(mm) : mm) + ':' + pad2(ss);
  };
  // key map used by the reader's onKey (this TV: OK/arrows/colours confirmed; media keys best-effort)
  window.K = { ENTER: 13, PLAYPAUSE: 179, PLAY: 415, PAUSE: 19, STOP: 413,
    UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, FF: 417, RW: 412,
    INFO: 457, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, BACK: 8 };
  window.Store = {
    settings: function () { try { return JSON.parse(localStorage.getItem('pt.qstore') || '{}'); } catch (e) { return {}; } },
    setSetting: function (k, v) { var s = this.settings(); s[k] = v; try { localStorage.setItem('pt.qstore', JSON.stringify(s)); } catch (e) {} return s; }
  };

  function $(id) { return document.getElementById(id); }

  /* ---- menu overlay (returns a Promise of the chosen item, or null) ---- */
  function showMenu(title, items) {
    return new Promise(function (resolve) {
      var layer = $('q-menu-layer');
      var sheet = window.h('div', { class: 'q-sheet' });
      if (title) sheet.appendChild(window.h('div', { class: 'q-sheet-title', text: title }));
      var list = window.h('div', { class: 'q-sheet-list', 'data-zone': 'qmenu' });
      items.forEach(function (it) {
        var row = window.h('div', { class: 'setting' + (it.checked ? ' on' : '') }, [
          window.h('span', { text: it.label }),
          window.h('span', { class: 'val', text: it.value != null ? it.value : (it.checked ? '✓' : '') })
        ]);
        Focus.make(row, function () { close(it); });
        list.appendChild(row);
      });
      sheet.appendChild(list);
      layer.innerHTML = ''; layer.appendChild(sheet); layer.className = 'q-menu show';
      Focus.pushLayer(layer); Focus.first(layer);
      function close(val) {
        Focus.popLayer(layer); layer.className = 'q-menu'; layer.innerHTML = '';
        resolve(val || null);
      }
      layer._close = function () { close(null); };
    });
  }

  /* ---- the router ---- */
  var App = {
    views: {},
    _stack: [],
    _cur: null,
    _back: false,
    isBack: function (e) { var c = e && e.keyCode; return c === 8 || c === 461 || c === 10009 || c === 27; },
    _render: function () {
      var top = App._stack[App._stack.length - 1];
      if (!top) return;
      var v = App.views[top.name];
      if (!v) return;
      v.params = top.params || {};
      App._cur = v;
      var main = $('q-main');
      main.innerHTML = '';
      var r = v.render(main, v.params);
      Promise.resolve(r).then(function () { try { Focus.first(main); } catch (e) {} });
    },
    go: function (name, params, opts) {
      opts = opts || {};
      if (App._cur && App._cur.leave) { try { App._cur.leave(); } catch (e) {} }
      if (opts.reset) App._stack = [];
      else if (opts.replace && App._stack.length) App._stack.pop();
      App._stack.push({ name: name, params: params || {} });
      App._back = false; App._render();
    },
    back: function () {
      if (Focus.hasLayer()) { var l = $('q-menu-layer'); if (l && l._close) l._close(); return; }
      if (App._cur && App._cur.leave) { try { App._cur.leave(); } catch (e) {} }
      App._stack.pop();
      if (!App._stack.length) { QuranUI.close(); return; }
      App._back = true; App._render();
    },
    refresh: function () { App._back = false; App._render(); },
    remember: function (key) { if (App._stack.length) App._stack[App._stack.length - 1].focusKey = key; },
    setHints: function (hints) {
      var el = $('q-hints'); if (!el) return; el.innerHTML = '';
      (hints || []).forEach(function (hn) {
        var s = window.h('span', {}, []);
        s.innerHTML = '<b>' + hn.key + '</b> ' + window.T(hn.label);
        el.appendChild(s);
      });
    },
    showError: function (main, e) {
      main.innerHTML = '';
      main.appendChild(window.h('div', { class: 'quran-error', text: (e && e.message) || String(e) }));
    },
    toast: function (msg) {
      var el = $('q-toast'); if (!el) return;
      el.textContent = window.T(msg); el.className = 'q-toast show';
      clearTimeout(App._tt); App._tt = setTimeout(function () { el.className = 'q-toast'; }, 1800);
    },
    menu: function (title, items) { return showMenu(title, items); },
    onHide: null
  };
  window.App = App;

  /* ---- flex `gap` is Chrome 84+; this TV is Chrome 47. Detect it and switch the
     Quran grids/rows onto the margin fallbacks (the .no-flex-gap rules in quran.css). ---- */
  function applyGapFallback() {
    var f = document.createElement('div');
    f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    f.appendChild(document.createElement('div'));
    f.appendChild(document.createElement('div'));
    document.body.appendChild(f);
    var ok = f.scrollHeight === 1;
    if (f.parentNode) f.parentNode.removeChild(f);
    if (!ok) {
      // the scoped rules read "#app-root .no-flex-gap ..." so the class must sit on a
      // node INSIDE #app-root; put it on #q-main (and the menu layer), which hold the grids
      var ids = ['q-main', 'q-menu-layer'];
      for (var i = 0; i < ids.length; i++) { var el = $(ids[i]); if (el && el.className.indexOf('no-flex-gap') < 0) el.className += ' no-flex-gap'; }
    }
    return !ok;
  }

  /* ---- public: open / close the Quran screen ---- */
  var open = false;
  window.QuranUI = {
    isOpen: function () { return open; },
    open: function () {
      var root = $('app-root'); if (!root) return;
      try { applyGapFallback(); } catch (e) {}
      open = true; root.className = 'qscreen';
      App._stack = []; App.go('quran', {}, { reset: true });
    },
    close: function () {
      try { if (window.Quran && Quran.stop) Quran.stop(); } catch (e) {}
      var root = $('app-root'); if (root) root.className = 'qscreen hidden';
      open = false; App._cur = null; App._stack = [];
      if (window.__onQuranClose) window.__onQuranClose();
    }
  };

  /* ---- key routing. On this TV, PrayerTV's bundle also listens on `document` for
     keydown and is registered first, so a document listener here would never win.
     We listen on `window` with capture — window-capture fires BEFORE document-capture —
     and, while the Quran is open, swallow every key (stopPropagation) so the dashboard
     underneath never acts on it. While closed, we only grab the open-trigger keys. ---- */
  function swallow(e) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
  window.addEventListener('keydown', function (e) {
    var c = e.keyCode;
    if (!open) {
      if (c === 457 || c === 50) { swallow(e); try { QuranUI.open(); } catch (x) {} }
      return;
    }
    // Quran is open — this listener owns all keys.
    // let the current view handle first (reader play/pause, verse nav, options)
    if (!Focus.hasLayer() && App._cur && App._cur.onKey) {
      try { if (App._cur.onKey(e)) { swallow(e); return; } } catch (x) {}
    }
    if (c === 37) Focus.move('left');
    else if (c === 39) Focus.move('right');
    else if (c === 38) Focus.move('up');
    else if (c === 40) Focus.move('down');
    else if (c === 13) Focus.select();
    else if (c === 8 || c === 461 || c === 10009 || c === 27) App.back();
    // anything else: swallow too, so the dashboard underneath stays inert
    swallow(e);
  }, true);
})();
