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
