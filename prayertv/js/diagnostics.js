// diagnostics.js — Phase 5 instrumentation. Records lifecycle events and probes what the platform allows.
// Open with the "0" key on the remote. Nothing here bypasses LG protections: every probe is an ordinary
// service call that either succeeds (allowed for this app) or returns an error (not allowed).
import { lunaCall } from './platform.js';

const KEY = 'prayertv.diag.v1';
let log = [];
try { log = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch {}

export function record(kind, detail = '') {
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  log.push({ ts, kind, detail: String(detail).slice(0, 160) });
  if (log.length > 400) log = log.slice(-400);
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch {}
}
export function getLog() { return log; }
export function clearLog() { log = []; try { localStorage.removeItem(KEY); } catch {} }

/** Lifecycle hooks: tells us whether JS keeps running when hidden, and what the TV reports. */
export function installLifecycleTracking() {
  record('boot', navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] || '');
  document.addEventListener('visibilitychange', () => record('visibility', document.hidden ? 'hidden' : 'visible'));
  window.addEventListener('pagehide', () => record('pagehide'));
  window.addEventListener('pageshow', () => record('pageshow'));
  window.addEventListener('blur', () => record('blur'));
  window.addEventListener('focus', () => record('focus'));
  document.addEventListener('webOSRelaunch', e => record('relaunch', JSON.stringify(e.detail || {})));
  // Heartbeat: a gap in these timestamps = JS was frozen (standby, or app suspended behind another app).
  let last = Date.now();
  setInterval(() => {
    const now = Date.now(), gap = now - last; last = now;
    if (gap > 90000) record('frozen', `JS paused for ${Math.round(gap / 1000)}s (hidden=${document.hidden})`);
  }, 30000);
}

/** Probes: ordinary Luna service calls. "allowed" means the TV let this app call it. */
const PROBES = [
  ['audio: get volume',        'luna://com.webos.audio/getVolume', {}],
  ['audio: get status',        'luna://com.webos.service.audio/getStatus', {}],
  ['system: settings (locale)','luna://com.webos.settingsservice/getSystemSettings', { keys: ['localeInfo'] }],
  ['tv: power state',          'luna://com.webos.service.tvpower/power/getPowerState', {}],
  ['app: foreground app',      'luna://com.webos.applicationManager/getForegroundAppInfo', {}],
  ['app: launch self',         'luna://com.webos.applicationManager/launch', { id: 'com.ahmad.prayertv' }],
  ['alarm: list',              'luna://com.webos.service.alarm/list', {}],
  ['screensaver: status',      'luna://com.webos.service.tvpower/power/getScreenSaverState', {}],
];

export async function runProbes(onLine) {
  for (const [label, uri, params] of PROBES) {
    let line;
    try {
      const r = await Promise.race([lunaCall(uri, params), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
      const ok = r && (r.returnValue === true || r.returnValue === undefined);
      line = `${ok ? 'ALLOWED ' : 'DENIED  '} ${label} → ${JSON.stringify(r).slice(0, 110)}`;
    } catch (e) { line = `DENIED   ${label} → ${e.message || e}`; }
    record('probe', line); onLine(line);
  }
}
