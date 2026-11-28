// app.js — dashboard controller: clock, prayer times, countdown, Hadith, settings UI, remote keys.
import { computeTimes, nextPrayer, nightTimes, ymdInZone, PRAYERS, METHODS } from './prayer-engine.js';
import { loadSettings, saveSettings, settingDefs, getPath, setPath } from './settings.js';
import { makeT, PRAYER_AR } from './i18n.js';
import { hijriString, gregorianString } from './hijri.js';
import { loadHadith, hadithCount, indexFor, hadithAt, loadVerses, verseOfDay, downloadLibraries, librariesLoaded } from './hadith-store.js';
import { startOledGuard } from './oled-guard.js';
import { KEYS, onVisibility } from './platform.js';
import { Sequencer, DEFAULT_SEQUENCE } from './sequencer.js';
import { cityById } from './cities.js';
import { Scheduler } from './scheduler.js';
import { record, getLog, clearLog, installLifecycleTracking, runProbes } from './diagnostics.js';

const $ = id => document.getElementById(id);
let S = loadSettings();
if (!S.sequence) { S.sequence = JSON.parse(JSON.stringify(DEFAULT_SEQUENCE)); saveSettings(S); }
let t = makeT(S.lang);
let hadithIdx = -1, hadithBrowseOffset = 0, hadithHidden = false;
let settingsOpen = false, settingsFocus = 0;
let simOpen = false, simFocus = 0;
let diagOpen = false;
let lastRenderedDay = '';

function localHour() { return new Date().getHours(); }
function isQuiet() {
  const q = S.quiet; if (!q || !q.enabled) return false;
  const h = localHour();
  return q.start <= q.end ? (h >= q.start && h < q.end) : (h >= q.start || h < q.end);
}
const guard = startOledGuard($('app'), $('dim'), () => S, isQuiet);

function cfg() { return { ...S.location, method: S.method, asr: S.asr, highLat: S.highLat, offsets: S.offsets }; }

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function fmt12(d, ar, h24) {
  const h = d.getHours(), m = d.getMinutes();
  if (h24) return pad2(h) + ':' + pad2(m);
  const ap = ar ? (h < 12 ? 'ص' : 'م') : (h < 12 ? 'AM' : 'PM');
  let hh = h % 12; if (hh === 0) hh = 12;
  return hh + ':' + pad2(m) + ' ' + ap;
}
function fmtTime(d) { return fmt12(d, S.lang === 'ar', S.clock24); }
function fmtClock(d) { return fmt12(d, false, S.clock24); }
const pad = n => String(n).padStart(2, '0');

// ---------- rendering ----------
const ICONS = { fajr: '🌅', dhuhr: '☀', asr: '⛅', maghrib: '🌇', isha: '🌙' };
let nightKey = '';

function applyLang() {
  t = makeT(S.lang);
  document.documentElement.lang = S.lang;
  $('app').classList.toggle('rtl', S.lang === 'ar');
  document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
  $('next-label').textContent = t('next');
  $('location').textContent = `${S.location.label} · ${(METHODS[S.method] || METHODS.ISNA).name}`;
  $('hadith-title').textContent = t('hadith_title');
  $('verse-title').textContent = t('verse_title');
  lastRenderedDay = ''; nightKey = ''; verseKey = '';
}

function timeHTML(d) {
  const str = fmtTime(d);
  const m = str.match(/^(.*?)\s*([AP]M|ص|م)$/i);
  return m ? `${m[1]}<small>${m[2]}</small>` : str;
}

function renderPrayers(today, nextName, diffSec, nextAt) {
  const dayKey = JSON.stringify(ymdInZone(new Date(), S.location.timeZone)) + S.lang + S.clock24 + JSON.stringify(S.offsets) + S.method + S.asr + S.highLat + (nextAt ? nextAt.getTime() : '');
  if (dayKey !== lastRenderedDay) {
    $('prayers').innerHTML = PRAYERS.map(p => `
      <div class="prayer" id="p-${p}">
        <div class="ico">${ICONS[p]}</div>
        <div class="name">${t(p)}</div>
        <div class="time">${timeHTML(p === nextName && nextAt ? nextAt : today.times[p])}</div>
        <div class="left" id="left-${p}"></div>
      </div>`).join('');
    lastRenderedDay = dayKey;
  }
  const now = Date.now();
  PRAYERS.forEach((p, i) => {
    const el = $('p-' + p);
    const passed = today.times[p].getTime() <= now;
    el.classList.toggle('passed', passed && p !== nextName);
    el.classList.toggle('next', p === nextName);
    const nextOfThis = PRAYERS[i + 1] ? today.times[PRAYERS[i + 1]].getTime() : Infinity;
    el.classList.toggle('current', passed && now < nextOfThis);
    if (p === nextName) $('left-' + p).textContent = `${t('in_')} ${pad(Math.floor(diffSec / 3600))}:${pad(Math.floor(diffSec / 60) % 60)}:${pad(diffSec % 60)}`;
  });
}

