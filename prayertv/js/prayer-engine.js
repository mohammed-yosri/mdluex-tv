// prayer-engine.js — offline prayer-time calculation (no network needed).
// Standard solar algorithm as used by PrayTimes/adhan libraries.
// Times are computed for a calendar day in the given IANA time zone.

export const METHODS = {
  ISNA:    { name: 'ISNA',               fajr: 15,   isha: 15 },
  MWL:     { name: 'Muslim World League', fajr: 18,   isha: 17 },
  Egypt:   { name: 'Egyptian',           fajr: 19.5, isha: 17.5 },
  Karachi: { name: 'Karachi',            fajr: 18,   isha: 18 },
  UmmAlQura:{ name: 'Umm al-Qura',       fajr: 18.5, ishaMinutes: 90 },
};

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

function julianDay(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = rad((357.529 + 0.98560028 * D) % 360);
  const q = (280.459 + 0.98564736 * D) % 360;
  const L = rad((q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360);
  const e = rad(23.439 - 0.00000036 * D);
  const RA = deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15;
  const decl = deg(Math.asin(Math.sin(e) * Math.sin(L)));
  const eqt = q / 15 - ((RA % 24) + 24) % 24;
  return { decl, eqt };
}

// UTC offset (hours) of a time zone on a given day, via Intl (handles DST).
export function tzOffsetHours(date, timeZone) {
  return -date.getTimezoneOffset() / 60;   // device-local offset (set the TV to the target city)
}

/**
 * Compute prayer times.
 * @param {{year,month,day}} ymd  calendar day in the target time zone (month 1-12)
 * @param {object} cfg { lat, lng, timeZone, method, asr: 'standard'|'hanafi',
 *                       highLat: 'angle'|'midnight'|'seventh'|'none', offsets: {fajr:0,...} }
 * @returns {{times: {fajr: Date, sunrise: Date, ...}, local: {fajr:'06:16',...}}}
 */
export function computeTimes(ymd, cfg) {
  const method = METHODS[cfg.method] || METHODS.ISNA;
  const noonUTCguess = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 12));
  const tz = tzOffsetHours(noonUTCguess, cfg.timeZone);
  const jd = julianDay(ymd.year, ymd.month, ymd.day) - cfg.lng / 360;
  const { decl, eqt } = sunPosition(jd);
  const lat = cfg.lat;

  const noon = ((12 + tz - cfg.lng / 15 - eqt) % 24 + 24) % 24;
  const hourAngle = angle => {
    const v = (-Math.sin(rad(angle)) - Math.sin(rad(lat)) * Math.sin(rad(decl))) /
              (Math.cos(rad(lat)) * Math.cos(rad(decl)));
    if (v <= -1 || v >= 1) return NaN;         // sun never reaches that angle today
    return deg(Math.acos(v)) / 15;
  };
  const asrAngle = f => -deg(Math.atan(1 / (f + Math.tan(Math.abs(rad(lat - decl))))));

  const sunrise = noon - hourAngle(0.833);
  const sunset  = noon + hourAngle(0.833);
  let fajr = noon - hourAngle(method.fajr);
  let isha = method.ishaMinutes ? sunset + method.ishaMinutes / 60 : noon + hourAngle(method.isha);
  const asr = noon + hourAngle(asrAngle(cfg.asr === 'hanafi' ? 2 : 1));

  // High-latitude adjustment (Calgary, 51°N: twilight can fail in June/July).
  const night = (24 - sunset) + sunrise;
  const portion = angle => {
    if (cfg.highLat === 'midnight') return night / 2;
    if (cfg.highLat === 'seventh')  return night / 7;
    return (angle / 60) * night;               // 'angle' (default)
  };
  if (cfg.highLat !== 'none') {
    const fp = portion(method.fajr), ip = portion(method.isha || 17);
    if (isNaN(fajr) || (sunrise - fajr) > fp) fajr = sunrise - fp;
    if (isNaN(isha) || (isha - sunset) > ip)  isha = sunset + ip;
  }

  const raw = { fajr, sunrise, dhuhr: noon, asr, maghrib: sunset, isha };
  const offsets = cfg.offsets || {};
  const times = {}, local = {};
  for (const k of Object.keys(raw)) {
    let h = raw[k] + (offsets[k] || 0) / 60;
    // Build a Date for that local time via UTC minus the tz offset.
    const totalMin = Math.round(h * 60);
    const d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 0, totalMin) - tz * 3600000);
    times[k] = d;
    local[k] = String(Math.floor(totalMin / 60)).padStart(2, '0') + ':' + String(totalMin % 60).padStart(2, '0');
  }
  return { times, local };
}

/** Calendar {year,month,day} of a Date in a time zone. */
export function ymdInZone(date, timeZone) {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/** Islamic night times: night runs from today's Maghrib to tomorrow's Fajr.
 *  Returns { midnight, firstThirdEnd, lastThirdStart } as Dates, plus local strings. */
export function nightTimes(ymd, cfg) {
  const today = computeTimes(ymd, cfg);
  const tmrUTC = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + 1, 12));
  const tmr = ymdInZone(tmrUTC, cfg.timeZone);
  const tomorrow = computeTimes(tmr, cfg);
  const start = today.times.maghrib.getTime(), end = tomorrow.times.fajr.getTime();
  const third = (end - start) / 3;
  const mk = t => new Date(Math.round(t / 60000) * 60000);
  return { maghrib: today.times.maghrib, fajrNext: tomorrow.times.fajr,
           firstThirdEnd: mk(start + third), midnight: mk(start + (end - start) / 2), lastThirdStart: mk(start + 2 * third) };
}

/** Next prayer at or after `now`, looking into tomorrow if today's are all past. */
export function nextPrayer(now, cfg) {
  const today = ymdInZone(now, cfg.timeZone);
  const t = computeTimes(today, cfg);
  for (const p of PRAYERS) if (t.times[p] > now) return { name: p, at: t.times[p], today: t };
  const tmr = ymdInZone(new Date(now.getTime() + 86400000), cfg.timeZone);
  const t2 = computeTimes(tmr, cfg);
  return { name: 'fajr', at: t2.times.fajr, today: t, tomorrow: true };
}
