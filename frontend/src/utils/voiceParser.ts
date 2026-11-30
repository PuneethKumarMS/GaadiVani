import type { Category, ParsedEntry, ParseResult } from '../types/trip';

const UNITS: Record<string, number> = {
  ek: 1, ik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, chār: 4,
  paanch: 5, panch: 5, paach: 5, chhe: 6, chhah: 6, che: 6, saat: 7, aath: 8,
  nau: 9, das: 10, bees: 20, tees: 30, chalis: 40, pachas: 50, pachaas: 50,
  saath: 60, sattar: 70, assi: 80, nabbe: 90, dedh: 1.5, dhai: 2.5, dhaai: 2.5, adhai: 2.5,
};
const MULTIPLIERS: Record<string, number> = {
  sau: 100, so: 100, hundred: 100, hazaar: 1000, hazar: 1000, hajar: 1000,
  hajaar: 1000, thousand: 1000, k: 1000, lakh: 100000, lac: 100000,
};
// Words that are also common Hindi verbs/fillers; only numeric before a multiplier, hours or rupees.
const AMBIGUOUS_UNITS = new Set(['do', 'ek', 'che', 'das', 'saath']);
const AMBIGUOUS_MULT = new Set(['so', 'k']);
const HOUR_WORDS = new Set(['ghante', 'ghanta', 'ghanton', 'hours', 'hour', 'hrs', 'hr', 'ghante.']);
const RUPEE_WORDS = new Set(['rupaye', 'rupaya', 'rupay', 'rupee', 'rupees', 'rs', 'rupiya', 'rupiye']);
const CLAUSE_BREAKS = new Set([',', ';', '.', '!', '?', 'aur', 'and', 'phir', 'fir', 'tatha', 'plus']);

const CATEGORY_KEYWORDS: [Category, string[]][] = [
  ['Detention', ['detention', 'ghante', 'ghanta', 'ghanton', 'waiting', 'hours', 'hour', 'hrs', 'intezaar', 'intezar']],
  ['Diesel', ['diesel', 'fuel', 'petrol', 'dijal', 'dizel', 'disel', 'cng']],
  ['Loading/Hamali', ['hamali', 'hammali', 'unloading', 'loading', 'labour', 'labor', 'mazdoori', 'majdoori', 'coolie']],
  ['Toll/RTO', ['toll', 'tol', 'fastag', 'kaanta', 'kanta', 'weighbridge', 'rto', 'police', 'challan', 'naka', 'checkpost']],
  ['Repair', ['puncture', 'panchar', 'tyre', 'tire', 'repair', 'mechanic', 'mistri', 'garage', 'service']],
  ['Food/Bhatta', ['khana', 'food', 'bhatta', 'chai', 'nashta', 'dhaba', 'lunch', 'dinner', 'breakfast', 'meal']],
];
const KEYWORD_TO_CATEGORY = new Map<string, Category>();
CATEGORY_KEYWORDS.forEach(([cat, words]) => words.forEach((w) => KEYWORD_TO_CATEGORY.set(w, cat)));

const PLACE_NOUNS = 'pump|petrol pump|toll|toll plaza|godown|kaanta|kanta|dhaba|naka|plaza|checkpost|garage|warehouse|hotel|bypass|depot|yard|gate|mandi|market|station|circle|chowk';
const LOC_BEFORE_POSTPOSITION = new RegExp(
  `([\\p{L}\\p{M}]+(?:\\s+(?:${PLACE_NOUNS}))?)\\s+(?:pe|par|pr|mein|me|ke paas|wale)(?=\\s|$)`,
  'gu',
);
const LOC_AFTER_AT = new RegExp(`(?:^|\\s)(?:at|near)\\s+([\\p{L}\\p{M}]+(?:\\s+(?:${PLACE_NOUNS}))?)`, 'gu');
const LOC_STOPWORDS = new Set([
  ...KEYWORD_TO_CATEGORY.keys(), ...RUPEE_WORDS, ...Object.keys(UNITS), ...Object.keys(MULTIPLIERS),
  'ka', 'ke', 'ki', 'hua', 'hui', 'diya', 'diye', 'entry', 'trip', 'jo', 'yeh', 'ye', 'wo', 'maine', 'humne', 'gaadi', 'truck',
]);