function renderNight(today) {
  const el = document.querySelector('.night-panel');
  if (!S.showNight) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const key = JSON.stringify(ymdInZone(new Date(), S.location.timeZone)) + S.lang + S.clock24 + S.method + S.highLat;
  if (key === nightKey) return; nightKey = key;
  const n = nightTimes(ymdInZone(new Date(), S.location.timeZone), cfg());
  $('sunrise-t').textContent = fmtTime(today.times.sunrise);
  $('n1').textContent = fmtTime(n.firstThirdEnd);
  $('n2').textContent = fmtTime(n.midnight);
  $('n3').textContent = fmtTime(n.lastThirdStart);
}

/** Shrink the Arabic/English text inside a box until it fits (no clipping, stays readable). */
function fitText(bodyId, arId, enId, arMax = 34, enMax = 23, min = 14) {
  const body = $(bodyId), ar = $(arId), en = $(enId);
  let scale = 1;
  for (let i = 0; i < 24; i++) {
    ar.style.fontSize = Math.max(min, arMax * scale) + 'px';
    en.style.fontSize = Math.max(min, enMax * scale) + 'px';
    if (body.scrollHeight <= body.clientHeight + 1 || arMax * scale <= min) break;
    scale -= 0.06;
  }
}

let verseKey = '';
function renderVerse() {
  const box = $('verse');
  if (!S.showVerse) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const v = verseOfDay(new Date(), S.location.timeZone);
  $('verse-title').textContent = t('verse_title');
  if (!v) { $('verse-ar').textContent = ''; $('verse-en').textContent = t('verse_none'); $('verse-ref').textContent = ''; return; }
  const key = v.surah + ':' + v.ayah + S.lang + S.hadithMode;
  if (key === verseKey) return; verseKey = key;
  $('verse-ar').textContent = v.arabic || '';
  $('verse-en').textContent = S.hadithMode === 'ar' ? '' : (v.english || '');
  $('verse-ref').textContent = S.lang === 'ar' ? `سورة ${v.surahAr} (${v.surah}) · الآية ${v.ayah}` : `Surah ${v.surahEn} (${v.surah}:${v.ayah})`;
  fitText('verse-body', 'verse-ar', 'verse-en');
}

function renderHadith() {
  const box = $('hadith');
  document.querySelector('.bottom').classList.toggle('hadith-hidden', hadithHidden || S.hadithMode === 'off');
  if (hadithHidden || S.hadithMode === 'off' || hadithCount() === 0) {
    if (hadithCount() === 0 && !hadithHidden && S.hadithMode !== 'off') {
      $('hadith-ar').textContent = '';
      $('hadith-en').textContent = t('hadith_none');
      $('hadith-ref').textContent = '';
    }
    if (hadithHidden || S.hadithMode === 'off') return;
    return;
  }
  const base = indexFor(new Date(), S.hadithRotate, S.location.timeZone, prayersPassedToday());
  const h = hadithAt(base + hadithBrowseOffset);
  if (!h) return;
  box.classList.remove('ar-only', 'en-only', 'long', 'xlong');
  if (S.hadithMode === 'ar') box.classList.add('ar-only');
  if (S.hadithMode === 'en') box.classList.add('en-only');
  const len = (S.hadithMode === 'en' ? 0 : (h.arabic || '').length) + (S.hadithMode === 'ar' ? 0 : (h.english || '').length);
  $('hadith-ar').textContent = h.arabic || '';
  $('hadith-en').textContent = h.english || '';
  const ref = `${h.collection} ${h.number}` + (h.grade ? ` · ${t('grade')}: ${h.grade}` : '') +
              (hadithBrowseOffset ? `  (${hadithBrowseOffset > 0 ? '+' : ''}${hadithBrowseOffset})` : '');
  $('hadith-ref').textContent = ref;
  fitText('hadith-body', 'hadith-ar', 'hadith-en');
}

