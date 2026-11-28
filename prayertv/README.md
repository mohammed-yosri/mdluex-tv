# Islamic Prayer Dashboard for LG webOS TVs

A full-screen prayer dashboard and automatic Adhan player that runs directly on an LG webOS TV (tested on an LG OLED C4, webOS 24). No rooting, no external hardware.

## What it does

- Live clock, Gregorian and Hijri dates (Hijri adjustable ±3 days)
- Five prayer times for your city, next prayer highlighted with a live countdown
- Sunrise, and Islamic night times (first third, midnight, last third)
- Verse of the Day (changes daily) and Hadith (changes after each prayer): Sahih al-Bukhari and Sahih Muslim only, Arabic + English, with collection, number and grade
- Automatic Adhan at each prayer (separate Fajr Adhan), followed by the Duaa after Adhan, with per-prayer volume and optional delay
- Half-hourly chime, quiet hours, OLED protection (pixel shift, idle dimming)
- English and Arabic interface (Yellow button)
- 60+ preset cities; ISNA, Muslim World League, Egyptian, Karachi and Umm al-Qura methods; Standard or Hanafi Asr; high-latitude rules; per-prayer minute offsets

## Limits (webOS platform rules, not bugs)

- The TV must be **on with the dashboard in front** for the Adhan to play. webOS suspends background apps, so nothing fires while Netflix/YouTube is open or the TV is in standby.
- Sideloaded apps run under LG **Developer Mode**, whose session expires if not renewed (open the Developer Mode app and press Extend). When it expires the app is removed; just reinstall.
- Turn off the TV's screensaver and 4-hour Auto Off in the TV settings for unattended use.

## Install (Mac/Windows/Linux + the TV on the same Wi-Fi)

1. On the TV: install **Developer Mode** from the LG Content Store, sign in with a free LG developer account, turn **Dev Mode Status** ON (TV reboots), then **Key Server** ON. Note the IP and passphrase.
2. On the computer: install Node.js (nodejs.org), then
   ```
   npm install -g @webos-tools/cli            # add sudo on Mac/Linux if permission denied
   ares-setup-device --add tv -i "host=TV_IP" -i "port=9922" -i "username=prisoner"
   ares-novacom --device tv --getkey          # enter the passphrase from the TV
   ares-device -i -d tv                       # should print modelName etc.
   ```
3. Package and install:
   ```
   ares-package prayertv
   ares-install -d tv com.ahmad.prayertv_0.9.2_all.ipk
   ares-launch -d tv com.ahmad.prayertv
   ```
4. On first launch the app downloads the Hadith and Quran library (needs internet once) and caches it on the TV.

## Remote control

| Key | Action |
|---|---|
| Blue | Settings (city, method, volumes, chime, quiet hours, dim…) |
| Green | Play now (simulate any prayer's Adhan / Duaa) |
| Yellow | English ⇄ Arabic |
| Red | Hide / show Hadith |
| ◀ ▶ | Browse previous / next Hadith |
| 0 | Diagnostics log and platform probes |
| Back | Stops Adhan playback |

## Files

- `media/adhan-madina.mp3`, `media/adhan-madina-fajr.mp3`, `media/duaa-after-adhan.mp3`, `media/chime.mp3`: replace with your own recordings if you like (same names)
- `media/bg.jpg`: background (1920×1080)
- `js/cities.js`: add your own city (lat, lng, IANA time zone)

## Data sources

Hadith: fawazahmed0/hadith-api (CC0). Quran: fawazahmed0/quran-api (CC0), fallback api.alquran.cloud. Prayer times are computed on the TV with the standard solar algorithm; no server is involved.