// Word-level transliteration so Devanagari / Kannada / Tamil speech hits the same keyword tables.
const SCRIPT_WORDS: Record<string, string> = {
  'डीजल': 'diesel', 'डीज़ल': 'diesel', 'पेट्रोल': 'petrol', 'टोल': 'toll', 'फास्टैग': 'fastag', 'कांटा': 'kaanta', 'काँटा': 'kaanta',
  'खाना': 'khana', 'चाय': 'chai', 'भत्ता': 'bhatta', 'घंटे': 'ghante', 'घंटा': 'ghanta', 'हज़ार': 'hazaar', 'हजार': 'hazaar',
  'सौ': 'sau', 'रुपये': 'rupaye', 'रुपए': 'rupaye', 'रुपया': 'rupaya', 'पंप': 'pump', 'पर': 'par', 'पे': 'pe', 'में': 'mein',
  'और': 'aur', 'ट्रिप': 'trip', 'खत्म': 'khatam', 'ख़त्म': 'khatam', 'शुरू': 'shuru', 'हिसाब': 'hisaab', 'नहीं': 'nahi',
  'पंचर': 'puncture', 'टायर': 'tyre', 'हमाली': 'hamali', 'अनलोडिंग': 'unloading', 'लोडिंग': 'loading', 'डिटेंशन': 'detention',
  'गलत': 'galat', 'ग़लत': 'galat', 'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char', 'पांच': 'paanch', 'पाँच': 'paanch',
  'ढाई': 'dhai', 'डेढ़': 'dedh', 'गोदाम': 'godown', 'गोडाउन': 'godown', 'से': 'se', 'एडवांस': 'advance', 'पिछला': 'pichla',
  'पिछली': 'pichla', 'एंट्री': 'entry', 'डिलीट': 'delete', 'का': 'ka', 'के': 'ke', 'की': 'ki', 'हुआ': 'hua', 'दिए': 'diye',
  'दिया': 'diya', 'मिला': 'mila', 'था': 'tha', 'बनाओ': 'banao', 'करो': 'karo', 'पुलिस': 'police', 'रिपेयर': 'repair',
  'ಡೀಸೆಲ್': 'diesel', 'ಟೋಲ್': 'toll', 'ಊಟ': 'khana', 'ಟೀ': 'chai', 'ಗಂಟೆ': 'ghante', 'ಸಾವಿರ': 'hazaar', 'ನೂರು': 'sau',
  'ರೂಪಾಯಿ': 'rupaye', 'ಮತ್ತು': 'aur', 'ಪಂಕ್ಚರ್': 'puncture', 'ಹಮಾಲಿ': 'hamali', 'ಟೈರ್': 'tyre', 'ಪಂಪ್': 'pump',
  'டீசல்': 'diesel', 'டோல்': 'toll', 'சாப்பாடு': 'khana', 'டீ': 'chai', 'மணி': 'ghante', 'ஆயிரம்': 'hazaar', 'நூறு': 'sau',
  'ரூபாய்': 'rupaye', 'மற்றும்': 'aur', 'பஞ்சர்': 'puncture', 'டயர்': 'tyre', 'பம்ப்': 'pump',
};

const SCRIPT_DIGIT_BASES = [0x0966, 0x0ce6, 0x0be6];

function toLatinDigits(text: string): string {
  return text.replace(/[\u0966-\u096f\u0ce6-\u0cef\u0be6-\u0bef]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const base = SCRIPT_DIGIT_BASES.find((b) => code >= b && code <= b + 9) ?? code;
    return String(code - base);
  });
}