function prayersPassedToday() {
  const now = new Date();
  const tt = computeTimes(ymdInZone(now, S.location.timeZone), cfg());
  return PRAYERS.filter(p => tt.times[p] <= now).length;
}

function tick() {
  const now = new Date();
  const ck = fmtClock(now); const cm = ck.match(/^(.*?)\s*([AP]M)$/i);
  $('clock').innerHTML = cm ? `${cm[1]}<small>${cm[2]}</small>` : ck;
  const g = gregorianString(now, S.lang, S.location.timeZone);
  $('greg').textContent = g; $('greg2').textContent = g;
  $('hijri').textContent = hijriString(now, S.lang, S.hijriOffset, S.location.timeZone);

  const np = nextPrayer(now, cfg());
  const diff = Math.max(0, Math.floor((np.at - now) / 1000));
  $('cd-h').textContent = pad(Math.floor(diff / 3600)); $('cd-m').textContent = pad(Math.floor(diff / 60) % 60); $('cd-s').textContent = pad(diff % 60);
  $('next-name').textContent = t(np.name);
  $('next-time').textContent = fmtTime(np.at) + (np.tomorrow ? ` · ${t('tomorrow')}` : '');
  renderPrayers(np.today, np.name, diff, np.tomorrow ? np.at : null);

  const hi = indexFor(now, S.hadithRotate, S.location.timeZone, prayersPassedToday());
  if (hi !== hadithIdx) { hadithIdx = hi; hadithBrowseOffset = 0; renderHadith(); }
  renderNight(np.today);
  renderVerse();
  chimeCheck(now);
}

// ---------- settings UI ----------
function renderSettings() {
  const defs = settingDefs(t);
  settingsFocus = Math.max(0, Math.min(settingsFocus, defs.length - 1));
  const list = $('settings-list');
  list.innerHTML = defs.map((d, i) => {
    const v = getPath(S, d.id);
    const shown = d.type === 'action' ? '▶' : (d.show ? d.show(v) : String(v));
    return `<div class="setting ${i === settingsFocus ? 'focus' : ''} ${d.sub ? 'sub' : ''}"><span>${d.label}</span><span class="val">◀ ${shown} ▶</span></div>`;
  }).join('');
  keepFocusVisible(list);
}

/** Scroll a clipped list so the focused row sits in view (measures real row heights). */
function keepFocusVisible(list) {
  list.style.transform = '';
  const f = list.querySelector('.focus'); if (!f) return;
  list.scrollTop = Math.max(0, f.offsetTop - list.clientHeight / 2 + f.offsetHeight / 2);
}

function changeSetting(dir) {
  const d = settingDefs(t)[settingsFocus];
  if (d.type === 'action') { toggleSettings(false); if (d.id === 'downloadLib') ensureLibraries(true); else if (d.id === 'openQuran' && window.QuranUI) window.QuranUI.open(); return; }
  let v = getPath(S, d.id);
  if (d.type === 'cycle') {
    const i = d.list.indexOf(v);
    v = d.list[((i + dir) % d.list.length + d.list.length) % d.list.length];
  } else {
    v = Math.min(d.max, Math.max(d.min, +(v + dir * d.step).toFixed(2)));
  }
  setPath(S, d.id, v);
  saveSettings(S);
  if (d.id === 'cityId') {
    const c = cityById(v); S.location = { lat: c.lat, lng: c.lng, timeZone: c.tz, label: c.label.split(',')[0] }; S.method = c.method; saveSettings(S);
    applyLang(); nightKey = ''; hadithIdx = -1; scheduler.fired = {};
  }
  if (d.id === 'lang') applyLang();
  if (d.id === 'keepAlive') applyKeepAlive();
  lastRenderedDay = '';
  verseKey = ''; nightKey = ''; renderSettings(); tick(); renderHadith(); publishSchedule();
}

function toggleSettings(open) {
  settingsOpen = open;
  $('settings').classList.toggle('hidden', !open);
  if (open) renderSettings();
}

// ---------- playback (Phase 3) ----------
const seq = new Sequencer($('seq'), status => { $('seq-status').textContent = status; });

function seqLabels() { return { countdown: t('seq_countdown'), adhan: t('seq_adhan'), duaa: t('seq_duaa'), wait: t('seq_wait'), extra: t('seq_extra') }; }

