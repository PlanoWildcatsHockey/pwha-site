/**
 * coaches.js — Eleventy global data file
 *
 * Reads sources/coaches.csv (identity) and sources/coaching-staff.csv
 * (season-team-role assignments) at build time, joins them, and returns
 * the coaching staff array that templates consume as `coaches`.
 *
 * Season assignments use the same season IDs as roster.csv.
 * Role (Head Coach, Assistant Coach, Goalie Coach, Team Manager, etc.)
 * lives in coaching-staff.csv so it can change season to season.
 *
 * Each coach also gets what the coach pages need (coaches/coach-profile.njk):
 * a history by school year with each team's record from sources/games.csv,
 * totals (school years, games behind the bench, record as head coach,
 * titles from seasons.csv finish / jv_finish), a photo found by name in
 * src/assets/images/coaches/, and the player page slug when the coach also
 * played for Plano and their board roles (same name in players.csv /
 * officers.csv; src/_config/utils/people.js).
 */

import {readFileSync} from 'node:fs';
import {parseCSV, slugify, orNull} from '../_config/utils/parse-csv.js';
import {jvLabel} from '../_config/utils/league-links.js';
import {findPhoto, photoPath} from '../_config/utils/photos.js';
import {people} from '../_config/utils/people.js';

// Same school-year rule as players.js: summer and leveling events start the
// next school year, spring City Championships / Texas Cup close the current one.
const schoolYears = id => {
  const [y1, y2] = (id.match(/\d{4}/g) ?? []).map(Number);
  if (!y1) return null;
  if (y2) return [y1, y2];
  if (/summer|leveling/.test(id)) return [y1, y1 + 1];
  if (/championship|cup/.test(id)) return [y1 - 1, y1];
  return [y1, y1];
};

const TOURNAMENT_SEASON = /-(leveling-festival|tshl-leveling|city-championships|texas-cup|state-tournament)$/;
const isHead = role => /head coach/i.test(role ?? '');
const isManager = role => /manager/i.test(role ?? '');
const roleRank = role => (isHead(role) ? 0 : /assistant/i.test(role ?? '') ? 1 : isManager(role) ? 3 : 2);

// "7-4" or "7-4-1" (wins, losses incl. overtime, ties) from a {w, l, t} tally.
const recordText = r => (r && r.w + r.l + r.t ? `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}` : null);
const addRecord = (a, b) => ({w: a.w + b.w, l: a.l + b.l, t: a.t + b.t});
const ZERO = {w: 0, l: 0, t: 0};

