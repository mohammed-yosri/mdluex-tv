// sequencer.js — plays a prayer's media sequence: Adhan → (delay) → Duaa → (extras) → done.
// Works with audio (.mp3/.m4a) or video (.mp4/.webm). Volume is per clip via the media element,
// so the TV's own volume is never touched (no privileged API needed).

export const DEFAULT_SEQUENCE = {
  fajr:    { enabled: true, volume: 0.6, adhan: 'media/adhan-madina-fajr.mp3', duaa: 'media/duaa-after-adhan.mp3', extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
  dhuhr:   { enabled: true, volume: 0.9, adhan: 'media/adhan-madina.mp3',      duaa: 'media/duaa-after-adhan.mp3', extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
  asr:     { enabled: true, volume: 0.9, adhan: 'media/adhan-madina.mp3',      duaa: 'media/duaa-after-adhan.mp3', extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
  maghrib: { enabled: true, volume: 0.9, adhan: 'media/adhan-madina.mp3',      duaa: 'media/duaa-after-adhan.mp3', extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
  isha:    { enabled: true, volume: 0.7, adhan: 'media/adhan-madina.mp3',      duaa: 'media/duaa-after-adhan.mp3', extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
};

const isVideo = src => /\.(mp4|webm|mkv|mov)$/i.test(src);
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Sequencer {
  constructor(overlayEl, onStatus) {
    this.overlay = overlayEl;          // full-screen element that hosts <audio>/<video> and a title
    this.onStatus = onStatus || (() => {});
    this.running = false; this.cancelled = false;
    this.el = null;
  }

  isRunning() { return this.running; }

  /** Play one clip to completion (resolves on ended/error/cancel). */
  _play(src, volume, label) {
    return new Promise(resolve => {
      if (this.cancelled) return resolve();
      const vid = isVideo(src);
      const el = document.createElement(vid ? 'video' : 'audio');
      el.src = src; el.volume = Math.max(0, Math.min(1, volume)); el.preload = 'auto';
      if (vid) { el.className = 'seq-video'; el.playsInline = true; }
      const done = () => { el.removeEventListener('ended', done); el.removeEventListener('error', done); el.pause(); el.remove(); this.el = null; resolve(); };
      el.addEventListener('ended', done); el.addEventListener('error', done);
      this.overlay.querySelector('.seq-stage').replaceChildren(el);
      this.overlay.classList.toggle('video', vid);
      this.onStatus(label);
      this.el = el;
      try { if (window.__ptv) window.__ptv.post({ phase: 'seq-play', src: src, vid: vid, label: label }); } catch (e) {}
      const p = el.play();
      if (p && p.catch) p.catch((e) => { try { if (window.__ptv) window.__ptv.post({ phase: 'seq-play-FAIL', src: src, err: '' + (e && e.message || e) }); } catch (_) {} done(); });
      el.addEventListener('playing', function(){ try { if (window.__ptv) window.__ptv.post({ phase: 'seq-PLAYING', src: src }); } catch (_) {} });
    });
  }

  /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape. */
  /** Mandatory pre-Adhan countdown: counts down to `until` (a Date). Not cancellable. */
  async _countdown(until, label) {
    const box = this.overlay.querySelector('.seq-countdown');
    this.overlay.classList.add('counting');
    this.onStatus(label);
    let left;
    do {
      left = Math.max(0, Math.ceil((until.getTime() - Date.now()) / 1000));
      box.textContent = String(left);
      await wait(Math.min(250, Math.max(50, until.getTime() - Date.now())));
    } while (left > 0);
    this.overlay.classList.remove('counting');
    box.textContent = '';
  }

  /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape.
   *  opts.countdownUntil (Date) shows the mandatory 30 s countdown first, then the Adhan starts at that instant. */
  async run(prayer, cfg, labels, opts = {}) {
    try { if (window.__ptv) window.__ptv.post({ phase: 'seq.run', prayer: prayer }); } catch (e) {}
    if (this.running) return false;
    this.running = true; this.cancelled = false; this.counting = false;
    this.overlay.classList.remove('hidden');
    try {
      if (opts.countdownUntil) { this.counting = true; await this._countdown(opts.countdownUntil, labels.countdown); this.counting = false; }
      if (cfg.adhan) await this._play(cfg.adhan, cfg.volume, labels.adhan);
      if (cfg.duaaEnabled && cfg.duaa && !this.cancelled) {
        if (cfg.delayBeforeDuaa > 0) { this.onStatus(labels.wait); await this._cancellableWait(cfg.delayBeforeDuaa * 1000); }
        await this._play(cfg.duaa, cfg.duaaVolume ?? cfg.volume, labels.duaa);
      }
      for (const x of (cfg.extras || [])) {
        if (this.cancelled) break;
        if (!x.enabled || !x.src) continue;
        if (cfg.delayBetweenExtras > 0) await this._cancellableWait(cfg.delayBetweenExtras * 1000);
        await this._play(x.src, x.volume ?? cfg.volume, x.label || labels.extra);
      }
    } finally {
      this.running = false;
      this.overlay.classList.add('hidden');
      this.overlay.querySelector('.seq-stage').replaceChildren();
      this.onStatus('');
    }
    return true;
  }

  async _cancellableWait(ms) {
    const step = 250; let t = 0;
    while (t < ms && !this.cancelled) { await wait(step); t += step; }
  }

  /** Stop immediately (Back button). */
  cancel() {
    if (this.counting) return;            // the pre-Adhan countdown cannot be skipped
    this.cancelled = true;
    if (this.el) { try { this.el.pause(); this.el.dispatchEvent(new Event('ended')); } catch {} }
  }
}