/** During the Adhan sequence only: block the LG screensaver. A playing video is what the TV treats as
 *  "someone is watching" (audio alone isn't), so a silent black looping video runs behind the overlay,
 *  plus the silent audio keep-alive. Both stop afterwards, so the normal screensaver returns. */
let awakeVideo = null;
async function startAwake() {
  try {
    awakeVideo = document.createElement('video');
    Object.assign(awakeVideo, { src: 'media/awake.mp4', loop: true, playsInline: true, className: 'seq-awake' });
    awakeVideo.volume = 0.01;
    $('seq').prepend(awakeVideo);
    var pv = awakeVideo.play(); if (pv && pv.catch) pv.catch(function(){});  // do NOT await: on this TV video.play() never settles and would hang the sequence
    record('awake', 'video started');
  } catch (e) { record('awake', 'video blocked: ' + (e.message || e)); }
  const a = $('keepalive');
  if (!a.getAttribute('src')) a.src = 'media/silence.mp3';
  a.volume = 0.01; a.play().catch(() => {});
}
function stopAwake() {
  if (awakeVideo) { try { awakeVideo.pause(); awakeVideo.remove(); } catch {} awakeVideo = null; }
  applyKeepAlive();   // back to the user's own "Prevent screensaver" setting (off by default)
}

async function playPrayer(prayer, mode = 'full', countdownUntil = null) {
  try { if (window.__ptv) window.__ptv.post({ phase: 'playPrayer', prayer: prayer, mode: mode, cd: !!countdownUntil }); } catch (e) {}
  const c = { ...S.sequence[prayer] };
  if (mode === 'adhan') c.duaaEnabled = false, c.extras = [];
  if (mode === 'duaa') c.adhan = null, c.extras = [], c.delayBeforeDuaa = 0;
  $('seq-prayer').textContent = S.lang === 'ar' ? PRAYER_AR[prayer] : `${t(prayer)}  ${PRAYER_AR[prayer]}`;
  guard.touch();
  record('play', `${prayer} ${mode}`);
  const t0 = Date.now();
  startAwake();  // fire-and-forget: OLED guard must never block the sequence
  try { if (window.__ptv) window.__ptv.post({ phase: 'calling-seq.run', adhan: c.adhan }); } catch (e) {}
  try { await seq.run(prayer, c, seqLabels(), countdownUntil ? { countdownUntil } : {}); }
  finally { stopAwake(); }
  record('play-done', `${prayer} after ${Math.round((Date.now() - t0) / 1000)}s`);
  if (S.piUrl) fetch(S.piUrl.replace(/\/$/, '') + '/done', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ prayer, mode, seconds: Math.round((Date.now() - t0) / 1000) }) }).catch(() => {});
  guard.touch();
  tick(); renderHadith();
}

// ---------- scheduler (Phase 4) ----------
const scheduler = new Scheduler(
  () => computeTimes(ymdInZone(new Date(), S.location.timeZone), cfg()).times,
  () => { const d = ymdInZone(new Date(), S.location.timeZone); return `${d.year}-${d.month}-${d.day}`; },
  (prayer, at) => { record('fire', prayer + (document.hidden ? ' (hidden!)' : '')); if (S.autoAdhan && S.sequence[prayer].enabled && !seq.isRunning()) playPrayer(prayer, 'full', at.getTime() > Date.now() ? at : null); }
);
scheduler.start();

// ---------- periodic chime ----------
let lastChimeSlot = -1;
function chimeCheck(now) {
  const c = S.chime; if (!c || !c.enabled) return;
  const mins = Math.floor(now.getTime() / 60000);
  if (mins % c.everyMinutes !== 0) return;
  if (mins === lastChimeSlot) return;
  lastChimeSlot = mins;
  if (seq.isRunning() || isQuiet()) return;          // never over an Adhan, never in quiet hours
  const a = new Audio(c.src); a.volume = c.volume;
  a.play().then(() => record('chime')).catch(e => record('chime-blocked', e.message));
}

