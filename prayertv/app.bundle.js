(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // js/prayer-engine.js
  var METHODS = {
    ISNA: { name: "ISNA", fajr: 15, isha: 15 },
    MWL: { name: "Muslim World League", fajr: 18, isha: 17 },
    Egypt: { name: "Egyptian", fajr: 19.5, isha: 17.5 },
    Karachi: { name: "Karachi", fajr: 18, isha: 18 },
    UmmAlQura: { name: "Umm al-Qura", fajr: 18.5, ishaMinutes: 90 }
  };
  var PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  var rad = (d) => d * Math.PI / 180;
  var deg = (r) => r * 180 / Math.PI;
  function julianDay(y, m, d) {
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    const D = jd - 2451545;
    const g = rad((357.529 + 0.98560028 * D) % 360);
    const q = (280.459 + 0.98564736 * D) % 360;
    const L = rad((q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360);
    const e = rad(23.439 - 36e-8 * D);
    const RA = deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15;
    const decl = deg(Math.asin(Math.sin(e) * Math.sin(L)));
    const eqt = q / 15 - (RA % 24 + 24) % 24;
    return { decl, eqt };
  }
  function tzOffsetHours(date, timeZone) {
    return -date.getTimezoneOffset() / 60;
  }
  function computeTimes(ymd, cfg2) {
    const method = METHODS[cfg2.method] || METHODS.ISNA;
    const noonUTCguess = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 12));
    const tz = tzOffsetHours(noonUTCguess, cfg2.timeZone);
    const jd = julianDay(ymd.year, ymd.month, ymd.day) - cfg2.lng / 360;
    const { decl, eqt } = sunPosition(jd);
    const lat = cfg2.lat;
    const noon = ((12 + tz - cfg2.lng / 15 - eqt) % 24 + 24) % 24;
    const hourAngle = (angle) => {
      const v = (-Math.sin(rad(angle)) - Math.sin(rad(lat)) * Math.sin(rad(decl))) / (Math.cos(rad(lat)) * Math.cos(rad(decl)));
      if (v <= -1 || v >= 1) return NaN;
      return deg(Math.acos(v)) / 15;
    };
    const asrAngle = (f) => -deg(Math.atan(1 / (f + Math.tan(Math.abs(rad(lat - decl))))));
    const sunrise = noon - hourAngle(0.833);
    const sunset = noon + hourAngle(0.833);
    let fajr = noon - hourAngle(method.fajr);
    let isha = method.ishaMinutes ? sunset + method.ishaMinutes / 60 : noon + hourAngle(method.isha);
    const asr = noon + hourAngle(asrAngle(cfg2.asr === "hanafi" ? 2 : 1));
    const night = 24 - sunset + sunrise;
    const portion = (angle) => {
      if (cfg2.highLat === "midnight") return night / 2;
      if (cfg2.highLat === "seventh") return night / 7;
      return angle / 60 * night;
    };
    if (cfg2.highLat !== "none") {
      const fp = portion(method.fajr), ip = portion(method.isha || 17);
      if (isNaN(fajr) || sunrise - fajr > fp) fajr = sunrise - fp;
      if (isNaN(isha) || isha - sunset > ip) isha = sunset + ip;
    }
    const raw = { fajr, sunrise, dhuhr: noon, asr, maghrib: sunset, isha };
    const offsets = cfg2.offsets || {};
    const times = {}, local = {};
    for (const k of Object.keys(raw)) {
      let h = raw[k] + (offsets[k] || 0) / 60;
      const totalMin = Math.round(h * 60);
      const d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 0, totalMin) - tz * 36e5);
      times[k] = d;
      local[k] = String(Math.floor(totalMin / 60)).padStart(2, "0") + ":" + String(totalMin % 60).padStart(2, "0");
    }
    return { times, local };
  }
  function ymdInZone(date, timeZone) {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  }
  function nightTimes(ymd, cfg2) {
    const today = computeTimes(ymd, cfg2);
    const tmrUTC = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + 1, 12));
    const tmr = ymdInZone(tmrUTC, cfg2.timeZone);
    const tomorrow = computeTimes(tmr, cfg2);
    const start = today.times.maghrib.getTime(), end = tomorrow.times.fajr.getTime();
    const third = (end - start) / 3;
    const mk = (t2) => new Date(Math.round(t2 / 6e4) * 6e4);
    return {
      maghrib: today.times.maghrib,
      fajrNext: tomorrow.times.fajr,
      firstThirdEnd: mk(start + third),
      midnight: mk(start + (end - start) / 2),
      lastThirdStart: mk(start + 2 * third)
    };
  }
  function nextPrayer(now, cfg2) {
    const today = ymdInZone(now, cfg2.timeZone);
    const t2 = computeTimes(today, cfg2);
    for (const p of PRAYERS) if (t2.times[p] > now) return { name: p, at: t2.times[p], today: t2 };
    const tmr = ymdInZone(new Date(now.getTime() + 864e5), cfg2.timeZone);
    const t22 = computeTimes(tmr, cfg2);
    return { name: "fajr", at: t22.times.fajr, today: t2, tomorrow: true };
  }

  // js/cities.js
  var CITIES = [
    // Canada
    { id: "calgary", label: "Calgary, AB", lat: 51.0447, lng: -114.0719, tz: "America/Regina", method: "ISNA" },
    { id: "edmonton", label: "Edmonton, AB", lat: 53.5461, lng: -113.4938, tz: "America/Regina", method: "ISNA" },
    { id: "vancouver", label: "Vancouver, BC", lat: 49.2827, lng: -123.1207, tz: "America/Vancouver", method: "ISNA" },
    { id: "saskatoon", label: "Saskatoon, SK", lat: 52.1332, lng: -106.67, tz: "America/Regina", method: "ISNA" },
    { id: "winnipeg", label: "Winnipeg, MB", lat: 49.8951, lng: -97.1384, tz: "America/Winnipeg", method: "ISNA" },
    { id: "toronto", label: "Toronto, ON", lat: 43.6532, lng: -79.3832, tz: "America/Toronto", method: "ISNA" },
    { id: "ottawa", label: "Ottawa, ON", lat: 45.4215, lng: -75.6972, tz: "America/Toronto", method: "ISNA" },
    { id: "montreal", label: "Montr\xE9al, QC", lat: 45.5017, lng: -73.5673, tz: "America/Toronto", method: "ISNA" },
    { id: "halifax", label: "Halifax, NS", lat: 44.6488, lng: -63.5752, tz: "America/Halifax", method: "ISNA" },
    // USA
    { id: "newyork", label: "New York, NY", lat: 40.7128, lng: -74.006, tz: "America/New_York", method: "ISNA" },
    { id: "chicago", label: "Chicago, IL", lat: 41.8781, lng: -87.6298, tz: "America/Chicago", method: "ISNA" },
    { id: "houston", label: "Houston, TX", lat: 29.7604, lng: -95.3698, tz: "America/Chicago", method: "ISNA" },
    { id: "dallas", label: "Dallas, TX", lat: 32.7767, lng: -96.797, tz: "America/Chicago", method: "ISNA" },
    { id: "detroit", label: "Detroit, MI", lat: 42.3314, lng: -83.0458, tz: "America/Detroit", method: "ISNA" },
    { id: "losangeles", label: "Los Angeles, CA", lat: 34.0522, lng: -118.2437, tz: "America/Los_Angeles", method: "ISNA" },
    { id: "seattle", label: "Seattle, WA", lat: 47.6062, lng: -122.3321, tz: "America/Los_Angeles", method: "ISNA" },
    { id: "minneapolis", label: "Minneapolis, MN", lat: 44.9778, lng: -93.265, tz: "America/Chicago", method: "ISNA" },
    { id: "washington", label: "Washington, DC", lat: 38.9072, lng: -77.0369, tz: "America/New_York", method: "ISNA" },
    // UK / Europe
    { id: "london", label: "London, UK", lat: 51.5074, lng: -0.1278, tz: "Europe/London", method: "MWL" },
    { id: "birmingham", label: "Birmingham, UK", lat: 52.4862, lng: -1.8904, tz: "Europe/London", method: "MWL" },
    { id: "manchester", label: "Manchester, UK", lat: 53.4808, lng: -2.2426, tz: "Europe/London", method: "MWL" },
    { id: "paris", label: "Paris, France", lat: 48.8566, lng: 2.3522, tz: "Europe/Paris", method: "MWL" },
    { id: "berlin", label: "Berlin, Germany", lat: 52.52, lng: 13.405, tz: "Europe/Berlin", method: "MWL" },
    { id: "amsterdam", label: "Amsterdam, NL", lat: 52.3676, lng: 4.9041, tz: "Europe/Amsterdam", method: "MWL" },
    { id: "brussels", label: "Brussels, BE", lat: 50.8503, lng: 4.3517, tz: "Europe/Brussels", method: "MWL" },
    { id: "stockholm", label: "Stockholm, SE", lat: 59.3293, lng: 18.0686, tz: "Europe/Stockholm", method: "MWL" },
    { id: "istanbul", label: "Istanbul, T\xFCrkiye", lat: 41.0082, lng: 28.9784, tz: "Europe/Istanbul", method: "MWL" },
    // Middle East / Africa
    { id: "makkah", label: "Makkah, KSA", lat: 21.3891, lng: 39.8579, tz: "Asia/Riyadh", method: "UmmAlQura" },
    { id: "madinah", label: "Madinah, KSA", lat: 24.5247, lng: 39.5692, tz: "Asia/Riyadh", method: "UmmAlQura" },
    { id: "riyadh", label: "Riyadh, KSA", lat: 24.7136, lng: 46.6753, tz: "Asia/Riyadh", method: "UmmAlQura" },
    { id: "jeddah", label: "Jeddah, KSA", lat: 21.4858, lng: 39.1925, tz: "Asia/Riyadh", method: "UmmAlQura" },
    { id: "dubai", label: "Dubai, UAE", lat: 25.2048, lng: 55.2708, tz: "Asia/Dubai", method: "MWL" },
    { id: "abudhabi", label: "Abu Dhabi, UAE", lat: 24.4539, lng: 54.3773, tz: "Asia/Dubai", method: "MWL" },
    { id: "doha", label: "Doha, Qatar", lat: 25.2854, lng: 51.531, tz: "Asia/Qatar", method: "MWL" },
    { id: "kuwait", label: "Kuwait City", lat: 29.3759, lng: 47.9774, tz: "Asia/Kuwait", method: "MWL" },
    { id: "muscat", label: "Muscat, Oman", lat: 23.588, lng: 58.3829, tz: "Asia/Muscat", method: "MWL" },
    { id: "amman", label: "Amman, Jordan", lat: 31.9454, lng: 35.9284, tz: "Asia/Amman", method: "MWL" },
    { id: "beirut", label: "Beirut, Lebanon", lat: 33.8938, lng: 35.5018, tz: "Asia/Beirut", method: "MWL" },
    { id: "damascus", label: "Damascus, Syria", lat: 33.5138, lng: 36.2765, tz: "Asia/Damascus", method: "MWL" },
    { id: "baghdad", label: "Baghdad, Iraq", lat: 33.3152, lng: 44.3661, tz: "Asia/Baghdad", method: "MWL" },
    { id: "jerusalem", label: "Al-Quds", lat: 31.7683, lng: 35.2137, tz: "Asia/Jerusalem", method: "MWL" },
    { id: "cairo", label: "Cairo, Egypt", lat: 30.0444, lng: 31.2357, tz: "Africa/Cairo", method: "Egypt" },
    { id: "alexandria", label: "Alexandria, Egypt", lat: 31.2001, lng: 29.9187, tz: "Africa/Cairo", method: "Egypt" },
    { id: "khartoum", label: "Khartoum, Sudan", lat: 15.5007, lng: 32.5599, tz: "Africa/Khartoum", method: "Egypt" },
    { id: "casablanca", label: "Casablanca, Morocco", lat: 33.5731, lng: -7.5898, tz: "Africa/Casablanca", method: "MWL" },
    { id: "algiers", label: "Algiers, Algeria", lat: 36.7538, lng: 3.0588, tz: "Africa/Algiers", method: "MWL" },
    { id: "tunis", label: "Tunis, Tunisia", lat: 36.8065, lng: 10.1815, tz: "Africa/Tunis", method: "MWL" },
    { id: "tripoli", label: "Tripoli, Libya", lat: 32.8872, lng: 13.1913, tz: "Africa/Tripoli", method: "MWL" },
    { id: "nairobi", label: "Nairobi, Kenya", lat: -1.2921, lng: 36.8219, tz: "Africa/Nairobi", method: "MWL" },
    { id: "lagos", label: "Lagos, Nigeria", lat: 6.5244, lng: 3.3792, tz: "Africa/Lagos", method: "MWL" },
    { id: "johannesburg", label: "Johannesburg, SA", lat: -26.2041, lng: 28.0473, tz: "Africa/Johannesburg", method: "MWL" },
    // South / Southeast Asia, Oceania
    { id: "karachi", label: "Karachi, Pakistan", lat: 24.8607, lng: 67.0011, tz: "Asia/Karachi", method: "Karachi" },
    { id: "lahore", label: "Lahore, Pakistan", lat: 31.5204, lng: 74.3587, tz: "Asia/Karachi", method: "Karachi" },
    { id: "islamabad", label: "Islamabad, Pakistan", lat: 33.6844, lng: 73.0479, tz: "Asia/Karachi", method: "Karachi" },
    { id: "delhi", label: "Delhi, India", lat: 28.6139, lng: 77.209, tz: "Asia/Kolkata", method: "Karachi" },
    { id: "mumbai", label: "Mumbai, India", lat: 19.076, lng: 72.8777, tz: "Asia/Kolkata", method: "Karachi" },
    { id: "hyderabad", label: "Hyderabad, India", lat: 17.385, lng: 78.4867, tz: "Asia/Kolkata", method: "Karachi" },
    { id: "dhaka", label: "Dhaka, Bangladesh", lat: 23.8103, lng: 90.4125, tz: "Asia/Dhaka", method: "Karachi" },
    { id: "kualalumpur", label: "Kuala Lumpur, MY", lat: 3.139, lng: 101.6869, tz: "Asia/Kuala_Lumpur", method: "MWL" },
    { id: "jakarta", label: "Jakarta, Indonesia", lat: -6.2088, lng: 106.8456, tz: "Asia/Jakarta", method: "MWL" },
    { id: "singapore", label: "Singapore", lat: 1.3521, lng: 103.8198, tz: "Asia/Singapore", method: "MWL" },
    { id: "sydney", label: "Sydney, Australia", lat: -33.8688, lng: 151.2093, tz: "Australia/Sydney", method: "MWL" },
    { id: "melbourne", label: "Melbourne, Australia", lat: -37.8136, lng: 144.9631, tz: "Australia/Melbourne", method: "MWL" }
  ];
  var cityById = (id) => CITIES.find((c) => c.id === id) || CITIES[0];

  // js/settings.js
  var KEY = "prayertv.settings.v2";
  var DEFAULTS = {
    lang: "en",
    // 'en' | 'ar'
    method: "Egypt",
    asr: "standard",
    // 'standard' | 'hanafi'
    highLat: "angle",
    // 'angle' | 'midnight' | 'seventh' | 'none'
    offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    hijriOffset: 0,
    // manual ±days
    clock24: false,
    hadithMode: "both",
    // 'both' | 'ar' | 'en' | 'off'
    hadithRotate: "prayer",
    // 'prayer' | 'daily' | 'hourly'
    idleDimMinutes: 10,
    // dim after N minutes without remote input (0 = never)
    idleDimLevel: 0.5,
    // 0..0.9 how dark
    pixelShift: true,
    showVerse: true,
    showNight: true,
    autoAdhan: true,
    piUrl: "http://prayerpi.local:8750",
    // Raspberry Pi listener (blank = none)
    tvVolume: { fajr: 8, dhuhr: 10, asr: 10, maghrib: 10, isha: 10 },
    // TV master volume set by the Raspberry Pi (not used by the app itself)
    keepAlive: false,
    // off: let LG's own screensaver/OLED protection run. Turn on to block it with silent audio.
    quiet: { enabled: true, start: 23, end: 6, dimLevel: 0.85 },
    // quiet hours: no chime, stronger dim
    chime: { enabled: true, everyMinutes: 30, volume: 0.6, src: "media/chime.mp3" },
    // master switch for scheduled playback
    sequence: null,
    // per-prayer playback config; null = DEFAULT_SEQUENCE from sequencer.js
    // Alberta Time = UTC-6 year-round since Nov 1 2026. The TV's tz tables for America/Edmonton may be stale,
    // so we use America/Regina (also UTC-6 year-round, stable for decades) to get the same wall clock reliably.
    cityId: "cairo",
    location: { lat: 30.0444, lng: 31.2357, timeZone: "Africa/Cairo", label: "Cairo" }
  };
  function deepMerge(a, b) {
    const out = __spreadValues({}, a);
    for (const k of Object.keys(b || {})) {
      out[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? deepMerge(a[k] || {}, b[k]) : b[k];
    }
    return out;
  }
  function loadSettings() {
    let s;
    try {
      s = deepMerge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (e) {
      s = deepMerge(DEFAULTS, {});
    }
    if ((s.settingsVersion || 0) < 2) {
      for (const p of ["dhuhr", "asr", "maghrib", "isha"]) if (s.tvVolume[p] === 15) s.tvVolume[p] = 10;
      s.settingsVersion = 2;
      saveSettings(s);
    }
    return s;
  }
  function saveSettings(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {
    }
  }
  function settingDefs(t2) {
    const cyc = (list) => ({ type: "cycle", list });
    const num = (min, max, step) => ({ type: "num", min, max, step });
    return [
      __spreadProps(__spreadValues({ id: "lang", label: t2("s_lang") }, cyc(["en", "ar"])), { show: (v) => v === "ar" ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "English" }),
      __spreadProps(__spreadValues({ id: "cityId", label: t2("s_city") }, cyc(CITIES.map((c) => c.id))), { show: (v) => (CITIES.find((c) => c.id === v) || CITIES[0]).label }),
      __spreadValues({ id: "method", label: t2("s_method") }, cyc(["ISNA", "MWL", "Egypt", "Karachi", "UmmAlQura"])),
      __spreadProps(__spreadValues({ id: "asr", label: t2("s_asr") }, cyc(["standard", "hanafi"])), { show: (v) => t2("asr_" + v) }),
      __spreadProps(__spreadValues({ id: "highLat", label: t2("s_highlat") }, cyc(["angle", "midnight", "seventh", "none"])), { show: (v) => t2("hl_" + v) }),
      __spreadProps(__spreadValues({ id: "offsets.fajr", label: t2("off_fajr") }, num(-30, 30, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " min" }),
      __spreadProps(__spreadValues({ id: "offsets.dhuhr", label: t2("off_dhuhr") }, num(-30, 30, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " min" }),
      __spreadProps(__spreadValues({ id: "offsets.asr", label: t2("off_asr") }, num(-30, 30, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " min" }),
      __spreadProps(__spreadValues({ id: "offsets.maghrib", label: t2("off_maghrib") }, num(-30, 30, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " min" }),
      __spreadProps(__spreadValues({ id: "offsets.isha", label: t2("off_isha") }, num(-30, 30, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " min" }),
      __spreadProps(__spreadValues({ id: "hijriOffset", label: t2("s_hijri") }, num(-3, 3, 1)), { show: (v) => (v > 0 ? "+" : "") + v + " " + t2("days") }),
      __spreadProps(__spreadValues({ id: "clock24", label: t2("s_clock") }, cyc([false, true])), { show: (v) => v ? "24h" : "12h" }),
      __spreadProps(__spreadValues({ id: "showVerse", label: t2("s_verse") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      __spreadProps(__spreadValues({ id: "showNight", label: t2("s_night") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      { id: "downloadLib", label: t2("s_download_lib"), type: "action" },
      __spreadProps(__spreadValues({ id: "hadithMode", label: t2("s_hadith") }, cyc(["both", "ar", "en", "off"])), { show: (v) => t2("hm_" + v) }),
      __spreadProps(__spreadValues({ id: "hadithRotate", label: t2("s_hadith_rotate") }, cyc(["prayer", "daily", "hourly"])), { show: (v) => t2("hr_" + v) }),
      __spreadProps(__spreadValues({ id: "idleDimMinutes", label: t2("s_dim") }, num(0, 60, 5)), { show: (v) => v === 0 ? t2("never") : v + " min" }),
      __spreadProps(__spreadValues({ id: "idleDimLevel", label: t2("s_dim_level") }, num(0.2, 0.9, 0.1)), { show: (v) => Math.round(v * 100) + "%" }),
      __spreadProps(__spreadValues({ id: "pixelShift", label: t2("s_shift") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      __spreadProps(__spreadValues({ id: "quiet.enabled", label: t2("s_quiet") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      __spreadProps(__spreadValues({ id: "quiet.start", label: t2("s_quiet_start") }, num(0, 23, 1)), { show: (v) => String(v).padStart(2, "0") + ":00", sub: true }),
      __spreadProps(__spreadValues({ id: "quiet.end", label: t2("s_quiet_end") }, num(0, 23, 1)), { show: (v) => String(v).padStart(2, "0") + ":00", sub: true }),
      __spreadProps(__spreadValues({ id: "quiet.dimLevel", label: t2("s_quiet_dim") }, num(0.3, 0.95, 0.05)), { show: (v) => Math.round(v * 100) + "%", sub: true }),
      __spreadProps(__spreadValues({ id: "chime.enabled", label: t2("s_chime") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      __spreadProps(__spreadValues({ id: "chime.everyMinutes", label: t2("s_chime_every") }, cyc([15, 30, 60])), { show: (v) => v + " min", sub: true }),
      __spreadProps(__spreadValues({ id: "chime.volume", label: t2("s_chime_vol") }, num(0.1, 1, 0.1)), { show: (v) => Math.round(v * 100) + "%", sub: true }),
      __spreadProps(__spreadValues({ id: "keepAlive", label: t2("s_keepalive") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      __spreadProps(__spreadValues({ id: "autoAdhan", label: t2("sched_on") }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
      ...["fajr", "dhuhr", "asr", "maghrib", "isha"].flatMap((p) => [
        __spreadProps(__spreadValues({ id: `sequence.${p}.enabled`, label: `${t2(p)} \xB7 ${t2("sq_enabled")}` }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off") }),
        __spreadProps(__spreadValues({ id: `tvVolume.${p}`, label: `${t2(p)} \xB7 ${t2("sq_tv_volume")}` }, num(0, 100, 1)), { show: (v) => v, sub: true }),
        __spreadProps(__spreadValues({ id: `sequence.${p}.volume`, label: `${t2(p)} \xB7 ${t2("sq_volume")}` }, num(0.1, 1, 0.1)), { show: (v) => Math.round(v * 100) + "%", sub: true }),
        __spreadProps(__spreadValues({ id: `sequence.${p}.duaaVolume`, label: `${t2(p)} \xB7 ${t2("sq_duaa_volume")}` }, num(0.1, 1, 0.1)), { show: (v) => Math.round(v * 100) + "%", sub: true }),
        __spreadProps(__spreadValues({ id: `sequence.${p}.duaaEnabled`, label: `${t2(p)} \xB7 ${t2("sq_duaa")}` }, cyc([true, false])), { show: (v) => v ? t2("on") : t2("off"), sub: true }),
        __spreadProps(__spreadValues({ id: `sequence.${p}.delayBeforeDuaa`, label: `${t2(p)} \xB7 ${t2("sq_delay")}` }, num(0, 600, 15)), { show: (v) => v + " " + t2("sec"), sub: true })
      ])
    ];
  }
  function getPath(obj, path) {
    return path.split(".").reduce((o, k) => o == null ? o : o[k], obj);
  }
  function setPath(obj, path, val) {
    var _a;
    const ks = path.split(".");
    let o = obj;
    for (const k of ks.slice(0, -1)) o = o[k] = (_a = o[k]) != null ? _a : {};
    o[ks[ks.length - 1]] = val;
  }

  // js/i18n.js
  var STR = {
    en: {
      next: "Next Prayer",
      fajr: "Fajr",
      sunrise: "Sunrise",
      dhuhr: "Dhuhr",
      asr: "Asr",
      maghrib: "Maghrib",
      isha: "Isha",
      hadith_title: "Hadith of the Day",
      hadith_none: "Hadith library not loaded yet \u2014 see status line below",
      hint_settings: "Settings",
      hint_lang: "Language",
      hint_hadith: "Hide Hadith",
      hint_browse: "Browse Hadith",
      settings_title: "Settings",
      settings_hint: "\u25B2 \u25BC choose  \xB7  \u25C0 \u25B6 change  \xB7  Back to close",
      s_lang: "Language",
      s_city: "City",
      s_method: "Calculation method",
      s_asr: "Asr method",
      s_highlat: "High-latitude rule",
      off_fajr: "Fajr offset",
      off_dhuhr: "Dhuhr offset",
      off_asr: "Asr offset",
      off_maghrib: "Maghrib offset",
      off_isha: "Isha offset",
      s_hijri: "Hijri adjustment",
      days: "days",
      s_clock: "Clock format",
      s_hadith: "Hadith display",
      s_hadith_rotate: "Hadith rotation",
      s_dim: "Dim when idle after",
      s_dim_level: "Dim strength",
      s_shift: "Pixel shift",
      never: "Never",
      on: "On",
      off: "Off",
      asr_standard: "Standard",
      asr_hanafi: "Hanafi",
      hl_angle: "Angle-based",
      hl_midnight: "Middle of night",
      hl_seventh: "One-seventh of night",
      hl_none: "None",
      hm_both: "Arabic + English",
      hm_ar: "Arabic only",
      hm_en: "English only",
      hm_off: "Hidden",
      hr_prayer: "After each prayer",
      hr_daily: "Daily",
      hr_hourly: "Hourly",
      verse_title: "Verse of the Day",
      s_verse: "Verse of the day",
      s_night: "Night times strip",
      night_mid: "Islamic midnight",
      night_last: "Last third begins",
      night_first: "First third ends",
      grade: "Grade",
      tomorrow: "tomorrow",
      until: "Time Until Adhan",
      hours: "Hours",
      minutes: "Minutes",
      seconds: "Seconds",
      in_: "in",
      sq_duaa_volume: "Duaa volume",
      s_quiet: "Quiet hours",
      s_quiet_start: "Quiet from",
      s_quiet_end: "Quiet until",
      s_quiet_dim: "Quiet-hours dim",
      verse_none: "Verse library not loaded yet \u2014 see status line below",
      s_download_lib: "Download Hadith & Quran library now",
      lib_downloading: "Downloading Hadith & Quran library\u2026",
      lib_done: "Library ready",
      lib_failed: "Library download failed",
      verses: "verses",
      s_keepalive: "Prevent screensaver (silent audio)",
      s_chime: "Chime",
      s_chime_every: "Chime every",
      s_chime_vol: "Chime volume",
      hint_sim: "Play now",
      sim_title: "Simulation \u2014 play now",
      sim_hint: "\u25B2 \u25BC choose  \xB7  OK play  \xB7  Back to close",
      seq_hint: "Back = stop",
      seq_countdown: "Adhan begins in",
      seq_adhan: "Adhan",
      seq_duaa: "Duaa after Adhan",
      seq_wait: "Pause",
      seq_extra: "Reminder",
      sim_full: "full sequence (with 30 s countdown)",
      sim_adhan_only: "Adhan only",
      sim_duaa_only: "Duaa only",
      sq_enabled: "Adhan enabled",
      sq_volume: "Volume",
      sq_tv_volume: "TV master volume (Pi)",
      sq_duaa: "Duaa after Adhan",
      sq_delay: "Delay before Duaa",
      sq_return: "Return to dashboard",
      sec: "s",
      sched_on: "Automatic Adhan",
      fired_at: "Played",
      devmode_warn: "Developer Mode session may have expired \u2014 open the Developer Mode app and press Extend."
    },
    ar: {
      next: "\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629",
      fajr: "\u0627\u0644\u0641\u062C\u0631",
      sunrise: "\u0627\u0644\u0634\u0631\u0648\u0642",
      dhuhr: "\u0627\u0644\u0638\u0647\u0631",
      asr: "\u0627\u0644\u0639\u0635\u0631",
      maghrib: "\u0627\u0644\u0645\u063A\u0631\u0628",
      isha: "\u0627\u0644\u0639\u0634\u0627\u0621",
      hadith_title: "\u062D\u062F\u064A\u062B \u0627\u0644\u064A\u0648\u0645",
      hadith_none: "\u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u0645\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0623\u062D\u0627\u062F\u064A\u062B \u0628\u0639\u062F.",
      hint_settings: "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
      hint_lang: "\u0627\u0644\u0644\u063A\u0629",
      hint_hadith: "\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u062D\u062F\u064A\u062B",
      hint_browse: "\u062A\u0635\u0641\u062D \u0627\u0644\u0623\u062D\u0627\u062F\u064A\u062B",
      settings_title: "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
      settings_hint: "\u25B2 \u25BC \u0627\u062E\u062A\u064A\u0627\u0631  \xB7  \u25C0 \u25B6 \u062A\u063A\u064A\u064A\u0631  \xB7  \u0631\u062C\u0648\u0639 \u0644\u0644\u0625\u063A\u0644\u0627\u0642",
      s_lang: "\u0627\u0644\u0644\u063A\u0629",
      s_city: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629",
      s_method: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062D\u0633\u0627\u0628",
      s_asr: "\u0645\u0630\u0647\u0628 \u0627\u0644\u0639\u0635\u0631",
      s_highlat: "\u0642\u0627\u0639\u062F\u0629 \u062E\u0637\u0648\u0637 \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0639\u0644\u064A\u0627",
      off_fajr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0641\u062C\u0631",
      off_dhuhr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0638\u0647\u0631",
      off_asr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0635\u0631",
      off_maghrib: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u063A\u0631\u0628",
      off_isha: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0634\u0627\u0621",
      s_hijri: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u064A",
      days: "\u064A\u0648\u0645",
      s_clock: "\u0646\u0638\u0627\u0645 \u0627\u0644\u0633\u0627\u0639\u0629",
      s_hadith: "\u0639\u0631\u0636 \u0627\u0644\u062D\u062F\u064A\u062B",
      s_hadith_rotate: "\u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u062D\u062F\u064A\u062B",
      s_dim: "\u062A\u0639\u062A\u064A\u0645 \u0639\u0646\u062F \u0627\u0644\u062E\u0645\u0648\u0644 \u0628\u0639\u062F",
      s_dim_level: "\u0642\u0648\u0629 \u0627\u0644\u062A\u0639\u062A\u064A\u0645",
      s_shift: "\u0625\u0632\u0627\u062D\u0629 \u0627\u0644\u0628\u0643\u0633\u0644",
      never: "\u0623\u0628\u062F\u064B\u0627",
      on: "\u0645\u0641\u0639\u0651\u0644",
      off: "\u0645\u0639\u0637\u0651\u0644",
      asr_standard: "\u0627\u0644\u062C\u0645\u0647\u0648\u0631",
      asr_hanafi: "\u0627\u0644\u062D\u0646\u0641\u064A",
      hl_angle: "\u062D\u0633\u0628 \u0627\u0644\u0632\u0627\u0648\u064A\u0629",
      hl_midnight: "\u0645\u0646\u062A\u0635\u0641 \u0627\u0644\u0644\u064A\u0644",
      hl_seventh: "\u0633\u064F\u0628\u0639 \u0627\u0644\u0644\u064A\u0644",
      hl_none: "\u0628\u062F\u0648\u0646",
      hm_both: "\u0639\u0631\u0628\u064A + \u0625\u0646\u062C\u0644\u064A\u0632\u064A",
      hm_ar: "\u0639\u0631\u0628\u064A \u0641\u0642\u0637",
      hm_en: "\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0641\u0642\u0637",
      hm_off: "\u0645\u062E\u0641\u064A",
      hr_prayer: "\u0628\u0639\u062F \u0643\u0644 \u0635\u0644\u0627\u0629",
      hr_daily: "\u064A\u0648\u0645\u064A\u064B\u0627",
      hr_hourly: "\u0643\u0644 \u0633\u0627\u0639\u0629",
      verse_title: "\u0622\u064A\u0629 \u0627\u0644\u064A\u0648\u0645",
      s_verse: "\u0622\u064A\u0629 \u0627\u0644\u064A\u0648\u0645",
      s_night: "\u0634\u0631\u064A\u0637 \u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0644\u064A\u0644",
      night_mid: "\u0645\u0646\u062A\u0635\u0641 \u0627\u0644\u0644\u064A\u0644 \u0627\u0644\u0634\u0631\u0639\u064A",
      night_last: "\u0628\u062F\u0627\u064A\u0629 \u0627\u0644\u062B\u0644\u062B \u0627\u0644\u0623\u062E\u064A\u0631",
      night_first: "\u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u062B\u0644\u062B \u0627\u0644\u0623\u0648\u0644",
      grade: "\u0627\u0644\u062F\u0631\u062C\u0629",
      tomorrow: "\u063A\u062F\u064B\u0627",
      until: "\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0644\u0644\u0623\u0630\u0627\u0646",
      hours: "\u0633\u0627\u0639\u0627\u062A",
      minutes: "\u062F\u0642\u0627\u0626\u0642",
      seconds: "\u062B\u0648\u0627\u0646\u064D",
      in_: "\u0628\u0639\u062F",
      sq_duaa_volume: "\u0635\u0648\u062A \u0627\u0644\u062F\u0639\u0627\u0621",
      s_quiet: "\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0647\u062F\u0648\u0621",
      s_quiet_start: "\u0627\u0644\u0647\u062F\u0648\u0621 \u0645\u0646",
      s_quiet_end: "\u0627\u0644\u0647\u062F\u0648\u0621 \u062D\u062A\u0649",
      s_quiet_dim: "\u062A\u0639\u062A\u064A\u0645 \u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0647\u062F\u0648\u0621",
      verse_none: "\u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0622\u064A\u0627\u062A \u0628\u0639\u062F",
      s_download_lib: "\u062A\u0646\u0632\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062D\u062F\u064A\u062B \u0648\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0622\u0646",
      lib_downloading: "\u062C\u0627\u0631\u064D \u062A\u0646\u0632\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062D\u062F\u064A\u062B \u0648\u0627\u0644\u0642\u0631\u0622\u0646\u2026",
      lib_done: "\u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u062C\u0627\u0647\u0632\u0629",
      lib_failed: "\u0641\u0634\u0644 \u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0643\u062A\u0628\u0629",
      verses: "\u0622\u064A\u0629",
      s_keepalive: "\u0645\u0646\u0639 \u0634\u0627\u0634\u0629 \u0627\u0644\u062A\u0648\u0642\u0641 (\u0635\u0648\u062A \u0635\u0627\u0645\u062A)",
      s_chime: "\u0627\u0644\u0646\u063A\u0645\u0629",
      s_chime_every: "\u0627\u0644\u0646\u063A\u0645\u0629 \u0643\u0644",
      s_chime_vol: "\u0635\u0648\u062A \u0627\u0644\u0646\u063A\u0645\u0629",
      hint_sim: "\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0622\u0646",
      sim_title: "\u0645\u062D\u0627\u0643\u0627\u0629 \u2014 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0622\u0646",
      sim_hint: "\u25B2 \u25BC \u0627\u062E\u062A\u064A\u0627\u0631  \xB7  OK \u062A\u0634\u063A\u064A\u0644  \xB7  \u0631\u062C\u0648\u0639 \u0644\u0644\u0625\u063A\u0644\u0627\u0642",
      seq_hint: "\u0631\u062C\u0648\u0639 = \u0625\u064A\u0642\u0627\u0641",
      seq_countdown: "\u064A\u0628\u062F\u0623 \u0627\u0644\u0623\u0630\u0627\u0646 \u0628\u0639\u062F",
      seq_adhan: "\u0627\u0644\u0623\u0630\u0627\u0646",
      seq_duaa: "\u062F\u0639\u0627\u0621 \u0628\u0639\u062F \u0627\u0644\u0623\u0630\u0627\u0646",
      seq_wait: "\u0627\u0646\u062A\u0638\u0627\u0631",
      seq_extra: "\u062A\u0630\u0643\u064A\u0631",
      sim_full: "\u0627\u0644\u062A\u0633\u0644\u0633\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 (\u0645\u0639 \u0639\u062F\u0651 30 \u062B)",
      sim_adhan_only: "\u0627\u0644\u0623\u0630\u0627\u0646 \u0641\u0642\u0637",
      sim_duaa_only: "\u0627\u0644\u062F\u0639\u0627\u0621 \u0641\u0642\u0637",
      sq_enabled: "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0623\u0630\u0627\u0646",
      sq_volume: "\u0627\u0644\u0635\u0648\u062A",
      sq_tv_volume: "\u0635\u0648\u062A \u0627\u0644\u062A\u0644\u0641\u0627\u0632 (Pi)",
      sq_duaa: "\u062F\u0639\u0627\u0621 \u0628\u0639\u062F \u0627\u0644\u0623\u0630\u0627\u0646",
      sq_delay: "\u062A\u0623\u062E\u064A\u0631 \u0642\u0628\u0644 \u0627\u0644\u062F\u0639\u0627\u0621",
      sq_return: "\u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u0648\u062D\u0629",
      sec: "\u062B",
      sched_on: "\u0627\u0644\u0623\u0630\u0627\u0646 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A",
      fired_at: "\u062A\u0645 \u0627\u0644\u062A\u0634\u063A\u064A\u0644",
      devmode_warn: "\u0642\u062F \u062A\u0643\u0648\u0646 \u062C\u0644\u0633\u0629 \u0648\u0636\u0639 \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u0627\u0646\u062A\u0647\u062A \u2014 \u0627\u0641\u062A\u062D \u062A\u0637\u0628\u064A\u0642 Developer Mode \u0648\u0627\u0636\u063A\u0637 Extend."
    }
  };
  function makeT(lang) {
    return (key) => STR[lang] && STR[lang][key] || STR.en[key] || key;
  }
  var PRAYER_AR = { fajr: "\u0627\u0644\u0641\u062C\u0631", sunrise: "\u0627\u0644\u0634\u0631\u0648\u0642", dhuhr: "\u0627\u0644\u0638\u0647\u0631", asr: "\u0627\u0644\u0639\u0635\u0631", maghrib: "\u0627\u0644\u0645\u063A\u0631\u0628", isha: "\u0627\u0644\u0639\u0634\u0627\u0621" };

  // js/hijri.js
  var MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTHS_AR = ["\u064A\u0646\u0627\u064A\u0631", "\u0641\u0628\u0631\u0627\u064A\u0631", "\u0645\u0627\u0631\u0633", "\u0623\u0628\u0631\u064A\u0644", "\u0645\u0627\u064A\u0648", "\u064A\u0648\u0646\u064A\u0648", "\u064A\u0648\u0644\u064A\u0648", "\u0623\u063A\u0633\u0637\u0633", "\u0633\u0628\u062A\u0645\u0628\u0631", "\u0623\u0643\u062A\u0648\u0628\u0631", "\u0646\u0648\u0641\u0645\u0628\u0631", "\u062F\u064A\u0633\u0645\u0628\u0631"];
  var DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DAYS_AR = ["\u0627\u0644\u0623\u062D\u062F", "\u0627\u0644\u0625\u062B\u0646\u064A\u0646", "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621", "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621", "\u0627\u0644\u062E\u0645\u064A\u0633", "\u0627\u0644\u062C\u0645\u0639\u0629", "\u0627\u0644\u0633\u0628\u062A"];
  var HIJRI_EN = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  var HIJRI_AR = ["\u0645\u062D\u0631\u0645", "\u0635\u0641\u0631", "\u0631\u0628\u064A\u0639 \u0627\u0644\u0623\u0648\u0644", "\u0631\u0628\u064A\u0639 \u0627\u0644\u0622\u062E\u0631", "\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0623\u0648\u0644\u0649", "\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0622\u062E\u0631\u0629", "\u0631\u062C\u0628", "\u0634\u0639\u0628\u0627\u0646", "\u0631\u0645\u0636\u0627\u0646", "\u0634\u0648\u0627\u0644", "\u0630\u0648 \u0627\u0644\u0642\u0639\u062F\u0629", "\u0630\u0648 \u0627\u0644\u062D\u062C\u0629"];
  function gregToHijri(gy, gm, gd) {
    const jd = Math.floor(1461 * (gy + 4800 + Math.floor((gm - 14) / 12)) / 4) + Math.floor(367 * (gm - 2 - 12 * Math.floor((gm - 14) / 12)) / 12) - Math.floor(3 * Math.floor((gy + 4900 + Math.floor((gm - 14) / 12)) / 100) / 4) + gd - 32075;
    let l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    const j = Math.floor((10985 - l) / 5316) * Math.floor(50 * l / 17719) + Math.floor(l / 5670) * Math.floor(43 * l / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor(17719 * j / 50) - Math.floor(j / 16) * Math.floor(15238 * j / 43) + 29;
    const m = Math.floor(24 * l / 709);
    const d = l - Math.floor(709 * m / 24);
    const y = 30 * n + j - 30;
    return { y, m, d };
  }
  function hijriString(date, lang, offsetDays, timeZone) {
    const dt = new Date(date.getTime() + (offsetDays || 0) * 864e5);
    const h = gregToHijri(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    const names = lang === "ar" ? HIJRI_AR : HIJRI_EN;
    const mn = names[(h.m - 1 + 12) % 12] || "";
    return lang === "ar" ? h.d + " " + mn + " " + h.y + " \u0647\u0640" : h.d + " " + mn + " " + h.y;
  }
  function gregorianString(date, lang, timeZone) {
    const months = lang === "ar" ? MONTHS_AR : MONTHS_EN;
    const days = lang === "ar" ? DAYS_AR : DAYS_EN;
    return days[date.getDay()] + ", " + date.getDate() + " " + months[date.getMonth()] + " " + date.getFullYear();
  }

  // js/import-core.js
  var HBASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";
  var QBASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1";
  var COLLECTIONS = {
    bukhari: { name: "Sahih al-Bukhari", ar: "ara-bukhari", en: "eng-bukhari" },
    muslim: { name: "Sahih Muslim", ar: "ara-muslim", en: "eng-muslim" }
  };
  var MATN_MAX = 520;
  var MATN_MIN = 40;
  var VERSE_MAX = 340;
  async function getJSON(url, fetchFn = fetch) {
    const r = await fetchFn(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.json();
  }
  var clean = (s) => String(s).replace(/[‎‏‪-‮]/g, "").replace(/\s+/g, " ").trim();
  function narratorOf(text) {
    const m = text.match(/^\s*((?:It was |It is )?narrated(?: that| from| on the authority of)?[^:]{0,120}|[^:]{0,80} (?:reported|narrated)[^:]{0,80}):\s*/i);
    return m ? m[1].replace(/^(It was |It is )?narrated (that |from |on the authority of )?/i, "").trim() : "";
  }
  function stripIsnad(text) {
    const i = text.lastIndexOf("\u0635\u0644\u0649 \u0627\u0644\u0644\u0647 \u0639\u0644\u064A\u0647 \u0648\u0633\u0644\u0645");
    if (i < 0) return text;
    const head = text.slice(0, i);
    const starts = ["\u0633\u064E\u0645\u0650\u0639\u0652\u062A\u064F", "\u0642\u064E\u0627\u0644\u064E \u0631\u064E\u0633\u064F\u0648\u0644\u064F", "\u0623\u064E\u0646\u064E\u0651 \u0631\u064E\u0633\u064F\u0648\u0644\u064E", "\u0623\u064E\u0646\u064E\u0651 \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064E\u0651", "\u0639\u064E\u0646\u0650 \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u0650\u0651", "\u0639\u064E\u0646\u0652 \u0631\u064E\u0633\u064F\u0648\u0644\u0650", "\u0642\u064E\u0627\u0644\u064E \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064F\u0651", "\u0643\u064E\u0627\u0646\u064E \u0631\u064E\u0633\u064F\u0648\u0644\u064F", "\u0643\u064E\u0627\u0646\u064E \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064F\u0651", "\u0642\u064E\u0627\u0644\u064E \u0642\u064E\u0627\u0644\u064E", "\u064A\u064E\u0642\u064F\u0648\u0644\u064F"];
    let best = -1;
    for (const st of starts) {
      const k = head.lastIndexOf(st);
      if (k > best) best = k;
    }
    if (best < 0) return text;
    const pre = head.slice(0, best);
    const m = pre.match(/(عَنْ [^،]{3,40}(?: رضى الله عنه| رضى الله عنها)?[،,]?\s*(?:قَالَ|قَالَتْ)?\s*)$/);
    return (m ? m[1] : "") + text.slice(best);
  }
  function shuffle(arr, seed) {
    for (let i = arr.length - 1; i > 0; i--) {
      seed = seed * 48271 % 2147483647;
      const j = seed % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  async function buildHadith(log2 = () => {
  }, fetchFn = fetch) {
    const items2 = [];
    for (const key of Object.keys(COLLECTIONS)) {
      const c = COLLECTIONS[key];
      log2(`Downloading ${c.name} \u2026`);
      const [ar, en] = await Promise.all([getJSON(`${HBASE}/${c.ar}.json`, fetchFn), getJSON(`${HBASE}/${c.en}.json`, fetchFn)]);
      const arMap = new Map(ar.hadiths.map((h) => [h.hadithnumber, h.text]));
      let kept = 0, skipped = 0;
      for (const h of en.hadiths) {
        const a = arMap.get(h.hadithnumber);
        if (!a || !h.text) continue;
        const grades = (h.grades || []).map((g) => String(g.grade || ""));
        if (grades.length && !grades.some((g) => /sahih|صحيح/i.test(g))) {
          skipped++;
          continue;
        }
        const am = stripIsnad(a), en2 = h.text;
        if (!/صلى الله عليه وسلم/.test(a)) {
          skipped++;
          continue;
        }
        const L = am.length + en2.length;
        if (L > MATN_MAX || L < MATN_MIN) {
          skipped++;
          continue;
        }
        items2.push({
          collection: c.name,
          number: h.hadithnumber,
          narrator: narratorOf(en2),
          arabic: clean(am),
          english: clean(en2),
          grade: "Sahih"
        });
        kept++;
      }
      log2(`  ${kept} short authentic Hadith kept, ${skipped} skipped`);
    }
    shuffle(items2, 1448);
    return { source: "fawazahmed0/hadith-api (CC0): ara/eng-bukhari, ara/eng-muslim", generated: (/* @__PURE__ */ new Date()).toISOString(), items: items2 };
  }
  async function buildQuranAlQuranCloud(log2, fetchFn) {
    log2("Trying alquran.cloud \u2026");
    const [a, e] = await Promise.all([getJSON("https://api.alquran.cloud/v1/quran/quran-uthmani", fetchFn), getJSON("https://api.alquran.cloud/v1/quran/en.sahih", fetchFn)]);
    const vs = [];
    const enMap = /* @__PURE__ */ new Map();
    for (const su of e.data.surahs) for (const ay of su.ayahs) enMap.set(su.number + ":" + ay.numberInSurah, ay.text);
    for (const su of a.data.surahs) for (const ay of su.ayahs) {
      const en = enMap.get(su.number + ":" + ay.numberInSurah);
      if (!en) continue;
      if (ay.text.length + en.length > VERSE_MAX || ay.text.length < 25) continue;
      vs.push({ surah: su.number, surahAr: su.name, surahEn: su.englishName, ayah: ay.numberInSurah, arabic: clean(ay.text), english: clean(en) });
    }
    shuffle(vs, 786);
    log2(`  ${vs.length} short verses from alquran.cloud`);
    return { source: "api.alquran.cloud: quran-uthmani + en.sahih", generated: (/* @__PURE__ */ new Date()).toISOString(), items: vs };
  }
  async function buildQuran(log2 = () => {
  }, fetchFn = fetch) {
    try {
      return await buildQuranPrimary(log2, fetchFn);
    } catch (e) {
      log2("Primary Quran source failed: " + (e.message || e));
      return await buildQuranAlQuranCloud(log2, fetchFn);
    }
  }
  async function buildQuranPrimary(log2, fetchFn) {
    var _a;
    log2("Downloading Quran editions list \u2026");
    const eds = await getJSON(`${QBASE}/editions.json`, fetchFn);
    const keys = Object.keys(eds);
    const pick = (...preds) => {
      for (const pr of preds) {
        const k = keys.find(pr);
        if (k) return k;
      }
    };
    const arEd = pick((k) => k === "ara-quranuthmani", (k) => /^ara-quranuthmani/.test(k), (k) => /^ara-quran(?!.*-la)/.test(k), (k) => /^ara-(?!.*-la)/.test(k));
    const enEd = pick((k) => k === "eng-ummmuhammad", (k) => /^eng-(sahih|saheeh)/.test(k), (k) => /^eng-(pickthall|yusufali|abdelhaleem)/.test(k), (k) => /^eng-/.test(k));
    log2(`  editions: ${arEd} + ${enEd} (of ${keys.length})`);
    if (!arEd || !enEd) throw new Error("No Arabic/English Quran edition found. ara-* keys: " + keys.filter((k) => k.startsWith("ara-")).slice(0, 20).join(", "));
    const [qa, qe, info] = await Promise.all([getJSON(`${QBASE}/editions/${arEd}.json`, fetchFn), getJSON(`${QBASE}/editions/${enEd}.json`, fetchFn), getJSON(`${QBASE}/info.json`, fetchFn).catch(() => ({}))]);
    const arr = (o) => o.quran || o.verses || o.ayahs || (Array.isArray(o) ? o : null);
    const A = arr(qa), E = arr(qe);
    if (!A || !E) throw new Error("Unexpected Quran JSON shape: " + Object.keys(qa).join(",") + " / " + Object.keys(qe).join(","));
    const ch = (v) => {
      var _a2, _b;
      return (_b = (_a2 = v.chapter) != null ? _a2 : v.surah) != null ? _b : v.sura;
    }, vn = (v) => {
      var _a2, _b;
      return (_b = (_a2 = v.verse) != null ? _a2 : v.ayah) != null ? _b : v.aya;
    }, tx = (v) => {
      var _a2, _b;
      return (_b = (_a2 = v.text) != null ? _a2 : v.arabic) != null ? _b : v.translation;
    };
    log2(`  ${A.length} Arabic verses, ${E.length} English verses`);
    const names = {};
    for (const c of info.chapters || []) names[(_a = c.chapter) != null ? _a : c.number] = { ar: c.arabicname || c.name || "", en: c.englishname || c.name || "" };
    const arMapQ = new Map(A.map((v) => [ch(v) + ":" + vn(v), tx(v)]));
    const vs = [];
    for (const v of E) {
      const a = arMapQ.get(ch(v) + ":" + vn(v)), e = tx(v);
      if (!a || !e) continue;
      if (String(a).length + String(e).length > VERSE_MAX || String(a).length < 25) continue;
      const nm = names[ch(v)] || { ar: "", en: "" };
      vs.push({ surah: ch(v), surahAr: nm.ar, surahEn: nm.en, ayah: vn(v), arabic: clean(a), english: clean(e) });
    }
    shuffle(vs, 786);
    if (!names[1]) log2("  (Surah names not found in info.json; number only.)");
    return { source: `fawazahmed0/quran-api (CC0): ${arEd} + ${enEd}`, generated: (/* @__PURE__ */ new Date()).toISOString(), items: vs };
  }

  // js/hadith-store.js
  var items = [];
  var verses = [];
  var meta = { source: "", generated: "" };
  var H_KEY = "prayertv.lib.hadith.v1";
  var Q_KEY = "prayertv.lib.quran.v1";
  async function readBundled(file) {
    try {
      const r = await fetch(file, { cache: "no-store" });
      if (!r.ok) return null;
      const j = await r.json();
      return (j.items || []).length ? j : null;
    } catch (e) {
      return null;
    }
  }
  function idb() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open("prayertv", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("lib");
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) {
        rej(e);
      }
    });
  }
  async function readCache(key) {
    try {
      const db = await idb();
      const j = await new Promise((res, rej) => {
        const tx = db.transaction("lib", "readonly").objectStore("lib").get(key);
        tx.onsuccess = () => res(tx.result);
        tx.onerror = () => rej(tx.error);
      });
      if (j && j.items && j.items.length) return j;
    } catch (e) {
    }
    try {
      const j = JSON.parse(localStorage.getItem(key) || "null");
      return j && j.items && j.items.length ? j : null;
    } catch (e) {
      return null;
    }
  }
  async function writeCache(key, j) {
    try {
      const db = await idb();
      await new Promise((res, rej) => {
        const tx = db.transaction("lib", "readwrite");
        tx.objectStore("lib").put(j, key);
        tx.oncomplete = res;
        tx.onerror = () => rej(tx.error);
      });
      return true;
    } catch (e) {
      try {
        localStorage.setItem(key, JSON.stringify(j));
        return true;
      } catch (e2) {
        return false;
      }
    }
  }
  async function loadHadith() {
    const j = await readBundled("data/hadith.json") || await readCache(H_KEY);
    items = j ? j.items.filter((h) => h.collection && h.number != null && (h.arabic || h.english)) : [];
    meta = j ? { source: j.source || "", generated: j.generated || "" } : meta;
    return items.length;
  }
  async function downloadLibraries(log2 = () => {
  }) {
    const h = await buildHadith(log2);
    if (!await writeCache(H_KEY, h)) throw new Error("Storage full while saving Hadith");
    items = h.items;
    const q = await buildQuran(log2);
    if (!await writeCache(Q_KEY, q)) throw new Error("Storage full while saving verses");
    verses = q.items;
    return { hadith: h.items.length, verses: q.items.length };
  }
  function librariesLoaded() {
    return items.length > 0 && verses.length > 0;
  }
  function hadithCount() {
    return items.length;
  }
  function indexFor(date, rotate, timeZone, prayersPassed = 0) {
    if (!items.length) return -1;
    const dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    const slot = rotate === "hourly" ? dayNum * 24 + date.getHours() : rotate === "daily" ? dayNum : dayNum * 5 + prayersPassed;
    return (slot % items.length + items.length) % items.length;
  }
  function hadithAt(i) {
    if (!items.length) return null;
    return items[(i % items.length + items.length) % items.length];
  }
  async function loadVerses() {
    const j = await readBundled("data/quran.json") || await readCache(Q_KEY);
    verses = j ? j.items : [];
    return verses.length;
  }
  function verseOfDay(date, timeZone) {
    if (!verses.length) return null;
    const dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    return verses[(dayNum % verses.length + verses.length) % verses.length];
  }

  // js/oled-guard.js
  function startOledGuard(appEl, dimEl, getSettings, isQuiet2 = () => false) {
    let lastInput = Date.now();
    let shiftTimer = null;
    function shift() {
      const s = getSettings();
      if (!s.pixelShift) {
        appEl.style.transform = "";
        return;
      }
      const x = Math.round(Math.random() * 12 - 6), y = Math.round(Math.random() * 12 - 6);
      appEl.style.transform = `translate(${x}px, ${y}px)`;
    }
    shiftTimer = setInterval(shift, 6e4);
    function tick2() {
      const s = getSettings();
      const idleMin = (Date.now() - lastInput) / 6e4;
      const level = isQuiet2() ? Math.max(s.idleDimLevel, s.quiet && s.quiet.dimLevel || 0.85) : s.idleDimLevel;
      dimEl.style.opacity = s.idleDimMinutes > 0 && idleMin >= s.idleDimMinutes ? String(level) : "0";
    }
    setInterval(tick2, 5e3);
    return {
      touch() {
        lastInput = Date.now();
        dimEl.style.opacity = "0";
      },
      stop() {
        clearInterval(shiftTimer);
      }
    };
  }

  // js/platform.js
  var KEYS = { OK: 13, BACK: 461, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406 };
  function lunaCall(uri, params = {}) {
    return new Promise((resolve, reject) => {
      try {
        if (typeof WebOSServiceBridge === "undefined") return reject(new Error("no WebOSServiceBridge"));
        const b = new WebOSServiceBridge();
        b.onservicecallback = (msg) => {
          try {
            resolve(JSON.parse(msg));
          } catch (e) {
            resolve(msg);
          }
        };
        b.call(uri, JSON.stringify(params));
      } catch (e) {
        reject(e);
      }
    });
  }
  function onVisibility(cb) {
    document.addEventListener("visibilitychange", () => cb(!document.hidden));
  }

  // js/sequencer.js
  var DEFAULT_SEQUENCE = {
    fajr: { enabled: true, volume: 0.6, adhan: "media/adhan-madina-fajr.mp3", duaa: "media/duaa-after-adhan.mp3", extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
    dhuhr: { enabled: true, volume: 0.9, adhan: "media/adhan-madina.mp3", duaa: "media/duaa-after-adhan.mp3", extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
    asr: { enabled: true, volume: 0.9, adhan: "media/adhan-madina.mp3", duaa: "media/duaa-after-adhan.mp3", extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
    maghrib: { enabled: true, volume: 0.9, adhan: "media/adhan-madina.mp3", duaa: "media/duaa-after-adhan.mp3", extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true },
    isha: { enabled: true, volume: 0.7, adhan: "media/adhan-madina.mp3", duaa: "media/duaa-after-adhan.mp3", extras: [], delayBeforeDuaa: 0, delayBetweenExtras: 0, duaaVolume: 0.7, duaaEnabled: true, returnToDashboard: true }
  };
  var isVideo = (src) => /\.(mp4|webm|mkv|mov)$/i.test(src);
  var wait = (ms) => new Promise((r) => setTimeout(r, ms));
  var Sequencer = class {
    constructor(overlayEl, onStatus) {
      this.overlay = overlayEl;
      this.onStatus = onStatus || (() => {
      });
      this.running = false;
      this.cancelled = false;
      this.el = null;
    }
    isRunning() {
      return this.running;
    }
    /** Play one clip to completion (resolves on ended/error/cancel). */
    _play(src, volume, label) {
      return new Promise((resolve) => {
        if (this.cancelled) return resolve();
        const vid = isVideo(src);
        const el = document.createElement(vid ? "video" : "audio");
        el.src = src;
        el.volume = Math.max(0, Math.min(1, volume));
        el.preload = "auto";
        if (vid) {
          el.className = "seq-video";
          el.playsInline = true;
        }
        const done = () => {
          el.removeEventListener("ended", done);
          el.removeEventListener("error", done);
          el.pause();
          el.remove();
          this.el = null;
          resolve();
        };
        el.addEventListener("ended", done);
        el.addEventListener("error", done);
        this.overlay.querySelector(".seq-stage").replaceChildren(el);
        this.overlay.classList.toggle("video", vid);
        this.onStatus(label);
        this.el = el;
        const p = el.play();
        if (p && p.catch) p.catch(() => done());
      });
    }
    /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape. */
    /** Mandatory pre-Adhan countdown: counts down to `until` (a Date). Not cancellable. */
    async _countdown(until, label) {
      const box = this.overlay.querySelector(".seq-countdown");
      this.overlay.classList.add("counting");
      this.onStatus(label);
      let left;
      do {
        left = Math.max(0, Math.ceil((until.getTime() - Date.now()) / 1e3));
        box.textContent = String(left);
        await wait(Math.min(250, Math.max(50, until.getTime() - Date.now())));
      } while (left > 0);
      this.overlay.classList.remove("counting");
      box.textContent = "";
    }
    /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape.
     *  opts.countdownUntil (Date) shows the mandatory 30 s countdown first, then the Adhan starts at that instant. */
    async run(prayer, cfg2, labels, opts = {}) {
      var _a, _b;
      if (this.running) return false;
      this.running = true;
      this.cancelled = false;
      this.counting = false;
      this.overlay.classList.remove("hidden");
      try {
        if (opts.countdownUntil) {
          this.counting = true;
          await this._countdown(opts.countdownUntil, labels.countdown);
          this.counting = false;
        }
        if (cfg2.adhan) await this._play(cfg2.adhan, cfg2.volume, labels.adhan);
        if (cfg2.duaaEnabled && cfg2.duaa && !this.cancelled) {
          if (cfg2.delayBeforeDuaa > 0) {
            this.onStatus(labels.wait);
            await this._cancellableWait(cfg2.delayBeforeDuaa * 1e3);
          }
          await this._play(cfg2.duaa, (_a = cfg2.duaaVolume) != null ? _a : cfg2.volume, labels.duaa);
        }
        for (const x of cfg2.extras || []) {
          if (this.cancelled) break;
          if (!x.enabled || !x.src) continue;
          if (cfg2.delayBetweenExtras > 0) await this._cancellableWait(cfg2.delayBetweenExtras * 1e3);
          await this._play(x.src, (_b = x.volume) != null ? _b : cfg2.volume, x.label || labels.extra);
        }
      } finally {
        this.running = false;
        this.overlay.classList.add("hidden");
        this.overlay.querySelector(".seq-stage").replaceChildren();
        this.onStatus("");
      }
      return true;
    }
    async _cancellableWait(ms) {
      const step = 250;
      let t2 = 0;
      while (t2 < ms && !this.cancelled) {
        await wait(step);
        t2 += step;
      }
    }
    /** Stop immediately (Back button). */
    cancel() {
      if (this.counting) return;
      this.cancelled = true;
      if (this.el) {
        try {
          this.el.pause();
          this.el.dispatchEvent(new Event("ended"));
        } catch (e) {
        }
      }
    }
  };

  // js/scheduler.js
  var KEY2 = "prayertv.fired.v1";
  var GRACE_MS = 3 * 60 * 1e3;
  var LEAD_MS = 30 * 1e3;
  function loadFired() {
    try {
      return JSON.parse(localStorage.getItem(KEY2) || "{}");
    } catch (e) {
      return {};
    }
  }
  function saveFired(f) {
    try {
      localStorage.setItem(KEY2, JSON.stringify(f));
    } catch (e) {
    }
  }
  var Scheduler = class {
    /**
     * @param getTodayTimes  () => { fajr: Date, dhuhr: Date, ... } for the current local day
     * @param getDayKey      () => 'YYYY-M-D' in the app's time zone
     * @param onFire         (prayer, scheduledDate) => Promise  — called once per prayer per day
     */
    constructor(getTodayTimes, getDayKey, onFire) {
      this.getTodayTimes = getTodayTimes;
      this.getDayKey = getDayKey;
      this.onFire = onFire;
      this.fired = loadFired();
      this.timer = null;
    }
    start() {
      if (!this.timer) this.timer = setInterval(() => this.check(), 1e3);
      this.check();
    }
    stop() {
      clearInterval(this.timer);
      this.timer = null;
    }
    markFired(prayer, dayKey) {
      const keep = {};
      keep[dayKey] = __spreadProps(__spreadValues({}, this.fired[dayKey] || {}), { [prayer]: Date.now() });
      this.fired = keep;
      saveFired(keep);
    }
    hasFired(prayer, dayKey) {
      return !!(this.fired[dayKey] && this.fired[dayKey][prayer]);
    }
    check() {
      const now = Date.now();
      const dayKey = this.getDayKey();
      const times = this.getTodayTimes();
      for (const p of ["fajr", "dhuhr", "asr", "maghrib", "isha"]) {
        const at = times[p].getTime();
        if (now < at - LEAD_MS) continue;
        if (now - at > GRACE_MS) continue;
        if (this.hasFired(p, dayKey)) continue;
        this.markFired(p, dayKey);
        this.onFire(p, new Date(at));
        return;
      }
    }
  };

  // js/diagnostics.js
  var KEY3 = "prayertv.diag.v1";
  var log = [];
  try {
    log = JSON.parse(localStorage.getItem(KEY3) || "[]");
  } catch (e) {
  }
  function record(kind, detail = "") {
    const ts = (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").slice(0, 19);
    log.push({ ts, kind, detail: String(detail).slice(0, 160) });
    if (log.length > 400) log = log.slice(-400);
    try {
      localStorage.setItem(KEY3, JSON.stringify(log));
    } catch (e) {
    }
  }
  function getLog() {
    return log;
  }
  function clearLog() {
    log = [];
    try {
      localStorage.removeItem(KEY3);
    } catch (e) {
    }
  }
  function installLifecycleTracking() {
    var _a;
    record("boot", ((_a = navigator.userAgent.match(/Chrome\/[\d.]+/)) == null ? void 0 : _a[0]) || "");
    document.addEventListener("visibilitychange", () => record("visibility", document.hidden ? "hidden" : "visible"));
    window.addEventListener("pagehide", () => record("pagehide"));
    window.addEventListener("pageshow", () => record("pageshow"));
    window.addEventListener("blur", () => record("blur"));
    window.addEventListener("focus", () => record("focus"));
    document.addEventListener("webOSRelaunch", (e) => record("relaunch", JSON.stringify(e.detail || {})));
    let last = Date.now();
    setInterval(() => {
      const now = Date.now(), gap = now - last;
      last = now;
      if (gap > 9e4) record("frozen", `JS paused for ${Math.round(gap / 1e3)}s (hidden=${document.hidden})`);
    }, 3e4);
  }
  var PROBES = [
    ["audio: get volume", "luna://com.webos.audio/getVolume", {}],
    ["audio: get status", "luna://com.webos.service.audio/getStatus", {}],
    ["system: settings (locale)", "luna://com.webos.settingsservice/getSystemSettings", { keys: ["localeInfo"] }],
    ["tv: power state", "luna://com.webos.service.tvpower/power/getPowerState", {}],
    ["app: foreground app", "luna://com.webos.applicationManager/getForegroundAppInfo", {}],
    ["app: launch self", "luna://com.webos.applicationManager/launch", { id: "com.ahmad.prayertv" }],
    ["alarm: list", "luna://com.webos.service.alarm/list", {}],
    ["screensaver: status", "luna://com.webos.service.tvpower/power/getScreenSaverState", {}]
  ];
  async function runProbes(onLine) {
    for (const [label, uri, params] of PROBES) {
      let line;
      try {
        const r = await Promise.race([lunaCall(uri, params), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4e3))]);
        const ok = r && (r.returnValue === true || r.returnValue === void 0);
        line = `${ok ? "ALLOWED " : "DENIED  "} ${label} \u2192 ${JSON.stringify(r).slice(0, 110)}`;
      } catch (e) {
        line = `DENIED   ${label} \u2192 ${e.message || e}`;
      }
      record("probe", line);
      onLine(line);
    }
  }

  // js/app.js
  var $ = (id) => document.getElementById(id);
  var S = loadSettings();
  if (!S.sequence) {
    S.sequence = JSON.parse(JSON.stringify(DEFAULT_SEQUENCE));
    saveSettings(S);
  }
  var t = makeT(S.lang);
  var hadithIdx = -1;
  var hadithBrowseOffset = 0;
  var hadithHidden = false;
  var settingsOpen = false;
  var settingsFocus = 0;
  var simOpen = false;
  var simFocus = 0;
  var diagOpen = false;
  var lastRenderedDay = "";
  function localHour() {
    return (/* @__PURE__ */ new Date()).getHours();
  }
  function isQuiet() {
    const q = S.quiet;
    if (!q || !q.enabled) return false;
    const h = localHour();
    return q.start <= q.end ? h >= q.start && h < q.end : h >= q.start || h < q.end;
  }
  var guard = startOledGuard($("app"), $("dim"), () => S, isQuiet);
  function cfg() {
    return __spreadProps(__spreadValues({}, S.location), { method: S.method, asr: S.asr, highLat: S.highLat, offsets: S.offsets });
  }
  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function fmt12(d, ar, h24) {
    const h = d.getHours(), m = d.getMinutes();
    if (h24) return pad2(h) + ":" + pad2(m);
    const ap = ar ? h < 12 ? "\u0635" : "\u0645" : h < 12 ? "AM" : "PM";
    let hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ":" + pad2(m) + " " + ap;
  }
  function fmtTime(d) {
    return fmt12(d, S.lang === "ar", S.clock24);
  }
  function fmtClock(d) {
    return fmt12(d, false, S.clock24);
  }
  var pad = (n) => String(n).padStart(2, "0");
  var ICONS = { fajr: "\u{1F305}", dhuhr: "\u2600", asr: "\u26C5", maghrib: "\u{1F307}", isha: "\u{1F319}" };
  var nightKey = "";
  function applyLang() {
    t = makeT(S.lang);
    document.documentElement.lang = S.lang;
    $("app").classList.toggle("rtl", S.lang === "ar");
    document.querySelectorAll("[data-i18n]").forEach((el) => el.textContent = t(el.dataset.i18n));
    $("next-label").textContent = t("next");
    $("location").textContent = `${S.location.label} \xB7 ${(METHODS[S.method] || METHODS.ISNA).name}`;
    $("hadith-title").textContent = t("hadith_title");
    $("verse-title").textContent = t("verse_title");
    lastRenderedDay = "";
    nightKey = "";
    verseKey = "";
  }
  function timeHTML(d) {
    const str = fmtTime(d);
    const m = str.match(/^(.*?)\s*([AP]M|ص|م)$/i);
    return m ? `${m[1]}<small>${m[2]}</small>` : str;
  }
  function renderPrayers(today, nextName, diffSec, nextAt) {
    const dayKey = JSON.stringify(ymdInZone(/* @__PURE__ */ new Date(), S.location.timeZone)) + S.lang + S.clock24 + JSON.stringify(S.offsets) + S.method + S.asr + S.highLat + (nextAt ? nextAt.getTime() : "");
    if (dayKey !== lastRenderedDay) {
      $("prayers").innerHTML = PRAYERS.map((p) => `
      <div class="prayer" id="p-${p}">
        <div class="ico">${ICONS[p]}</div>
        <div class="name">${t(p)}</div>
        <div class="time">${timeHTML(p === nextName && nextAt ? nextAt : today.times[p])}</div>
        <div class="left" id="left-${p}"></div>
      </div>`).join("");
      lastRenderedDay = dayKey;
    }
    const now = Date.now();
    PRAYERS.forEach((p, i) => {
      const el = $("p-" + p);
      const passed = today.times[p].getTime() <= now;
      el.classList.toggle("passed", passed && p !== nextName);
      el.classList.toggle("next", p === nextName);
      const nextOfThis = PRAYERS[i + 1] ? today.times[PRAYERS[i + 1]].getTime() : Infinity;
      el.classList.toggle("current", passed && now < nextOfThis);
      if (p === nextName) $("left-" + p).textContent = `${t("in_")} ${pad(Math.floor(diffSec / 3600))}:${pad(Math.floor(diffSec / 60) % 60)}:${pad(diffSec % 60)}`;
    });
  }
  function renderNight(today) {
    const el = document.querySelector(".night-panel");
    if (!S.showNight) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    const key = JSON.stringify(ymdInZone(/* @__PURE__ */ new Date(), S.location.timeZone)) + S.lang + S.clock24 + S.method + S.highLat;
    if (key === nightKey) return;
    nightKey = key;
    const n = nightTimes(ymdInZone(/* @__PURE__ */ new Date(), S.location.timeZone), cfg());
    $("sunrise-t").textContent = fmtTime(today.times.sunrise);
    $("n1").textContent = fmtTime(n.firstThirdEnd);
    $("n2").textContent = fmtTime(n.midnight);
    $("n3").textContent = fmtTime(n.lastThirdStart);
  }
  function fitText(bodyId, arId, enId, arMax = 34, enMax = 23, min = 14) {
    const body = $(bodyId), ar = $(arId), en = $(enId);
    let scale = 1;
    for (let i = 0; i < 24; i++) {
      ar.style.fontSize = Math.max(min, arMax * scale) + "px";
      en.style.fontSize = Math.max(min, enMax * scale) + "px";
      if (body.scrollHeight <= body.clientHeight + 1 || arMax * scale <= min) break;
      scale -= 0.06;
    }
  }
  var verseKey = "";
  function renderVerse() {
    const box = $("verse");
    if (!S.showVerse) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    const v = verseOfDay(/* @__PURE__ */ new Date(), S.location.timeZone);
    $("verse-title").textContent = t("verse_title");
    if (!v) {
      $("verse-ar").textContent = "";
      $("verse-en").textContent = t("verse_none");
      $("verse-ref").textContent = "";
      return;
    }
    const key = v.surah + ":" + v.ayah + S.lang + S.hadithMode;
    if (key === verseKey) return;
    verseKey = key;
    $("verse-ar").textContent = v.arabic || "";
    $("verse-en").textContent = S.hadithMode === "ar" ? "" : v.english || "";
    $("verse-ref").textContent = S.lang === "ar" ? `\u0633\u0648\u0631\u0629 ${v.surahAr} (${v.surah}) \xB7 \u0627\u0644\u0622\u064A\u0629 ${v.ayah}` : `Surah ${v.surahEn} (${v.surah}:${v.ayah})`;
    fitText("verse-body", "verse-ar", "verse-en");
  }
  function renderHadith() {
    const box = $("hadith");
    document.querySelector(".bottom").classList.toggle("hadith-hidden", hadithHidden || S.hadithMode === "off");
    if (hadithHidden || S.hadithMode === "off" || hadithCount() === 0) {
      if (hadithCount() === 0 && !hadithHidden && S.hadithMode !== "off") {
        $("hadith-ar").textContent = "";
        $("hadith-en").textContent = t("hadith_none");
        $("hadith-ref").textContent = "";
      }
      if (hadithHidden || S.hadithMode === "off") return;
      return;
    }
    const base = indexFor(/* @__PURE__ */ new Date(), S.hadithRotate, S.location.timeZone, prayersPassedToday());
    const h = hadithAt(base + hadithBrowseOffset);
    if (!h) return;
    box.classList.remove("ar-only", "en-only", "long", "xlong");
    if (S.hadithMode === "ar") box.classList.add("ar-only");
    if (S.hadithMode === "en") box.classList.add("en-only");
    const len = (S.hadithMode === "en" ? 0 : (h.arabic || "").length) + (S.hadithMode === "ar" ? 0 : (h.english || "").length);
    $("hadith-ar").textContent = h.arabic || "";
    $("hadith-en").textContent = h.english || "";
    const ref = `${h.collection} ${h.number}` + (h.grade ? ` \xB7 ${t("grade")}: ${h.grade}` : "") + (hadithBrowseOffset ? `  (${hadithBrowseOffset > 0 ? "+" : ""}${hadithBrowseOffset})` : "");
    $("hadith-ref").textContent = ref;
    fitText("hadith-body", "hadith-ar", "hadith-en");
  }
  function prayersPassedToday() {
    const now = /* @__PURE__ */ new Date();
    const tt = computeTimes(ymdInZone(now, S.location.timeZone), cfg());
    return PRAYERS.filter((p) => tt.times[p] <= now).length;
  }
  function tick() {
    const now = /* @__PURE__ */ new Date();
    const ck = fmtClock(now);
    const cm = ck.match(/^(.*?)\s*([AP]M)$/i);
    $("clock").innerHTML = cm ? `${cm[1]}<small>${cm[2]}</small>` : ck;
    const g = gregorianString(now, S.lang, S.location.timeZone);
    $("greg").textContent = g;
    $("greg2").textContent = g;
    $("hijri").textContent = hijriString(now, S.lang, S.hijriOffset, S.location.timeZone);
    const np = nextPrayer(now, cfg());
    const diff = Math.max(0, Math.floor((np.at - now) / 1e3));
    $("cd-h").textContent = pad(Math.floor(diff / 3600));
    $("cd-m").textContent = pad(Math.floor(diff / 60) % 60);
    $("cd-s").textContent = pad(diff % 60);
    $("next-name").textContent = t(np.name);
    $("next-time").textContent = fmtTime(np.at) + (np.tomorrow ? ` \xB7 ${t("tomorrow")}` : "");
    renderPrayers(np.today, np.name, diff, np.tomorrow ? np.at : null);
    const hi = indexFor(now, S.hadithRotate, S.location.timeZone, prayersPassedToday());
    if (hi !== hadithIdx) {
      hadithIdx = hi;
      hadithBrowseOffset = 0;
      renderHadith();
    }
    renderNight(np.today);
    renderVerse();
    chimeCheck(now);
  }
  function renderSettings() {
    const defs = settingDefs(t);
    settingsFocus = Math.max(0, Math.min(settingsFocus, defs.length - 1));
    const list = $("settings-list");
    list.innerHTML = defs.map((d, i) => {
      const v = getPath(S, d.id);
      const shown = d.type === "action" ? "\u25B6" : d.show ? d.show(v) : String(v);
      return `<div class="setting ${i === settingsFocus ? "focus" : ""} ${d.sub ? "sub" : ""}"><span>${d.label}</span><span class="val">\u25C0 ${shown} \u25B6</span></div>`;
    }).join("");
    keepFocusVisible(list);
  }
  function keepFocusVisible(list) {
    list.style.transform = "";
    const f = list.querySelector(".focus");
    if (!f) return;
    list.scrollTop = Math.max(0, f.offsetTop - list.clientHeight / 2 + f.offsetHeight / 2);
  }
  function changeSetting(dir) {
    const d = settingDefs(t)[settingsFocus];
    if (d.type === "action") {
      toggleSettings(false);
      if (d.id === "downloadLib") ensureLibraries(true);
      return;
    }
    let v = getPath(S, d.id);
    if (d.type === "cycle") {
      const i = d.list.indexOf(v);
      v = d.list[((i + dir) % d.list.length + d.list.length) % d.list.length];
    } else {
      v = Math.min(d.max, Math.max(d.min, +(v + dir * d.step).toFixed(2)));
    }
    setPath(S, d.id, v);
    saveSettings(S);
    if (d.id === "cityId") {
      const c = cityById(v);
      S.location = { lat: c.lat, lng: c.lng, timeZone: c.tz, label: c.label.split(",")[0] };
      S.method = c.method;
      saveSettings(S);
      applyLang();
      nightKey = "";
      hadithIdx = -1;
      scheduler.fired = {};
    }
    if (d.id === "lang") applyLang();
    if (d.id === "keepAlive") applyKeepAlive();
    lastRenderedDay = "";
    verseKey = "";
    nightKey = "";
    renderSettings();
    tick();
    renderHadith();
    publishSchedule();
  }
  function toggleSettings(open) {
    settingsOpen = open;
    $("settings").classList.toggle("hidden", !open);
    if (open) renderSettings();
  }
  var seq = new Sequencer($("seq"), (status) => {
    $("seq-status").textContent = status;
  });
  function seqLabels() {
    return { countdown: t("seq_countdown"), adhan: t("seq_adhan"), duaa: t("seq_duaa"), wait: t("seq_wait"), extra: t("seq_extra") };
  }
  var awakeVideo = null;
  async function startAwake() {
    try {
      awakeVideo = document.createElement("video");
      Object.assign(awakeVideo, { src: "media/awake.mp4", loop: true, playsInline: true, className: "seq-awake" });
      awakeVideo.volume = 0.01;
      $("seq").prepend(awakeVideo);
      await awakeVideo.play();
      record("awake", "video playing");
    } catch (e) {
      record("awake", "video blocked: " + (e.message || e));
    }
    const a = $("keepalive");
    if (!a.getAttribute("src")) a.src = "media/silence.mp3";
    a.volume = 0.01;
    a.play().catch(() => {
    });
  }
  function stopAwake() {
    if (awakeVideo) {
      try {
        awakeVideo.pause();
        awakeVideo.remove();
      } catch (e) {
      }
      awakeVideo = null;
    }
    applyKeepAlive();
  }
  async function playPrayer(prayer, mode = "full", countdownUntil = null) {
    const c = __spreadValues({}, S.sequence[prayer]);
    if (mode === "adhan") c.duaaEnabled = false, c.extras = [];
    if (mode === "duaa") c.adhan = null, c.extras = [], c.delayBeforeDuaa = 0;
    $("seq-prayer").textContent = S.lang === "ar" ? PRAYER_AR[prayer] : `${t(prayer)}  ${PRAYER_AR[prayer]}`;
    guard.touch();
    record("play", `${prayer} ${mode}`);
    const t0 = Date.now();
    await startAwake();
    try {
      await seq.run(prayer, c, seqLabels(), countdownUntil ? { countdownUntil } : {});
    } finally {
      stopAwake();
    }
    record("play-done", `${prayer} after ${Math.round((Date.now() - t0) / 1e3)}s`);
    if (S.piUrl) fetch(S.piUrl.replace(/\/$/, "") + "/done", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ prayer, mode, seconds: Math.round((Date.now() - t0) / 1e3) }) }).catch(() => {
    });
    guard.touch();
    tick();
    renderHadith();
  }
  var scheduler = new Scheduler(
    () => computeTimes(ymdInZone(/* @__PURE__ */ new Date(), S.location.timeZone), cfg()).times,
    () => {
      const d = ymdInZone(/* @__PURE__ */ new Date(), S.location.timeZone);
      return `${d.year}-${d.month}-${d.day}`;
    },
    (prayer, at) => {
      record("fire", prayer + (document.hidden ? " (hidden!)" : ""));
      if (S.autoAdhan && S.sequence[prayer].enabled && !seq.isRunning()) playPrayer(prayer, "full", at.getTime() > Date.now() ? at : null);
    }
  );
  scheduler.start();
  var lastChimeSlot = -1;
  function chimeCheck(now) {
    const c = S.chime;
    if (!c || !c.enabled) return;
    const mins = Math.floor(now.getTime() / 6e4);
    if (mins % c.everyMinutes !== 0) return;
    if (mins === lastChimeSlot) return;
    lastChimeSlot = mins;
    if (seq.isRunning() || isQuiet()) return;
    const a = new Audio(c.src);
    a.volume = c.volume;
    a.play().then(() => record("chime")).catch((e) => record("chime-blocked", e.message));
  }
  var SIM_ITEMS = PRAYERS.flatMap((p) => [{ p, mode: "full" }, { p, mode: "adhan" }, { p, mode: "duaa" }]);
  function renderSim() {
    simFocus = Math.max(0, Math.min(simFocus, SIM_ITEMS.length - 1));
    $("sim-list").innerHTML = SIM_ITEMS.map((it, i) => {
      const label = it.mode === "full" ? `${t(it.p)} \u2014 ${t("sim_full")}` : `${t(it.p)} \u2014 ${t(it.mode === "adhan" ? "sim_adhan_only" : "sim_duaa_only")}`;
      return `<div class="setting ${i === simFocus ? "focus" : ""} ${it.mode !== "full" ? "sub" : ""}"><span>${label}</span><span class="val">\u25B6</span></div>`;
    }).join("");
    keepFocusVisible($("sim-list"));
  }
  function toggleSim(open) {
    simOpen = open;
    $("sim").classList.toggle("hidden", !open);
    if (open) renderSim();
  }
  function renderDiag() {
    const rows = getLog().slice(-30).map((r) => `<div class="k-${r.kind}">${r.ts}  ${r.kind.padEnd(10)} ${r.detail}</div>`).join("");
    $("diag-log").innerHTML = rows || "(no events yet)";
  }
  function toggleDiag(open) {
    diagOpen = open;
    $("diag").classList.toggle("hidden", !open);
    if (open) renderDiag();
  }
  function applyKeepAlive() {
    const a = $("keepalive");
    if (S.keepAlive) {
      if (!a.getAttribute("src")) a.src = "media/silence.mp3";
      a.volume = 0.01;
      a.play().then(() => record("keepalive", "playing")).catch((e) => record("keepalive-blocked", e.message));
    } else {
      a.pause();
    }
  }
  document.addEventListener("keydown", (e) => {
    guard.touch();
    const k = e.keyCode;
    if (seq.isRunning()) {
      if (k === KEYS.BACK) seq.cancel();
      e.preventDefault();
      return;
    }
    if (diagOpen) {
      if (k === KEYS.BACK || k === 48) toggleDiag(false);
      else if (k === KEYS.OK) {
        $("diag-log").textContent = "Running probes\u2026";
        runProbes(() => renderDiag());
      } else if (k === KEYS.GREEN) {
        clearLog();
        renderDiag();
      }
      e.preventDefault();
      return;
    }
    if (simOpen) {
      if (k === KEYS.BACK || k === KEYS.GREEN) toggleSim(false);
      else if (k === KEYS.UP) {
        simFocus--;
        renderSim();
      } else if (k === KEYS.DOWN) {
        simFocus++;
        renderSim();
      } else if (k === KEYS.OK) {
        const it = SIM_ITEMS[simFocus];
        toggleSim(false);
        playPrayer(it.p, it.mode, it.mode === "full" ? new Date(Date.now() + 3e4) : null);
      }
      e.preventDefault();
      return;
    }
    if (settingsOpen) {
      if (k === KEYS.BACK || k === KEYS.BLUE) {
        toggleSettings(false);
        e.preventDefault();
        return;
      }
      if (k === KEYS.UP) settingsFocus--;
      else if (k === KEYS.DOWN) settingsFocus++;
      else if (k === KEYS.LEFT) changeSetting(-1);
      else if (k === KEYS.RIGHT || k === KEYS.OK) changeSetting(1);
      renderSettings();
      e.preventDefault();
      return;
    }
    switch (k) {
      case KEYS.BLUE:
        toggleSettings(true);
        break;
      case KEYS.GREEN:
        toggleSim(true);
        break;
      case 48:
        toggleDiag(true);
        break;
      // '0' key
      case KEYS.YELLOW:
        S.lang = S.lang === "en" ? "ar" : "en";
        saveSettings(S);
        applyLang();
        tick();
        renderHadith();
        break;
      case KEYS.RED:
        hadithHidden = !hadithHidden;
        renderHadith();
        break;
      case KEYS.LEFT:
        hadithBrowseOffset--;
        renderHadith();
        break;
      case KEYS.RIGHT:
        hadithBrowseOffset++;
        renderHadith();
        break;
      case KEYS.BACK:
        e.preventDefault();
        break;
      // never exit on Back; this is a dashboard
      default:
        return;
    }
    e.preventDefault();
  });
  function buildSchedule() {
    const days = [];
    for (let d = 0; d < 2; d++) {
      const ymd = ymdInZone(new Date(Date.now() + d * 864e5), S.location.timeZone);
      const tt = computeTimes(ymd, cfg());
      days.push({
        day: `${ymd.year}-${String(ymd.month).padStart(2, "0")}-${String(ymd.day).padStart(2, "0")}`,
        times: Object.fromEntries(PRAYERS.map((p) => [p, tt.times[p].toISOString()]))
      });
    }
    return {
      version: 1,
      generated: (/* @__PURE__ */ new Date()).toISOString(),
      city: S.location.label,
      timeZone: S.location.timeZone,
      method: S.method,
      autoAdhan: S.autoAdhan,
      tvVolume: S.tvVolume,
      enabled: Object.fromEntries(PRAYERS.map((p) => [p, !!S.sequence[p].enabled])),
      countdownSeconds: 30,
      days
    };
  }
  async function publishSchedule() {
    const sched = buildSchedule();
    try {
      localStorage.setItem("prayertv.schedule.v1", JSON.stringify(sched));
    } catch (e) {
    }
    if (S.piUrl) {
      try {
        const r = await fetch(S.piUrl.replace(/\/$/, "") + "/schedule", { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(sched) });
        record("schedule", r.ok ? "pushed to Pi" : "Pi replied " + r.status);
      } catch (e) {
        record("schedule", "Pi unreachable: " + (e.message || e).slice(0, 60));
      }
    }
    return sched;
  }
  function handleLaunchParams(p) {
    try {
      if (typeof p === "string") p = JSON.parse(p);
    } catch (e) {
      return;
    }
    if (!p || !p.action) return;
    record("launch-param", JSON.stringify(p));
    if (p.action === "schedule") {
      publishSchedule();
      return;
    }
    if (p.action !== "play" || !PRAYERS.includes(p.prayer)) return;
    const cd = Number(p.countdown) || 0;
    if (seq.isRunning()) return;
    scheduler.markFired(p.prayer, scheduler.getDayKey());
    playPrayer(p.prayer, p.mode || "full", cd > 0 ? new Date(Date.now() + cd * 1e3) : null);
  }
  document.addEventListener("webOSRelaunch", (e) => handleLaunchParams(e.detail));
  try {
    if (window.webOSSystem && webOSSystem.launchParams) handleLaunchParams(webOSSystem.launchParams);
  } catch (e) {
  }
  installLifecycleTracking();
  setTimeout(publishSchedule, 3e3);
  setInterval(publishSchedule, 6 * 3600 * 1e3);
  applyKeepAlive();
  onVisibility((visible) => {
    if (visible) {
      tick();
      applyKeepAlive();
    }
  });
  applyLang();
  var downloading = false;
  async function ensureLibraries(force = false) {
    if (downloading) return;
    if (!force && librariesLoaded()) return;
    downloading = true;
    const w = $("devmode-warning");
    const show = (m) => {
      w.textContent = m;
      w.classList.remove("hidden");
    };
    try {
      show(t("lib_downloading"));
      const n = await downloadLibraries((m) => show(m + "  (" + (/* @__PURE__ */ new Date()).toLocaleTimeString() + ")"));
      show(`${t("lib_done")}: ${n.hadith} Hadith, ${n.verses} ${t("verses")}`);
      hadithIdx = -1;
      verseKey = "";
      renderHadith();
      renderVerse();
      setTimeout(() => w.classList.add("hidden"), 6e4);
    } catch (e) {
      show(`${t("lib_failed")}: ${e.message || e}`);
      if (!force) setTimeout(() => ensureLibraries(), 10 * 60 * 1e3);
    } finally {
      downloading = false;
    }
  }
  Promise.all([loadHadith(), loadVerses()]).then(() => {
    renderHadith();
    verseKey = "";
    renderVerse();
    ensureLibraries();
  });
  tick();
  setInterval(tick, 1e3);
})();
