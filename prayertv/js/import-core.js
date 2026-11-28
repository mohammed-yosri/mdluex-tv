// import-core.js — shared by the Mac script (tools/import-hadith.js) and the TV's online bootstrap.
// Downloads from open datasets and filters/trims. It never generates text.
//   Hadith: fawazahmed0/hadith-api (CC0) — Sahih al-Bukhari + Sahih Muslim
//   Quran : fawazahmed0/quran-api  (CC0) — Arabic + Saheeh International (eng-ummmuhammad)

export const HBASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
export const QBASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1';
export const COLLECTIONS = {
  bukhari: { name: 'Sahih al-Bukhari', ar: 'ara-bukhari', en: 'eng-bukhari' },
  muslim:  { name: 'Sahih Muslim',     ar: 'ara-muslim',  en: 'eng-muslim'  },
};
export const MATN_MAX = 520, MATN_MIN = 40, VERSE_MAX = 340;

export async function getJSON(url, fetchFn = fetch) {
  const r = await fetchFn(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

const clean = s => String(s).replace(/[‎‏‪-‮]/g, '').replace(/\s+/g, ' ').trim();

// English (sunnah.com style): Narrated X: ... Allah's Messenger (ﷺ) said, "MATN"
export function narratorOf(text) {
  const m = text.match(/^\s*((?:It was |It is )?narrated(?: that| from| on the authority of)?[^:]{0,120}|[^:]{0,80} (?:reported|narrated)[^:]{0,80}):\s*/i);
  return m ? m[1].replace(/^(It was |It is )?narrated (that |from |on the authority of )?/i, '').trim() : '';
}
export function trimEnglish(text) {
  let narrator = '';
  const m = text.match(/^\s*((?:It was |It is )?narrated(?: that| from| on the authority of)?[^:]{0,120}|[^:]{0,80} (?:reported|narrated)[^:]{0,80}):\s*/i);
  if (m) { narrator = m[1].trim(); text = text.slice(m[0].length); }
  const q = text.match(/["“]([^"”]{20,})["”]/);
  if (q) return { narrator, matn: q[1].trim() };
  const s = text.match(/\b(?:said|saying)[:,]\s*(.{20,})$/is);
  if (s) return { narrator, matn: s[1].trim().replace(/^["“]|["”]$/g, '') };
  if (narrator && /\b(said|saying)\b/i.test(narrator) && text.trim().length >= 20) {
    return { narrator: narrator.replace(/\s+(?:as )?(?:said|saying).*$/i, '').trim(), matn: text.trim() };
  }
  return null;
}
// Arabic (sunnah.com style): ... صلى الله عليه وسلم ‏"‏ MATN ‏"‏
/** Drop the chain of transmitters (حدثنا … / أخبرنا …) and keep from the companion's report onward. */
export function stripIsnad(text) {
  const i = text.lastIndexOf('صلى الله عليه وسلم');
  if (i < 0) return text;
  const head = text.slice(0, i);
  const starts = ['سَمِعْتُ', 'قَالَ رَسُولُ', 'أَنَّ رَسُولَ', 'أَنَّ النَّبِيَّ', 'عَنِ النَّبِيِّ', 'عَنْ رَسُولِ', 'قَالَ النَّبِيُّ', 'كَانَ رَسُولُ', 'كَانَ النَّبِيُّ', 'قَالَ قَالَ', 'يَقُولُ'];
  let best = -1;
  for (const st of starts) { const k = head.lastIndexOf(st); if (k > best) best = k; }
  if (best < 0) return text;
  // include the companion's name clause just before (e.g. "عَنْ أَبِي هُرَيْرَةَ قَالَ") when it is short
  const pre = head.slice(0, best);
  const m = pre.match(/(عَنْ [^،]{3,40}(?: رضى الله عنه| رضى الله عنها)?[،,]?\s*(?:قَالَ|قَالَتْ)?\s*)$/);
  return (m ? m[1] : '') + text.slice(best);
}
export function trimArabic(text) {
  const q = text.match(/[‏]?"[‏]?\s*([^"]{15,})\s*[‏]?"/);
  if (q) return q[1].trim();
  const i = text.lastIndexOf('صلى الله عليه وسلم');
  if (i >= 0) {
    const rest = text.slice(i + 'صلى الله عليه وسلم'.length).replace(/^[\s‏"\.:،]+/, '').trim();
    if (rest.length >= 15) return rest.replace(/[‏"\s\.]+$/, '');
  }
  return null;
}

function shuffle(arr, seed) {
  for (let i = arr.length - 1; i > 0; i--) { seed = (seed * 48271) % 2147483647; const j = seed % (i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** Download + filter Hadith. log(msg) receives progress lines. */
export async function buildHadith(log = () => {}, fetchFn = fetch) {
  const items = [];
  for (const key of Object.keys(COLLECTIONS)) {
    const c = COLLECTIONS[key];
    log(`Downloading ${c.name} …`);
    const [ar, en] = await Promise.all([getJSON(`${HBASE}/${c.ar}.json`, fetchFn), getJSON(`${HBASE}/${c.en}.json`, fetchFn)]);
    const arMap = new Map(ar.hadiths.map(h => [h.hadithnumber, h.text]));
    let kept = 0, skipped = 0;
    for (const h of en.hadiths) {
      const a = arMap.get(h.hadithnumber);
      if (!a || !h.text) continue;
      const grades = (h.grades || []).map(g => String(g.grade || ''));
      if (grades.length && !grades.some(g => /sahih|صحيح/i.test(g))) { skipped++; continue; }
      const am = stripIsnad(a), en = h.text;
      if (!/صلى الله عليه وسلم/.test(a)) { skipped++; continue; }     // not a report of the Prophet's words/actions
      const L = am.length + en.length;
      if (L > MATN_MAX || L < MATN_MIN) { skipped++; continue; }
      items.push({ collection: c.name, number: h.hadithnumber, narrator: narratorOf(en),
        arabic: clean(am), english: clean(en), grade: 'Sahih' });
      kept++;
    }
    log(`  ${kept} short authentic Hadith kept, ${skipped} skipped`);
  }
  shuffle(items, 1448);
  return { source: 'fawazahmed0/hadith-api (CC0): ara/eng-bukhari, ara/eng-muslim', generated: new Date().toISOString(), items };
}

/** Fallback source: api.alquran.cloud (Uthmani + Saheeh International). */
async function buildQuranAlQuranCloud(log, fetchFn) {
  log('Trying alquran.cloud …');
  const [a, e] = await Promise.all([getJSON('https://api.alquran.cloud/v1/quran/quran-uthmani', fetchFn), getJSON('https://api.alquran.cloud/v1/quran/en.sahih', fetchFn)]);
  const vs = [];
  const enMap = new Map();
  for (const su of e.data.surahs) for (const ay of su.ayahs) enMap.set(su.number + ':' + ay.numberInSurah, ay.text);
  for (const su of a.data.surahs) for (const ay of su.ayahs) {
    const en = enMap.get(su.number + ':' + ay.numberInSurah); if (!en) continue;
    if (ay.text.length + en.length > VERSE_MAX || ay.text.length < 25) continue;
    vs.push({ surah: su.number, surahAr: su.name, surahEn: su.englishName, ayah: ay.numberInSurah, arabic: clean(ay.text), english: clean(en) });
  }
  shuffle(vs, 786);
  log(`  ${vs.length} short verses from alquran.cloud`);
  return { source: 'api.alquran.cloud: quran-uthmani + en.sahih', generated: new Date().toISOString(), items: vs };
}

/** Download + filter short Quran verses (primary source, falls back to alquran.cloud). */
export async function buildQuran(log = () => {}, fetchFn = fetch) {
  try { return await buildQuranPrimary(log, fetchFn); }
  catch (e) { log('Primary Quran source failed: ' + (e.message || e)); return await buildQuranAlQuranCloud(log, fetchFn); }
}
async function buildQuranPrimary(log, fetchFn) {
  log('Downloading Quran editions list …');
  const eds = await getJSON(`${QBASE}/editions.json`, fetchFn);
  const keys = Object.keys(eds);
  const pick = (...preds) => { for (const pr of preds) { const k = keys.find(pr); if (k) return k; } };
  const arEd = pick(k => k === 'ara-quranuthmani', k => /^ara-quranuthmani/.test(k), k => /^ara-quran(?!.*-la)/.test(k), k => /^ara-(?!.*-la)/.test(k));
  const enEd = pick(k => k === 'eng-ummmuhammad', k => /^eng-(sahih|saheeh)/.test(k), k => /^eng-(pickthall|yusufali|abdelhaleem)/.test(k), k => /^eng-/.test(k));
  log(`  editions: ${arEd} + ${enEd} (of ${keys.length})`);
  if (!arEd || !enEd) throw new Error('No Arabic/English Quran edition found. ara-* keys: ' + keys.filter(k => k.startsWith('ara-')).slice(0, 20).join(', '));
  const [qa, qe, info] = await Promise.all([getJSON(`${QBASE}/editions/${arEd}.json`, fetchFn), getJSON(`${QBASE}/editions/${enEd}.json`, fetchFn), getJSON(`${QBASE}/info.json`, fetchFn).catch(() => ({}))]);
  const arr = o => o.quran || o.verses || o.ayahs || (Array.isArray(o) ? o : null);
  const A = arr(qa), E = arr(qe);
  if (!A || !E) throw new Error('Unexpected Quran JSON shape: ' + Object.keys(qa).join(',') + ' / ' + Object.keys(qe).join(','));
  const ch = v => v.chapter ?? v.surah ?? v.sura, vn = v => v.verse ?? v.ayah ?? v.aya, tx = v => v.text ?? v.arabic ?? v.translation;
  log(`  ${A.length} Arabic verses, ${E.length} English verses`);
  const names = {};
  for (const c of (info.chapters || [])) names[c.chapter ?? c.number] = { ar: c.arabicname || c.name || '', en: c.englishname || c.name || '' };
  const arMapQ = new Map(A.map(v => [ch(v) + ':' + vn(v), tx(v)]));
  const vs = [];
  for (const v of E) {
    const a = arMapQ.get(ch(v) + ':' + vn(v)), e = tx(v);
    if (!a || !e) continue;
    if (String(a).length + String(e).length > VERSE_MAX || String(a).length < 25) continue;
    const nm = names[ch(v)] || { ar: '', en: '' };
    vs.push({ surah: ch(v), surahAr: nm.ar, surahEn: nm.en, ayah: vn(v), arabic: clean(a), english: clean(e) });
  }
  shuffle(vs, 786);
  if (!names[1]) log('  (Surah names not found in info.json; number only.)');
  return { source: `fawazahmed0/quran-api (CC0): ${arEd} + ${enEd}`, generated: new Date().toISOString(), items: vs };
}