// ---------- simulation menu ----------
const SIM_ITEMS = PRAYERS.flatMap(p => [{ p, mode: 'full' }, { p, mode: 'adhan' }, { p, mode: 'duaa' }]);
function renderSim() {
  simFocus = Math.max(0, Math.min(simFocus, SIM_ITEMS.length - 1));
  $('sim-list').innerHTML = SIM_ITEMS.map((it, i) => {
    const label = it.mode === 'full' ? `${t(it.p)} — ${t('sim_full')}` : `${t(it.p)} — ${t(it.mode === 'adhan' ? 'sim_adhan_only' : 'sim_duaa_only')}`;
    return `<div class="setting ${i === simFocus ? 'focus' : ''} ${it.mode !== 'full' ? 'sub' : ''}"><span>${label}</span><span class="val">▶</span></div>`;
  }).join('');
  keepFocusVisible($('sim-list'));
}
function toggleSim(open) { simOpen = open; $('sim').classList.toggle('hidden', !open); if (open) renderSim(); }

// ---------- diagnostics (key 0) ----------
function renderDiag() {
  const rows = getLog().slice(-30).map(r => `<div class="k-${r.kind}">${r.ts}  ${r.kind.padEnd(10)} ${r.detail}</div>`).join('');
  $('diag-log').innerHTML = rows || '(no events yet)';
}
function toggleDiag(open) { diagOpen = open; $('diag').classList.toggle('hidden', !open); if (open) renderDiag(); }

// ---------- keep-alive (silent audio) ----------
function applyKeepAlive() {
  const a = $('keepalive');
  if (S.keepAlive) {
    if (!a.getAttribute('src')) a.src = 'media/silence.mp3';   // real file: the TV player rejects blob/WAV sources
    a.volume = 0.01;
    a.play().then(() => record('keepalive', 'playing')).catch(e => record('keepalive-blocked', e.message));
  } else { a.pause(); }
}

// ---------- remote control ----------
document.addEventListener('keydown', e => {
  guard.touch();
  const raw = e.keyCode;
  // Normalise Back across TV platforms: VIDAA=8, Tizen=10009, Esc=27, webOS=461
  const k = (raw === 8 || raw === 10009 || raw === 27 || raw === 461) ? KEYS.BACK : raw;
  if (seq.isRunning()) {                      // playback overlay: Back stops, everything else ignored
    if (k === KEYS.BACK) seq.cancel();
    e.preventDefault(); return;
  }
  if (diagOpen) {
    if (k === KEYS.BACK || k === 48) toggleDiag(false);
    else if (k === KEYS.OK) { $('diag-log').textContent = 'Running probes…'; runProbes(() => renderDiag()); }
    else if (k === KEYS.GREEN) { clearLog(); renderDiag(); }
    e.preventDefault(); return;
  }
  if (simOpen) {
    if (k === KEYS.BACK || k === KEYS.GREEN) toggleSim(false);
    else if (k === KEYS.UP) { simFocus--; renderSim(); }
    else if (k === KEYS.DOWN) { simFocus++; renderSim(); }
    else if (k === KEYS.OK) { const it = SIM_ITEMS[simFocus]; toggleSim(false); playPrayer(it.p, it.mode, it.mode === 'full' ? new Date(Date.now() + 30000) : null); }
    e.preventDefault(); return;
  }
  if (settingsOpen) {
    if (k === KEYS.BACK || k === KEYS.BLUE) { toggleSettings(false); e.preventDefault(); return; }
    if (k === KEYS.UP) settingsFocus--; else if (k === KEYS.DOWN) settingsFocus++;
    else if (k === KEYS.LEFT) changeSetting(-1); else if (k === KEYS.RIGHT || k === KEYS.OK) changeSetting(1);
    renderSettings(); e.preventDefault(); return;
  }
  switch (k) {
    case KEYS.BLUE: toggleSettings(true); break;
    case KEYS.GREEN: toggleSim(true); break;
    case 48: toggleDiag(true); break; // '0' key
    case KEYS.YELLOW: S.lang = S.lang === 'en' ? 'ar' : 'en'; saveSettings(S); applyLang(); tick(); renderHadith(); break;
    case KEYS.RED: hadithHidden = !hadithHidden; renderHadith(); break;
    case KEYS.LEFT: hadithBrowseOffset--; renderHadith(); break;
    case KEYS.RIGHT: hadithBrowseOffset++; renderHadith(); break;
    case KEYS.BACK: e.preventDefault(); break; // never exit on Back; this is a dashboard
    default: return;
  }
  e.preventDefault();
});

