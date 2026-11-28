// i18n.js — English / Arabic strings.
const STR = {
  en: {
    next: 'Next Prayer', fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
    hadith_title: 'Hadith of the Day', hadith_none: 'Hadith library not loaded yet — see status line below',
    hint_settings: 'Settings', hint_lang: 'Language', hint_hadith: 'Hide Hadith', hint_browse: 'Browse Hadith',
    settings_title: 'Settings', settings_hint: '▲ ▼ choose  ·  ◀ ▶ change  ·  Back to close',
    s_lang: 'Language', s_city: 'City', s_method: 'Calculation method', s_asr: 'Asr method', s_highlat: 'High-latitude rule',
    off_fajr: 'Fajr offset', off_dhuhr: 'Dhuhr offset', off_asr: 'Asr offset', off_maghrib: 'Maghrib offset', off_isha: 'Isha offset',
    s_hijri: 'Hijri adjustment', days: 'days', s_clock: 'Clock format', s_hadith: 'Hadith display', s_hadith_rotate: 'Hadith rotation',
    s_dim: 'Dim when idle after', s_dim_level: 'Dim strength', s_shift: 'Pixel shift', never: 'Never', on: 'On', off: 'Off',
    asr_standard: 'Standard', asr_hanafi: 'Hanafi',
    hl_angle: 'Angle-based', hl_midnight: 'Middle of night', hl_seventh: 'One-seventh of night', hl_none: 'None',
    hm_both: 'Arabic + English', hm_ar: 'Arabic only', hm_en: 'English only', hm_off: 'Hidden',
    hr_prayer: 'After each prayer', hr_daily: 'Daily', hr_hourly: 'Hourly',
    verse_title: 'Verse of the Day', s_verse: 'Verse of the day', s_night: 'Night times strip',
    night_mid: 'Islamic midnight', night_last: 'Last third begins', night_first: 'First third ends',
    grade: 'Grade', tomorrow: 'tomorrow',
    until: 'Time Until Adhan', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds', in_: 'in',
    sq_duaa_volume: 'Duaa volume', s_quiet: 'Quiet hours', s_quiet_start: 'Quiet from', s_quiet_end: 'Quiet until', s_quiet_dim: 'Quiet-hours dim', verse_none: 'Verse library not loaded yet — see status line below', s_quran: 'Quran — read & listen', s_download_lib: 'Download Hadith & Quran library now', lib_downloading: 'Downloading Hadith & Quran library…', lib_done: 'Library ready', lib_failed: 'Library download failed', verses: 'verses', s_keepalive: 'Prevent screensaver (silent audio)', s_chime: 'Chime', s_chime_every: 'Chime every', s_chime_vol: 'Chime volume',
    hint_sim: 'Play now', sim_title: 'Simulation — play now', sim_hint: '▲ ▼ choose  ·  OK play  ·  Back to close',
    seq_hint: 'Back = stop', seq_countdown: 'Adhan begins in', seq_adhan: 'Adhan', seq_duaa: 'Duaa after Adhan', seq_wait: 'Pause', seq_extra: 'Reminder',
    sim_full: 'full sequence (with 30 s countdown)', sim_adhan_only: 'Adhan only', sim_duaa_only: 'Duaa only',
    sq_enabled: 'Adhan enabled', sq_volume: 'Volume', sq_tv_volume: 'TV master volume (Pi)', sq_duaa: 'Duaa after Adhan', sq_delay: 'Delay before Duaa', sq_return: 'Return to dashboard', sec: 's',
    sched_on: 'Automatic Adhan', fired_at: 'Played',
    devmode_warn: 'Developer Mode session may have expired — open the Developer Mode app and press Extend.',
  },
  ar: {
    next: 'الصلاة القادمة', fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
    hadith_title: 'حديث اليوم', hadith_none: 'لم يتم تحميل مكتبة الأحاديث بعد.',
    hint_settings: 'الإعدادات', hint_lang: 'اللغة', hint_hadith: 'إخفاء الحديث', hint_browse: 'تصفح الأحاديث',
    settings_title: 'الإعدادات', settings_hint: '▲ ▼ اختيار  ·  ◀ ▶ تغيير  ·  رجوع للإغلاق',
    s_lang: 'اللغة', s_city: 'المدينة', s_method: 'طريقة الحساب', s_asr: 'مذهب العصر', s_highlat: 'قاعدة خطوط العرض العليا',
    off_fajr: 'تعديل الفجر', off_dhuhr: 'تعديل الظهر', off_asr: 'تعديل العصر', off_maghrib: 'تعديل المغرب', off_isha: 'تعديل العشاء',
    s_hijri: 'تعديل التاريخ الهجري', days: 'يوم', s_clock: 'نظام الساعة', s_hadith: 'عرض الحديث', s_hadith_rotate: 'تبديل الحديث',
    s_dim: 'تعتيم عند الخمول بعد', s_dim_level: 'قوة التعتيم', s_shift: 'إزاحة البكسل', never: 'أبدًا', on: 'مفعّل', off: 'معطّل',
    asr_standard: 'الجمهور', asr_hanafi: 'الحنفي',
    hl_angle: 'حسب الزاوية', hl_midnight: 'منتصف الليل', hl_seventh: 'سُبع الليل', hl_none: 'بدون',
    hm_both: 'عربي + إنجليزي', hm_ar: 'عربي فقط', hm_en: 'إنجليزي فقط', hm_off: 'مخفي',
    hr_prayer: 'بعد كل صلاة', hr_daily: 'يوميًا', hr_hourly: 'كل ساعة',
    verse_title: 'آية اليوم', s_verse: 'آية اليوم', s_night: 'شريط أوقات الليل',
    night_mid: 'منتصف الليل الشرعي', night_last: 'بداية الثلث الأخير', night_first: 'نهاية الثلث الأول',
    grade: 'الدرجة', tomorrow: 'غدًا',
    until: 'الوقت المتبقي للأذان', hours: 'ساعات', minutes: 'دقائق', seconds: 'ثوانٍ', in_: 'بعد',
    sq_duaa_volume: 'صوت الدعاء', s_quiet: 'ساعات الهدوء', s_quiet_start: 'الهدوء من', s_quiet_end: 'الهدوء حتى', s_quiet_dim: 'تعتيم ساعات الهدوء', verse_none: 'لم يتم تحميل الآيات بعد', s_quran: 'القرآن — قراءة واستماع', s_download_lib: 'تنزيل مكتبة الحديث والقرآن الآن', lib_downloading: 'جارٍ تنزيل مكتبة الحديث والقرآن…', lib_done: 'المكتبة جاهزة', lib_failed: 'فشل تنزيل المكتبة', verses: 'آية', s_keepalive: 'منع شاشة التوقف (صوت صامت)', s_chime: 'النغمة', s_chime_every: 'النغمة كل', s_chime_vol: 'صوت النغمة',
    hint_sim: 'تشغيل الآن', sim_title: 'محاكاة — تشغيل الآن', sim_hint: '▲ ▼ اختيار  ·  OK تشغيل  ·  رجوع للإغلاق',
    seq_hint: 'رجوع = إيقاف', seq_countdown: 'يبدأ الأذان بعد', seq_adhan: 'الأذان', seq_duaa: 'دعاء بعد الأذان', seq_wait: 'انتظار', seq_extra: 'تذكير',
    sim_full: 'التسلسل الكامل (مع عدّ 30 ث)', sim_adhan_only: 'الأذان فقط', sim_duaa_only: 'الدعاء فقط',
    sq_enabled: 'تفعيل الأذان', sq_volume: 'الصوت', sq_tv_volume: 'صوت التلفاز (Pi)', sq_duaa: 'دعاء بعد الأذان', sq_delay: 'تأخير قبل الدعاء', sq_return: 'العودة للوحة', sec: 'ث',
    sched_on: 'الأذان التلقائي', fired_at: 'تم التشغيل',
    devmode_warn: 'قد تكون جلسة وضع المطوّر انتهت — افتح تطبيق Developer Mode واضغط Extend.',
  },
};

export function makeT(lang) {
  return key => (STR[lang] && STR[lang][key]) || STR.en[key] || key;
}

export const PRAYER_AR = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
