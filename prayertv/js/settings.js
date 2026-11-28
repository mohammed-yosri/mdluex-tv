import { CITIES } from './cities.js';
// settings.js — persisted user settings with safe defaults.
const KEY = 'prayertv.settings.v2';

export const DEFAULTS = {
  lang: 'en',                  // 'en' | 'ar'
  method: 'Egypt',
  asr: 'standard',             // 'standard' | 'hanafi'
  highLat: 'angle',            // 'angle' | 'midnight' | 'seventh' | 'none'
  offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  hijriOffset: 0,              // manual ±days
  clock24: false,
  hadithMode: 'both',          // 'both' | 'ar' | 'en' | 'off'
  hadithRotate: 'prayer',      // 'prayer' | 'daily' | 'hourly'
  idleDimMinutes: 10,          // dim after N minutes without remote input (0 = never)
  idleDimLevel: 0.5,           // 0..0.9 how dark
  pixelShift: true,
  showVerse: true,
  showNight: true,
  autoAdhan: true,
  piUrl: 'http://prayerpi.local:8750',   // Raspberry Pi listener (blank = none)
  tvVolume: { fajr: 8, dhuhr: 10, asr: 10, maghrib: 10, isha: 10 },   // TV master volume set by the Raspberry Pi (not used by the app itself)
  keepAlive: false,            // off: let LG's own screensaver/OLED protection run. Turn on to block it with silent audio.
  quiet: { enabled: true, start: 23, end: 6, dimLevel: 0.85 },   // quiet hours: no chime, stronger dim
  chime: { enabled: true, everyMinutes: 30, volume: 0.6, src: 'media/chime.mp3' },             // master switch for scheduled playback
  sequence: null,              // per-prayer playback config; null = DEFAULT_SEQUENCE from sequencer.js
  // Alberta Time = UTC-6 year-round since Nov 1 2026. The TV's tz tables for America/Edmonton may be stale,
  // so we use America/Regina (also UTC-6 year-round, stable for decades) to get the same wall clock reliably.
  cityId: 'cairo',
  location: { lat: 30.0444, lng: 31.2357, timeZone: 'Africa/Cairo', label: 'Cairo' },
};