// ---------- launch parameters (used later by the Raspberry Pi; harmless otherwise) ----------
// ares-launch -d tv com.ahmad.prayertv -p '{"action":"play","prayer":"fajr","countdown":30}'
/** Schedule export for the Raspberry Pi: today + tomorrow prayer times (ISO, with offsets applied),
 *  per-prayer TV master volume and enabled flags. Written to the app's settings-service slot and to
 *  localStorage; the Pi reads it back over the TV's control API (see pi/prayerpi.py). */
function buildSchedule() {
  const days = [];
  for (let d = 0; d < 2; d++) {
    const ymd = ymdInZone(new Date(Date.now() + d * 86400000), S.location.timeZone);
    const tt = computeTimes(ymd, cfg());
    days.push({ day: `${ymd.year}-${String(ymd.month).padStart(2, '0')}-${String(ymd.day).padStart(2, '0')}`,
      times: Object.fromEntries(PRAYERS.map(p => [p, tt.times[p].toISOString()])) });
  }
  return { version: 1, generated: new Date().toISOString(), city: S.location.label, timeZone: S.location.timeZone, method: S.method,
    autoAdhan: S.autoAdhan, tvVolume: S.tvVolume,
    enabled: Object.fromEntries(PRAYERS.map(p => [p, !!S.sequence[p].enabled])),
    countdownSeconds: 30, days };
}
async function publishSchedule() {
  const sched = buildSchedule();
  try { localStorage.setItem('prayertv.schedule.v1', JSON.stringify(sched)); } catch {}
  // Push it to the Raspberry Pi listener (the TV allows no inbound reads from a sideloaded app, so the app pushes).
  if (S.piUrl) {
    try {
      const r = await fetch(S.piUrl.replace(/\/$/, '') + '/schedule', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(sched) });
      record('schedule', r.ok ? 'pushed to Pi' : 'Pi replied ' + r.status);
    } catch (e) { record('schedule', 'Pi unreachable: ' + (e.message || e).slice(0, 60)); }
  }
  return sched;
}

function handleLaunchParams(p) {
  try { if (typeof p === 'string') p = JSON.parse(p); } catch { return; }
  if (!p || !p.action) return;
  record('launch-param', JSON.stringify(p));
  if (p.action === 'schedule') { publishSchedule(); return; }
  if (p.action !== 'play' || !PRAYERS.includes(p.prayer)) return;
  const cd = Number(p.countdown) || 0;
  if (seq.isRunning()) return;
  // The Pi is driving this prayer: mark it fired so the app's own scheduler won't play it a second time.
  scheduler.markFired(p.prayer, scheduler.getDayKey());
  playPrayer(p.prayer, p.mode || 'full', cd > 0 ? new Date(Date.now() + cd * 1000) : null);
}
document.addEventListener('webOSRelaunch', e => handleLaunchParams(e.detail));
try { if (window.webOSSystem && webOSSystem.launchParams) handleLaunchParams(webOSSystem.launchParams); } catch {}

// ---------- boot ----------
installLifecycleTracking();
setTimeout(publishSchedule, 3000); setInterval(publishSchedule, 6 * 3600 * 1000);
applyKeepAlive();
onVisibility(visible => { if (visible) { tick(); applyKeepAlive(); } });
applyLang();
let downloading = false;
async function ensureLibraries(force = false) {
  if (downloading) return;
  if (!force && librariesLoaded()) return;
  downloading = true;
  const w = $('devmode-warning');
  const show = m => { w.textContent = m; w.classList.remove('hidden'); };
  try {
    show(t('lib_downloading'));
    const n = await downloadLibraries(m => show(m + '  (' + new Date().toLocaleTimeString() + ')'));
    show(`${t('lib_done')}: ${n.hadith} Hadith, ${n.verses} ${t('verses')}`);
    hadithIdx = -1; verseKey = ''; renderHadith(); renderVerse();
    setTimeout(() => w.classList.add('hidden'), 60000);
  } catch (e) {
    show(`${t('lib_failed')}: ${e.message || e}`);   // stays visible until the next attempt
    if (!force) setTimeout(() => ensureLibraries(), 10 * 60 * 1000); // retry in 10 min (e.g. Wi-Fi not up yet)
  } finally { downloading = false; }
}
Promise.all([loadHadith(), loadVerses()]).then(() => { renderHadith(); verseKey = ''; renderVerse(); ensureLibraries(); });
tick();
setInterval(tick, 1000);
