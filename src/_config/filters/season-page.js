/**
 * Filters for the season pages (src/pages/history/season-profile.njk).
 */
import {playersInSeason} from './players.js';


/**
 * One team's stat sheet for a season: skaters by points (goals, then games
 * as tie-breaks; rostered players without stats last) and goalies by games.
 * Each row is the player with `seasonEntry` (number, captain, position) and
 * `line` (added-up skater or goalie stats for that season/team).
 */
export const teamSheet = (players, seasonId, team) => {
  const roster = playersInSeason(players, seasonId, team);
  // Goalies by their stats; without any (seasons we only have a roster
  // for), by the position they were listed at.
  const isGoalie = p =>
    p.seasonEntry.total?.goalie || (!p.seasonEntry.total?.skater && p.seasonEntry.position === 'G');
  const skaters = roster
    .filter(p => !isGoalie(p) || p.seasonEntry.total?.skater?.gp)
    .map(p => ({...p, line: p.seasonEntry.total?.skater ?? null}))
    .sort(
      (a, b) =>
        !!b.line - !!a.line ||
        (b.line?.pts ?? 0) - (a.line?.pts ?? 0) ||
        (b.line?.g ?? 0) - (a.line?.g ?? 0) ||
        (b.line?.gp ?? 0) - (a.line?.gp ?? 0) ||
        a.lastName.localeCompare(b.lastName)
    );
  const goalies = roster
    .filter(isGoalie)
    .map(p => ({...p, line: p.seasonEntry.total?.goalie ?? null}))
    .sort((a, b) => (b.line?.gp ?? 0) - (a.line?.gp ?? 0) || a.lastName.localeCompare(b.lastName));
  return {skaters, goalies, count: roster.length, hasStats: roster.some(p => p.seasonEntry.total?.skater || p.seasonEntry.total?.goalie)};
};

/** Coaching staff for one season and team, head coach first. */
export const seasonStaff = (coaches, seasonId, team) => {
  if (!Array.isArray(coaches)) return [];
  // Head coach first (roles like "Hockey Director / Varsity Head Coach"
  // count), then assistants, then everyone else.
  const rank = role => (/head coach/i.test(role) ? 0 : /assistant/i.test(role) ? 1 : 2);
  return coaches
    .flatMap(c => c.seasons.filter(s => s.season === seasonId && s.team === team).map(s => ({name: c.name, slug: c.slug, role: s.role})))
    .sort((a, b) => rank(a.role) - rank(b.role) || a.name.localeCompare(b.name));
};

/** The seasons either side of this one, by sort order: {prev (older), next (newer)}. */
export const seasonNeighbors = (seasons, seasonId) => {
  if (!Array.isArray(seasons)) return {};
  const sorted = [...seasons].sort((a, b) => a.sortOrder - b.sortOrder);
  const i = sorted.findIndex(s => s.id === seasonId);
  return {prev: sorted[i - 1] ?? null, next: sorted[i + 1] ?? null};
};