function tokenize(raw: string): string[] {
  let t = toLatinDigits(raw.toLowerCase());
  while (/(\d),(\d{2,3})(?!\d)/.test(t)) t = t.replace(/(\d),(\d{2,3})(?!\d)/g, '$1$2');
  t = t
    .replace(/₹\s*/g, ' ')
    .replace(/\brs\.?\s*(?=\d)/g, '')
    .replace(/(\d)(k)\b/g, '$1 k')
    .replace(/[→]/g, ' ')
    .replace(/([,;!?।|])/g, ' $1 ')
    .replace(/\.(?!\d)/g, ' . ');
  return t
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w === '।' || w === '|' ? '.' : SCRIPT_WORDS[w] ?? w));
}

function readNumber(toks: string[], start: number): { value: number; next: number } | null {
  let i = start, total = 0, current = 0, used = false, afterMult = false;
  while (i < toks.length) {
    const w = toks[i];
    const nxt = toks[i + 1] ?? '';
    const canAdd = !used || afterMult;
    if (/^\d+(\.\d+)?$/.test(w) && canAdd) {
      current += parseFloat(w); used = true; afterMult = false; i++; continue;
    }
    const unitOk = w in UNITS && canAdd &&
      (!AMBIGUOUS_UNITS.has(w) || nxt in MULTIPLIERS || HOUR_WORDS.has(nxt) || RUPEE_WORDS.has(nxt));
    if (unitOk) {
      current += UNITS[w]; used = true; afterMult = false; i++; continue;
    }
    if (w in MULTIPLIERS && !afterMult && (used || !AMBIGUOUS_MULT.has(w))) {
      const m = MULTIPLIERS[w];
      current = (current || 1) * m;
      if (m >= 1000) { total += current; current = 0; }
      used = true; afterMult = true; i++; continue;
    }
    break;
  }
  return used ? { value: Math.round((total + current) * 100) / 100, next: i } : null;
}

/** Converts spoken Hindi/regional numbers and formatted digits into plain digits. */
export function normalizeNumbers(raw: string): string[] {
  const toks = tokenize(raw);
  const out: string[] = [];
  let i = 0;
  while (i < toks.length) {
    const num = readNumber(toks, i);
    if (num) { out.push(String(num.value)); i = num.next; } else { out.push(toks[i]); i++; }
  }
  return out;
}

function titleCase(s: string): string {
  return s.replace(/(^|\s)(\p{L})/gu, (_, sp: string, ch: string) => sp + ch.toUpperCase());
}

function findLocation(clause: string): string | null {
  for (const re of [LOC_BEFORE_POSTPOSITION, LOC_AFTER_AT]) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(clause))) {
      const phrase = m[1].trim();
      const first = phrase.split(/\s+/)[0];
      if (!LOC_STOPWORDS.has(first) && !/^\d/.test(first)) return titleCase(phrase);
    }
  }
  return null;
}

function splitClauses(toks: string[]): string[][] {
  const clauses: string[][] = [[]];
  toks.forEach((w) => (CLAUSE_BREAKS.has(w) ? clauses.push([]) : clauses[clauses.length - 1].push(w)));
  return clauses.filter((c) => c.length);
}

interface NumHit { value: number; idx: number; isHours: boolean; used: boolean }

function parseClause(toks: string[], inheritedLocation: string) {
  const nums: NumHit[] = [];
  const cats: { cat: Category; idx: number; word: string }[] = [];
  toks.forEach((w, idx) => {
    if (/^\d+(\.\d+)?$/.test(w)) nums.push({ value: parseFloat(w), idx, isHours: HOUR_WORDS.has(toks[idx + 1] ?? ''), used: false });
    const cat = KEYWORD_TO_CATEGORY.get(w);
    if (cat && !cats.some((c) => c.cat === cat)) cats.push({ cat, idx, word: w });
  });
  const location = findLocation(toks.join(' ')) ?? inheritedLocation;
  const entries: ParsedEntry[] = [];
  const missing: Category[] = [];

  cats.forEach(({ cat, idx, word }) => {
    const wantsHours = cat === 'Detention';
    const pool = nums.filter((n) => !n.used && (wantsHours ? n.isHours || n.value <= 72 : !n.isHours));
    const best = pool.sort((a, b) => Math.abs(a.idx - idx) - Math.abs(b.idx - idx) || a.idx - b.idx)[0];
    if (!best || best.value <= 0) { missing.push(cat); return; }
    best.used = true;
    entries.push({
      category: cat,
      label: wantsHours ? 'Detention' : titleCase(word),
      amount: wantsHours ? 0 : best.value,
      hours: wantsHours ? best.value : 0,
      location,
    });
  });

  const hasRupeeWord = toks.some((w) => RUPEE_WORDS.has(w));
  if (!cats.length && hasRupeeWord) {
    const leftover = nums.find((n) => !n.used && !n.isHours);
    if (leftover) entries.push({ category: 'Other', label: 'Misc', amount: leftover.value, hours: 0, location });
  }
  return { entries, missing, location };
}

