/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 23 -> "23rd". */
export const ordinal = n => {
  const v = Number(n);
  if (!Number.isFinite(v)) return n;
  const s = ['th', 'st', 'nd', 'rd'];
  const mod100 = v % 100;
  return v + (s[(mod100 - 20) % 10] || s[mod100] || s[0]);
};

/** Save percentage the hockey way: 0.8462 -> ".846", 1 -> "1.000". */
export const savePct = v => {
  const n = Number(v);
  if (v === null || v === undefined || !Number.isFinite(n)) return '';
  return n >= 1 ? '1.000' : n.toFixed(3).replace(/^0/, '');
};

/** League 24-hour game time to a clock label: "21:30" -> "9:30 PM". */
export const clock = t => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? '');
  if (!m) return t ?? '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};

/**
 * How wide, in ems, a page-hero title's longest word is in Inter Black
 * Italic caps, plus room for the jersey number beside it. The hero CSS
 * turns this into a font size (--fit-em: 100% of the column / this), so
 * long surnames shrink to fit a phone instead of breaking mid-word.
 * Letter widths were measured from the font (W and M run about 1 em, I
 * about a quarter). Long hyphenated names (Zavala-Dzhyoyeva) can break at
 * the hyphen, so only their longest part counts; 2026-2027 stays whole.
 */
const CAP_EM = {
  A: 0.788, B: 0.648, C: 0.728, D: 0.702, E: 0.602, F: 0.564, G: 0.735, H: 0.73, I: 0.271, J: 0.576,
  K: 0.739, L: 0.545, M: 0.936, N: 0.75, O: 0.756, P: 0.636, Q: 0.756, R: 0.648, S: 0.646, T: 0.667,
  U: 0.702, V: 0.788, W: 1.08, X: 0.766, Y: 0.755, Z: 0.675, '0': 0.691, '1': 0.432, '2': 0.627,
  '3': 0.649, '4': 0.682, '5': 0.627, '6': 0.655, '7': 0.592, '8': 0.659, '9': 0.654, '-': 0.455,
  "'": 0.352, '.': 0.353
};
const wordEm = w => [...w.toUpperCase()].reduce((sum, c) => sum + (CAP_EM[c] ?? 0.8), 0);

export const heroFit = (text, number) => {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const widest = Math.max(
    1,
    ...words.map(w => (w.includes('-') && w.length > 10 ? Math.max(...w.split('-').map(s => wordEm(s + '-'))) : wordEm(w)))
  );
  const digits = number ? String(number).length : 0;
  // Barlow Condensed digits run about half an em, plus the gap beside them.
  const numberRoom = digits ? digits * 0.5 + 0.4 : 0;
  // 6% spare for the italic overhang and rounding.
  return Math.round((widest + numberRoom) * 1.06 * 100) / 100;
};