function deepMerge(a, b) {
  const out = { ...a };
  for (const k of Object.keys(b || {})) {
    out[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? deepMerge(a[k] || {}, b[k]) : b[k];
  }
  return out;
}

export function loadSettings() {
  let s;
  try { s = deepMerge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { s = deepMerge(DEFAULTS, {}); }
  // v0.9.2 migration: TV master volume for Dhuhr/Asr/Maghrib/Isha 15 → 10 (only where still on the old default)
  if ((s.settingsVersion || 0) < 2) {
    for (const p of ['dhuhr', 'asr', 'maghrib', 'isha']) if (s.tvVolume[p] === 15) s.tvVolume[p] = 10;
    s.settingsVersion = 2; saveSettings(s);
  }
  return s;
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

// Definitions drive the on-screen settings list. Each has get/set over the settings object.
export function settingDefs(t) {
  const cyc = (list) => ({ type: 'cycle', list });
  const num = (min, max, step) => ({ type: 'num', min, max, step });
  return [
    { id: 'openQuran', label: t('s_quran'), type: 'action' },
    { id: 'lang', label: t('s_lang'), ...cyc(['en', 'ar']), show: v => v === 'ar' ? 'العربية' : 'English' },
    { id: 'cityId', label: t('s_city'), ...cyc(CITIES.map(c => c.id)), show: v => (CITIES.find(c => c.id === v) || CITIES[0]).label },
    { id: 'method', label: t('s_method'), ...cyc(['ISNA', 'MWL', 'Egypt', 'Karachi', 'UmmAlQura']) },
    { id: 'asr', label: t('s_asr'), ...cyc(['standard', 'hanafi']), show: v => t('asr_' + v) },
    { id: 'highLat', label: t('s_highlat'), ...cyc(['angle', 'midnight', 'seventh', 'none']), show: v => t('hl_' + v) },
    { id: 'offsets.fajr', label: t('off_fajr'), ...num(-30, 30, 1), show: v => (v > 0 ? '+' : '') + v + ' min' },
    { id: 'offsets.dhuhr', label: t('off_dhuhr'), ...num(-30, 30, 1), show: v => (v > 0 ? '+' : '') + v + ' min' },
    { id: 'offsets.asr', label: t('off_asr'), ...num(-30, 30, 1), show: v => (v > 0 ? '+' : '') + v + ' min' },
    { id: 'offsets.maghrib', label: t('off_maghrib'), ...num(-30, 30, 1), show: v => (v > 0 ? '+' : '') + v + ' min' },
    { id: 'offsets.isha', label: t('off_isha'), ...num(-30, 30, 1), show: v => (v > 0 ? '+' : '') + v + ' min' },
    { id: 'hijriOffset', label: t('s_hijri'), ...num(-3, 3, 1), show: v => (v > 0 ? '+' : '') + v + ' ' + t('days') },
    { id: 'clock24', label: t('s_clock'), ...cyc([false, true]), show: v => v ? '24h' : '12h' },
    { id: 'showVerse', label: t('s_verse'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'showNight', label: t('s_night'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'downloadLib', label: t('s_download_lib'), type: 'action' },
    { id: 'hadithMode', label: t('s_hadith'), ...cyc(['both', 'ar', 'en', 'off']), show: v => t('hm_' + v) },
    { id: 'hadithRotate', label: t('s_hadith_rotate'), ...cyc(['prayer', 'daily', 'hourly']), show: v => t('hr_' + v) },
    { id: 'idleDimMinutes', label: t('s_dim'), ...num(0, 60, 5), show: v => v === 0 ? t('never') : v + ' min' },
    { id: 'idleDimLevel', label: t('s_dim_level'), ...num(0.2, 0.9, 0.1), show: v => Math.round(v * 100) + '%' },
    { id: 'pixelShift', label: t('s_shift'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'quiet.enabled', label: t('s_quiet'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'quiet.start', label: t('s_quiet_start'), ...num(0, 23, 1), show: v => String(v).padStart(2, '0') + ':00', sub: true },
    { id: 'quiet.end', label: t('s_quiet_end'), ...num(0, 23, 1), show: v => String(v).padStart(2, '0') + ':00', sub: true },
    { id: 'quiet.dimLevel', label: t('s_quiet_dim'), ...num(0.3, 0.95, 0.05), show: v => Math.round(v * 100) + '%', sub: true },
    { id: 'chime.enabled', label: t('s_chime'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'chime.everyMinutes', label: t('s_chime_every'), ...cyc([15, 30, 60]), show: v => v + ' min', sub: true },
    { id: 'chime.volume', label: t('s_chime_vol'), ...num(0.1, 1, 0.1), show: v => Math.round(v * 100) + '%', sub: true },
    { id: 'keepAlive', label: t('s_keepalive'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    { id: 'autoAdhan', label: t('sched_on'), ...cyc([true, false]), show: v => v ? t('on') : t('off') },
    ...['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].flatMap(p => [
      { id: `sequence.${p}.enabled`, label: `${t(p)} · ${t('sq_enabled')}`, ...cyc([true, false]), show: v => v ? t('on') : t('off') },
      { id: `tvVolume.${p}`, label: `${t(p)} · ${t('sq_tv_volume')}`, ...num(0, 100, 1), show: v => v, sub: true },
      { id: `sequence.${p}.volume`, label: `${t(p)} · ${t('sq_volume')}`, ...num(0.1, 1, 0.1), show: v => Math.round(v * 100) + '%', sub: true },
      { id: `sequence.${p}.duaaVolume`, label: `${t(p)} · ${t('sq_duaa_volume')}`, ...num(0.1, 1, 0.1), show: v => Math.round(v * 100) + '%', sub: true },
      { id: `sequence.${p}.duaaEnabled`, label: `${t(p)} · ${t('sq_duaa')}`, ...cyc([true, false]), show: v => v ? t('on') : t('off'), sub: true },
      { id: `sequence.${p}.delayBeforeDuaa`, label: `${t(p)} · ${t('sq_delay')}`, ...num(0, 600, 15), show: v => v + ' ' + t('sec'), sub: true },
    ]),
  ];
}

export function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
export function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (const k of ks.slice(0, -1)) o = o[k] = o[k] ?? {};
  o[ks[ks.length - 1]] = val;
}
