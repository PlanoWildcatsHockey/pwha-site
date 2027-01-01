/**
 * Championships and all-time leaders (history/championships.njk,
 * history/leaders.njk). Everything comes from the league archive data
 * already on `seasons` and `players`, so it covers 2014-15 onward.
 */

const LEVELING = /leveling/;

/** "2023-2024 Season" -> {year: "2023-24", event: "Season"};
    "2024 City Championships" -> {year: "2024", event: "City Championships"};
    "Inaugural Season" (id 1997) -> {year: "1997", event: "Inaugural Season"}. */
const yearAndEvent = s => {
  const m = /(\d{4})(?:-(\d{4}))?/.exec(s.name ?? '');
  if (!m) return {year: (/\d{4}/.exec(s.id) ?? [s.id])[0], event: s.name};
  const year = m[2] ? `${m[1]}-${m[2].slice(2)}` : m[1];
  const event = (s.name.replace(m[0], '').trim() || 'Season').replace(/^Season$/, 'Season');
  return {year, event};
};

/**
 * Titles and first-place finishes, newest first.
 * - titles: a season's `finish` / `jv_finish` in seasons.csv ("Champions").
 * - firsts: first place in the league standings, leaving out leveling
 *   events (those place teams into divisions rather than crown anyone).
 * Each entry: {season, team: "Varsity" | season.jvLabel, teamKey, finish,
 * record, rank, teams, division}.
 */
export const championships = seasons => {
  if (!Array.isArray(seasons)) return {titles: [], firsts: []};
  const titles = [];
  const firsts = [];
  const sorted = [...seasons].sort((a, b) => b.sortOrder - a.sortOrder);
  for (const s of sorted) {
    const teams = [
      {key: 'varsity', label: 'Varsity', data: s.varsity, finish: s.finish, division: s.league?.division},
      {key: 'junior-varsity', label: s.jvLabel, data: s.juniorVarsity, finish: s.jvFinish, division: s.league?.jvDivision}
    ];
    for (const t of teams) {
      const st = t.data?.standing;
      const entry = {
        season: s,
        ...yearAndEvent(s),
        team: t.label,
        teamKey: t.key,
        finish: t.finish,
        record: st?.record ?? t.data?.gameRecord ?? null,
        rank: st?.rank ?? null,
        teams: st?.teams ?? null,
        division: st?.division ?? t.division ?? null
      };
      if (t.finish && /champ/i.test(t.finish)) titles.push(entry);
      if (st?.rank === 1 && !LEVELING.test(s.id)) firsts.push(entry);
    }
  }
  return {titles, firsts};
};

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

/**
 * Top `limit` players by a career stat, e.g. careerLeaders(players,
 * "skater.pts") or careerLeaders(players, "goalie.svPct", {minGp: 20}).
 * Ties share a rank. Rows: {player, value, rank, years}.
 */
export const careerLeaders = (players, path, opts = {}) => {
  const {limit = 10, minGp = 0, ascending = false} = opts;
  if (!Array.isArray(players)) return [];
  const group = path.split('.')[0];
  const rows = players
    .filter(p => p.career)
    .map(p => {
      const c = p.career;
      let value = path === 'gaa' ? gaa(c.goalie) : get(c, path);
      const gp = group === 'goalie' || path === 'gaa' ? c.goalie?.gp : c.gp;
      return {player: p, value, gp, years: p.yearsPlayed};
    })
    .filter(r => typeof r.value === 'number' && Number.isFinite(r.value) && (r.gp ?? 0) >= minGp && (ascending || r.value > 0));
  return rank(rows, ascending, limit);
};

/**
 * Best single seasons: one row per player per season and team, league
 * seasons only (tournaments and festivals left out). Rows: {player,
 * value, rank, seasonName, season, teamLabel}.
 */
export const seasonLeaders = (players, path, opts = {}) => {
  const {limit = 10, minGp = 0, ascending = false} = opts;
  if (!Array.isArray(players)) return [];
  const rows = [];
  for (const p of players) {
    for (const s of p.seasons ?? []) {
      if (s.isTournament || LEVELING.test(s.season) || !s.total) continue;
      const line = path.startsWith('goalie') || path === 'gaa' ? s.total.goalie : s.total.skater;
      if (!line) continue;
      const value = path === 'gaa' ? gaa(line) : get(s.total, path);
      if (typeof value !== 'number' || !Number.isFinite(value) || (line.gp ?? 0) < minGp) continue;
      if (!ascending && value <= 0) continue;
      rows.push({player: p, value, season: s.season, seasonName: s.seasonName, teamLabel: s.teamLabel});
    }
  }
  return rank(rows, ascending, limit);
};

const gaa = g => (g && g.mp > 0 ? (g.ga * 60) / g.mp : null);

const rank = (rows, ascending, limit) => {
  rows.sort((a, b) => (ascending ? a.value - b.value : b.value - a.value) || a.player.lastName.localeCompare(b.player.lastName));
  let shown = rows.slice(0, limit);
  const last = shown.at(-1);
  let more = null;
  if (last) {
    // Keep everyone tied with the last place shown, unless that makes the
    // list much longer: then fold the tied group into one "and N more" row.
    const tied = rows.filter(r => r.value === last.value);
    const withTies = rows.filter((r, i) => i < limit || r.value === last.value);
    if (withTies.length <= limit + 2) {
      shown = withTies;
    } else {
      shown = rows.filter(r => r.value !== last.value).slice(0, limit);
      more = {more: tied.length, value: last.value};
    }
  }
  let prev = null;
  let place = 0;
  const ranked = shown.map((r, i) => {
    if (r.value !== prev) place = i + 1;
    prev = r.value;
    return {...r, rank: place};
  });
  if (more) ranked.push({...more, rank: ranked.length + 1});
  return ranked;
};

/**
 * Leading career scorer for each graduating class (players.csv grad_year),
 * newest class first. Skaters by career points (games as the tie-break),
 * every game on record. Rows: {year, leader, next: [2nd, 3rd], count,
 * current} where `current` means the class still has players on a roster.
 * Players without a grad year aren't counted.
 */
export const classLeaders = players => {
  if (!Array.isArray(players)) return [];
  const byYear = new Map();
  for (const p of players) {
    if (!p.gradYear || !p.career?.skater) continue;
    if (!byYear.has(p.gradYear)) byYear.set(p.gradYear, []);
    byYear.get(p.gradYear).push(p);
  }
  return [...byYear.entries()]
    .map(([year, list]) => {
      list.sort(
        (a, b) =>
          (b.career.skater.pts ?? 0) - (a.career.skater.pts ?? 0) ||
          (b.career.gp ?? 0) - (a.career.gp ?? 0) ||
          a.lastName.localeCompare(b.lastName)
      );
      return {
        year,
        leader: list[0],
        next: list.slice(1, 3),
        count: list.length,
        current: list.some(p => p.status === 'current')
      };
    })
    .filter(c => (c.leader.career.skater.pts ?? 0) > 0)
    .sort((a, b) => b.year - a.year);
};
