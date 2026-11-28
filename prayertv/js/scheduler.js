// scheduler.js — fires each prayer exactly once per day at its time, never twice, never when stale.
// Wall-clock polling (every second) rather than one long setTimeout, so sleep/resume can't skip a prayer.

const KEY = 'prayertv.fired.v1';
const GRACE_MS = 3 * 60 * 1000;   // if the app was asleep/hidden, still play if we're within 3 minutes of the time
export const LEAD_MS = 30 * 1000;  // fire this early so a 30 s countdown ends exactly at prayer time

function loadFired() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
function saveFired(f) { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch {} }

export class Scheduler {
  /**
   * @param getTodayTimes  () => { fajr: Date, dhuhr: Date, ... } for the current local day
   * @param getDayKey      () => 'YYYY-M-D' in the app's time zone
   * @param onFire         (prayer, scheduledDate) => Promise  — called once per prayer per day
   */
  constructor(getTodayTimes, getDayKey, onFire) {
    this.getTodayTimes = getTodayTimes; this.getDayKey = getDayKey; this.onFire = onFire;
    this.fired = loadFired();
    this.timer = null;
  }

  start() { if (!this.timer) this.timer = setInterval(() => this.check(), 1000); this.check(); }
  stop() { clearInterval(this.timer); this.timer = null; }

  markFired(prayer, dayKey) {
    // prune old days so storage stays tiny
    const keep = {}; keep[dayKey] = { ...(this.fired[dayKey] || {}), [prayer]: Date.now() };
    this.fired = keep; saveFired(keep);
  }

  hasFired(prayer, dayKey) { return !!(this.fired[dayKey] && this.fired[dayKey][prayer]); }

  check() {
    const now = Date.now();
    const dayKey = this.getDayKey();
    const times = this.getTodayTimes();
    for (const p of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
      const at = times[p].getTime();
      if (now < at - LEAD_MS) continue;             // not yet (countdown starts 30 s before)
      if (now - at > GRACE_MS) continue;            // too late — skip rather than play a stale Adhan
      if (this.hasFired(p, dayKey)) continue;       // already played today
      this.markFired(p, dayKey);                    // mark BEFORE playing so a crash can't cause a repeat
      this.onFire(p, new Date(at));
      return;                                       // one at a time
    }
  }
}
