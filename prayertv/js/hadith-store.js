// hadith-store.js — serves verified Hadith from data/hadith.json (built by tools/import-hadith.js).
// Nothing here generates text: every entry comes from the imported source with collection + number + grade.
// Format of data/hadith.json:
//   { "source": "...", "generated": "ISO date", "items": [
//       { "collection": "Sahih al-Bukhari", "number": 1, "arabic": "...", "english": "...", "grade": "Sahih" }, ... ] }

import { buildHadith, buildQuran } from './import-core.js';

let items = [];
let verses = [];
let meta = { source: '', generated: '' };
const H_KEY = 'prayertv.lib.hadith.v1', Q_KEY = 'prayertv.lib.quran.v1';

async function readBundled(file) {
  try { const r = await fetch(file, { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return (j.items || []).length ? j : null; }
  catch { return null; }
}
// IndexedDB cache (localStorage is capped around 5 MB, which Arabic text can exceed). Falls back to localStorage.
function idb() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('prayertv', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('lib');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
async function readCache(key) {
  try {
    const db = await idb();
    const j = await new Promise((res, rej) => { const tx = db.transaction('lib', 'readonly').objectStore('lib').get(key); tx.onsuccess = () => res(tx.result); tx.onerror = () => rej(tx.error); });
    if (j && j.items && j.items.length) return j;
  } catch {}
  try { const j = JSON.parse(localStorage.getItem(key) || 'null'); return j && j.items && j.items.length ? j : null; } catch { return null; }
}
async function writeCache(key, j) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('lib', 'readwrite'); tx.objectStore('lib').put(j, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    return true;
  } catch (e) {
    try { localStorage.setItem(key, JSON.stringify(j)); return true; } catch { return false; }
  }
}

export async function loadHadith() {
  const j = await readBundled('data/hadith.json') || await readCache(H_KEY);
  items = j ? j.items.filter(h => h.collection && h.number != null && (h.arabic || h.english)) : [];
  meta = j ? { source: j.source || '', generated: j.generated || '' } : meta;
  return items.length;
}

/** Download both libraries on the TV itself and cache them. Returns {hadith, verses} counts. */
export async function downloadLibraries(log = () => {}) {
  const h = await buildHadith(log);
  if (!(await writeCache(H_KEY, h))) throw new Error('Storage full while saving Hadith');
  items = h.items;
  const q = await buildQuran(log);
  if (!(await writeCache(Q_KEY, q))) throw new Error('Storage full while saving verses');
  verses = q.items;
  return { hadith: h.items.length, verses: q.items.length };
}
export function librariesLoaded() { return items.length > 0 && verses.length > 0; }

export function hadithCount() { return items.length; }

/** Deterministic index: changes after each prayer ('prayer', default), daily, or hourly.
 *  prayersPassed = how many of today's 5 prayers have already occurred (0-5). */
export function indexFor(date, rotate, timeZone, prayersPassed = 0) {
  if (!items.length) return -1;
  const dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const slot = rotate === 'hourly' ? dayNum * 24 + date.getHours() : rotate === 'daily' ? dayNum : dayNum * 5 + prayersPassed;
  return ((slot % items.length) + items.length) % items.length;
}

export function hadithAt(i) {
  if (!items.length) return null;
  return items[((i % items.length) + items.length) % items.length];
}

// ---- Quran verse of the day (data/quran.json built by tools/import-hadith.js) ----
// Format: { items: [ { surah: 2, surahAr: 'البقرة', surahEn: 'Al-Baqarah', ayah: 255, arabic: '...', english: '...' } ] }
export async function loadVerses() {
  const j = await readBundled('data/quran.json') || await readCache(Q_KEY);
  verses = j ? j.items : [];
  return verses.length;
}
export function verseOfDay(date, timeZone) {
  if (!verses.length) return null;
  const dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return verses[((dayNum % verses.length) + verses.length) % verses.length];
}