function firstCategory(toks: string[]): Category | undefined {
  for (const w of toks) {
    const c = KEYWORD_TO_CATEGORY.get(w);
    if (c) return c;
  }
  return undefined;
}

/** Single-pass parser for one spoken utterance: commands first, then multi-item expenses. */
export function parseUtterance(raw: string, fallbackLocation = 'On Route'): ParseResult {
  const toks = normalizeNumbers(raw);
  const text = toks.join(' ');

  if (/\btrip\b.*\b(shuru|start|chalu|begin)\b|\b(shuru|start)\b.*\btrip\b|\bnayi trip\b/.test(text)) {
    const route = text.match(/([\p{L}\p{M}]+)\s+se\s+([\p{L}\p{M}]+)/u);
    const PLATE_RE = /\b([a-z]{2})[\s-]*(\d{1,2})[\s-]*([a-z]{1,3})[\s-]*(\d{4})\b/;
    const plate = raw.toLowerCase().match(PLATE_RE);
    const noPlate = plate ? normalizeNumbers(raw.toLowerCase().replace(PLATE_RE, ' ')).join(' ') : text;
    const advMatch = noPlate.match(/advance\D*?(\d+(?:\.\d+)?)/) ?? noPlate.match(/(\d+(?:\.\d+)?)\D*?advance/);
    const adv = advMatch ? [advMatch[0], advMatch[1]] : null;
    return {
      vehicle: plate ? `${plate[1]}-${plate[2].padStart(2, '0')}-${plate[3]}-${plate[4]}`.toUpperCase() : undefined,
      kind: 'startTrip',
      origin: route ? titleCase(route[1]) : 'Origin',
      destination: route ? titleCase(route[2]) : 'Destination',
      cashAdvance: adv ? parseFloat(adv[1] ?? adv[2]) : 0,
    };
  }
  if (/\btrip\s+(khatam|khatm|khtm|end|finish|band|complete|poori|puri)\b|\bhisaab\s+(banao|dikhao|karo)\b|\bfinal\s+hisaab\b|\bsettlement\b/.test(text)) {
    return { kind: 'finishTrip' };
  }
  const edit = text.match(/(\d+(?:\.\d+)?)\s+(?:nahi|nahin|nai|nhi|not)\s+(?:balki\s+)?(\d+(?:\.\d+)?)/);
  if (edit) {
    return { kind: 'edit', category: firstCategory(toks), oldValue: parseFloat(edit[1]), newValue: parseFloat(edit[2]) };
  }
  if (/\b(galat|undo|delete|hatao|mitao|cancel|remove)\b|\bhata do\b/.test(text)) {
    return { kind: 'delete' };
  }

  const entries: ParsedEntry[] = [];
  const missing: Category[] = [];
  let location = fallbackLocation;
  splitClauses(toks).forEach((clause) => {
    const res = parseClause(clause, location);
    location = res.location;
    entries.push(...res.entries);
    missing.push(...res.missing);
  });

  if (entries.length) return { kind: 'entries', entries, missing };
  if (missing.length) return { kind: 'missing', missing };
  return { kind: 'unknown' };
}

export const MISSING_AMOUNT_PROMPT = 'Kitne rupaye ka kharcha hua? Kripya amount phir se bolein.';