export default function () {
  const seasonRecords = parseCSV(readFileSync('./sources/seasons.csv', 'latin1'));
  const seasonMap = Object.fromEntries(
    seasonRecords.map(s => [
      s.id,
      {
        sortOrder: parseInt(s.sort_order) || 0,
        name: s.name,
        league: orNull(s.league_short),
        finish: {varsity: orNull(s.finish), 'junior-varsity': orNull(s.jv_finish)}
      }
    ])
  );
  const activeSeasonId = seasonRecords.find(s => s.active?.toLowerCase() === 'true')?.id;
  const activeSeasonName = seasonMap[activeSeasonId]?.name ?? null;

  // Each team's record for a season or event, from every game with a result.
  const records = {};
  for (const g of parseCSV(readFileSync('./sources/games.csv', 'latin1'))) {
    const r = (records[`${g.season}|${g.team}`] ??= {...ZERO, games: 0});
    if (g.result === 'W') r.w++;
    else if (g.result === 'L') r.l++;
    else if (g.result === 'T') r.t++;
    else continue;
    r.games++;
  }

  // Coaches who also played for Plano or served on the board link there.
  const {playerSlugs, officerRoles} = people();

  const coachRecords = parseCSV(readFileSync('./sources/coaches.csv', 'latin1'));
  const staffRecords = parseCSV(readFileSync('./sources/coaching-staff.csv', 'latin1'));

  return coachRecords
    .map(c => {
      const slug = slugify(`${c.first_name.trim()} ${c.last_name.trim()}`);
      const seasons = staffRecords
        .filter(s => s.coach_id === c.id)
        .map(s => {
          const meta = seasonMap[s.season] ?? {};
          const record = records[`${s.season}|${s.team}`] ?? null;
          const finish = meta.finish?.[s.team] ?? null;
          return {
            season: s.season,
            seasonName: meta.name ?? s.season,
            sortOrder: meta.sortOrder ?? 0,
            team: s.team,
            teamLabel: s.team === 'varsity' ? 'Varsity' : jvLabel(meta.league),
            league: meta.league ?? null,
            role: s.role,
            isHeadCoach: isHead(s.role),
            isTournament: TOURNAMENT_SEASON.test(s.season),
            record,
            recordText: recordText(record),
            title: finish && /champ/i.test(finish) ? finish : null
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder || a.team.localeCompare(b.team));

      // A coach can be assigned to more than one team in the same season
      // (e.g. an assistant coach shared between Varsity and Scholastic), so
      // this is *all* of that coach's entries for the active season, not just
      // the first match.
      const currentAssignments = seasons.filter(s => s.season === activeSeasonId);
      const currentEntry = currentAssignments[0] ?? null;
      const lastEntry = seasons.at(-1) ?? null;
      const status = currentEntry ? 'current' : 'former';

      // School years covered ("2014-2027"), counted once however many
      // events and teams fell in them.
      const spans = seasons.map(s => schoolYears(s.season)).filter(Boolean);
      const from = spans.length ? Math.min(...spans.map(([a]) => a)) : null;
      const to = spans.length ? Math.max(...spans.map(([, b]) => b)) : null;
      const schoolYearCount = new Set(spans.map(([a]) => a)).size;

      const headRows = seasons.filter(s => s.isHeadCoach && s.record);
      const headRecord = headRows.reduce((t, s) => addRecord(t, s.record), ZERO);
      const gamesCoached = seasons.reduce((n, s) => n + (s.record?.games ?? 0), 0);
      const titles = seasons.filter(s => s.title);

      // Distinct roles, most senior first: "Head Coach", "Assistant Coach".
      const roles = [...new Set(seasons.map(s => s.role))].sort((a, b) => roleRank(a) - roleRank(b));
      const mainRole = currentEntry
        ? [...currentAssignments].sort((a, b) => roleRank(a.role) - roleRank(b.role))[0].role
        : roles[0] ?? null;

      // Newest school year first, then league seasons before the events in it.
      const history = [...seasons].sort(
        (a, b) => b.sortOrder - a.sortOrder || roleRank(a.role) - roleRank(b.role) || b.team.localeCompare(a.team)
      );

      const socials = [
        ['Instagram', c.instagram && `https://instagram.com/${c.instagram.replace(/^@/, '')}`],
        ['X', c.twitter && `https://x.com/${c.twitter.replace(/^@/, '')}`],
        ['LinkedIn', orNull(c.linkedin)],
        ['Website', orNull(c.website)]
      ]
        .filter(([, url]) => url)
        .map(([label, url]) => ({label, url}));

      return {
        id: parseInt(c.id),
        slug,
        firstName: c.first_name.trim(),
        lastName: c.last_name.trim(),
        name: `${c.first_name.trim()} ${c.last_name.trim()}`,
        email: orNull(c.email),
        bio: orNull(c.bio),
        instagram: orNull(c.instagram),
        twitter: orNull(c.twitter),
        linkedin: orNull(c.linkedin),
        website: orNull(c.website),
        socials,
        photo: photoPath(orNull(c.photo), 'coaches') ?? findPhoto('coaches', slug),
        member: c.member?.toLowerCase() === 'true',
        listed: c.listed?.toLowerCase() !== 'false',
        status,
        isManager: seasons.length > 0 && seasons.every(s => isManager(s.role)),
        team: currentEntry?.team ?? lastEntry?.team ?? null,
        role: currentEntry?.role ?? lastEntry?.role ?? null,
        mainRole,
        roles,
        currentAssignments,
        activeSeasonName,
        seasons,
        history,
        yearsCoached: from ? (from === to ? String(from) : `${from}-${to}`) : null,
        firstYear: from,
        lastYear: to,
        lastSortOrder: lastEntry?.sortOrder ?? 0,
        lastTeamLabel: lastEntry?.teamLabel ?? null,
        schoolYearCount,
        gamesCoached,
        headCoachSeasons: new Set(seasons.filter(s => s.isHeadCoach).map(s => schoolYears(s.season)?.[0])).size,
        headRecord: recordText(headRecord),
        headGames: headRecord.w + headRecord.l + headRecord.t,
        headWinPct:
          headRecord.w + headRecord.l + headRecord.t
            ? (headRecord.w + headRecord.t / 2) / (headRecord.w + headRecord.l + headRecord.t)
            : null,
        titles,
        playerSlug: playerSlugs.has(slug) ? slug : null,
        officerRoles: officerRoles[slug] ?? []
      };
    })
    .filter(c => c.listed);
}
