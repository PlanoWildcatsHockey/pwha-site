/**
 * Filters for the coaches page (src/pages/coaches/index.njk).
 */

// School year a season belongs to (start year), same rule as players.js:
// summer and leveling events start the next school year, spring City
// Championships / Texas Cup close the current one.
const schoolYear = id => {
  const [y1, y2] = (id.match(/\d{4}/g) ?? []).map(Number);
  if (!y1) return null;
  if (y2) return y1;
  if (/summer|leveling/.test(id)) return y1;
  if (/championship|cup/.test(id)) return y1 - 1;
  return y1;
};

const rank = role => (/head coach/i.test(role) ? 0 : /assistant/i.test(role) ? 1 : /manager/i.test(role) ? 3 : 2);
const isLeagueSeason = id => /^\d{4}-\d{4}$/.test(id);

/**
 * Who coached each school year, newest first:
 *   {year, label ("2026-27"), jvLabel, varsityHead, jvHead, assistants, managers}
 * Each name is {name, slug}. The league season's staff wins; when a school
 * year has no league-season staff on record, its other events fill in.
 * Someone who was head coach of one team and assistant of the other is
 * listed as head coach only.
 */
export const staffBySeason = coaches => {
  if (!Array.isArray(coaches)) return [];
  const years = new Map();
  for (const c of coaches) {
    for (const s of c.seasons) {
      const y = schoolYear(s.season);
      if (y == null) continue;
      if (!years.has(y)) years.set(y, {year: y, rows: [], jvLabel: 'JV'});
      const entry = years.get(y);
      entry.rows.push({...s, coach: {name: c.name, slug: c.slug, lastName: c.lastName}});
      if (s.team !== 'varsity' && isLeagueSeason(s.season)) entry.jvLabel = s.teamLabel;
    }
  }
  return [...years.values()]
    .sort((a, b) => b.year - a.year)
    .map(({year, rows, jvLabel}) => {
      const league = rows.filter(r => isLeagueSeason(r.season));
      const use = league.length ? league : rows;
      const head = team => {
        const hits = use.filter(r => r.team === team && rank(r.role) === 0);
        return [...new Map(hits.map(r => [r.coach.slug, r.coach])).values()];
      };
      const varsityHead = head('varsity');
      const jvHead = head('junior-varsity');
      const heads = new Set([...varsityHead, ...jvHead].map(c => c.slug));
      const pick = test =>
        [...new Map(use.filter(r => test(r.role) && !heads.has(r.coach.slug)).map(r => [r.coach.slug, r.coach])).values()]
          .sort((a, b) => a.lastName.localeCompare(b.lastName));
      return {
        year,
        label: `${year}-${String(year + 1).slice(2)}`,
        jvLabel,
        varsityHead,
        jvHead,
        assistants: pick(r => rank(r) === 1 || rank(r) === 2),
        managers: pick(r => rank(r) === 3)
      };
    });
};
