// platform.js — the only file that talks to webOS. Everything else stays plain web.
// Keeps unsupported APIs from breaking the app: every call fails soft.

export const KEYS = { OK: 13, BACK: 461, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406 };

export function isWebOS() { return /Web0S|webOS/i.test(navigator.userAgent); }

/** Call a Luna service (webOS system service) through the WebOSServiceBridge if available. */
export function lunaCall(uri, params = {}) {
  return new Promise((resolve, reject) => {
    try {
      if (typeof WebOSServiceBridge === 'undefined') return reject(new Error('no WebOSServiceBridge'));
      const b = new WebOSServiceBridge();
      b.onservicecallback = msg => { try { resolve(JSON.parse(msg)); } catch { resolve(msg); } };
      b.call(uri, JSON.stringify(params));
    } catch (e) { reject(e); }
  });
}

/** Keep the screen from going to the TV screensaver while the dashboard is up (tested in Phase 5). */
export function requestKeepAwake() {
  // Non-privileged apps can't disable the system screensaver; we rely on the in-app dim instead.
  // This hook is here so Phase 5 testing can try service calls without touching the rest of the code.
  return Promise.resolve(false);
}

/** Visibility changes (app hidden behind another app, TV going to screensaver). */
export function onVisibility(cb) {
  document.addEventListener('visibilitychange', () => cb(!document.hidden));
}
