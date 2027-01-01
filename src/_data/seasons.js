/**
 * seasons.js — Eleventy global data file
 *
 * All known seasons, read from sources/seasons.csv.
 * League stats links are computed from league + team IDs — no URL duplication.
 * sort_order controls chronological display (higher = more recent).
 */

import {readFileSync} from 'node:fs';
import {parseCSV, orNull} from '../_config/utils/parse-csv.js';
import {findNamed, photoPath} from '../_config/utils/photos.js';
import {LEAGUES, ICAL_BASE, leagueUrl, jvLabel} from '../_config/utils/league-links.js';
import {loadSeasonLinks} from '../_config/utils/season-links.js';

const num = v => (v === undefined || v === '' ? null : Number(v));

// Final regular-season standings (sources/standings.csv) and every game
// (sources/games.csv), both pulled from the league archive by
// scripts/import-archive.py. Keyed "season|team".
const loadStandings = () => {
  const out = {};
  for (const r of parseCSV(readFileSync('./sources/standings.csv', 'latin1'))) {
    const wins = num(r.reg_wins) + num(r.ot_wins) + num(r.so_wins);
    out[`${r.season}|${r.team}`] = {
      teamName: r.team_name,
      division: orNull(r.division),
      rank: num(r.rank),
      teams: num(r.teams),
      gp: num(r.gp),
      wins,
      losses: num(r.losses),
      otLosses: num(r.ot_losses),
      points: num(r.points),
      goalsFor: num(r.goals_for),
      goalsAgainst: num(r.goals_against),
      // "8-7-1" (W-L-OTL), the way the league reports it
      record: `${wins}-${num(r.losses)}${num(r.ot_losses) ? `-${num(r.ot_losses)}` : ''}`
    };
  }
  return out;
};

const GAME_TYPES = {regular: 'Regular season', playoffs: 'Playoffs', other: 'Tournament'};

const loadGames = seasonLeague => {
  const out = {};
  for (const g of parseCSV(readFileSync('./sources/games.csv', 'latin1'))) {
    const [leagueShort, leagueId] = seasonLeague[g.season] ?? [];
    const ot = g.overtime?.toLowerCase() === 'true';
    const so = g.shootout?.toLowerCase() === 'true';
    (out[`${g.season}|${g.team}`] ??= []).push({
      id: g.league_game_id,
      date: g.date,
      time: orNull(g.time),
      gameType: g.game_type,
      gameTypeLabel: GAME_TYPES[g.game_type] ?? g.game_type,
      home: g.home_away === 'home',
      // ATT names carry a division suffix ("Allen-VS", "McKinney-VAR-Gray");
      // drop it for display but keep a trailing team color/number.
      // TSHL names end in a space and a code instead ("Raiders VB", "Denton Co SB").
      opponent: g.opponent
        .replace(/-[A-Z]{1,4}\d?(?:-([A-Za-z0-9]+))?$/, (m, extra) => (extra ? ` ${extra}` : ''))
        .replace(/ [VS][A-Z]{1,3}$/, ''),
      opponentFull: g.opponent,
      goalsFor: num(g.goals_for),
      goalsAgainst: num(g.goals_against),
      result: orNull(g.result),
      overtime: ot && !so,
      shootout: so,
      // The league marks unplayed games "Not Started": upcoming if still
      // ahead at build time (UTC date), otherwise never played (e.g. postponed).
      status:
        g.status === 'Not Started'
          ? g.date >= new Date().toISOString().slice(0, 10)
            ? 'Upcoming'
            : 'Not played'
          : orNull(g.status),
      facility: orNull(g.facility),
      url: leagueUrl(leagueShort, leagueId, `game/${g.league_game_id}`)
    });
  }
  return out;
};

const teamLinks = (leagueShort, leagueId, teamId) => {
  const league = LEAGUES[leagueShort];
  if (!league || !leagueId || !teamId) return null;
  const base = `${league.statsBase}/${leagueId}/team/${teamId}`;
  const calendarUrl = league.calendarClientId
    ? `${ICAL_BASE}?team_id=${teamId}&league_id=${leagueId}&client_service_id=${league.calendarClientId}`
    : null;
  // webcal:// opens a subscription in Apple Calendar / Outlook; Google
  // Calendar needs its own add-by-URL link.
  const subscribeUrl = calendarUrl?.replace(/^https:/, 'webcal:');
  return {
    teamId,
    leagueId,
    rosterUrl: `${base}/roster`,
    scheduleUrl: `${base}/schedule`,
    scoresUrl: `${base}/scores`,
    statsUrl: `${base}/stats`,
    calendarUrl,
    subscribeUrl: subscribeUrl || null,
    googleCalendarUrl: subscribeUrl
      ? `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(subscribeUrl)}`
      : null
  };
};

export default function () {
  const records = parseCSV(readFileSync('./sources/seasons.csv', 'latin1'));
  const standings = loadStandings();
  const games = loadGames(
    Object.fromEntries(records.map(s => [s.id, [s.league_short, orNull(s.league_id)]]))
  );
  const team = (s, slug, teamId) => {
    const links = teamLinks(s.league_short, orNull(s.league_id), teamId);
    if (!links) return null;
    const teamGames = (games[`${s.id}|${slug}`] ?? []).sort((a, b) =>
      (a.date + a.time).localeCompare(b.date + b.time)
    );
    // Events without league standings (City Championships) get a W-L(-T)
    // record counted from their games instead; forfeits aren't counted.
    const count = r => teamGames.filter(g => g.result === r).length;
    const gameRecord = teamGames.some(g => g.result)
      ? `${count('W')}-${count('L')}${count('T') ? `-${count('T')}` : ''}`
      : null;
    const played = teamGames.filter(g => g.status !== 'Upcoming');
    const upcoming = teamGames.filter(g => g.status === 'Upcoming');
    // "18 games · all regular season" / "5 regular season, 1 playoffs"
    const typeCounts = Object.entries(
      played.reduce((acc, g) => ({...acc, [g.gameTypeLabel]: (acc[g.gameTypeLabel] ?? 0) + 1}), {})
    ).map(([label, n]) => ({label, n}));
    return {
      ...links,
      slug,
      standing: standings[`${s.id}|${slug}`] ?? null,
      gameRecord,
      games: teamGames,
      played,
      upcoming,
      nextGame: upcoming[0] ?? null,
      typeCounts
    };
  };
  const seasonLinks = loadSeasonLinks();
  return records.map(s => {
    const varsity = team(s, 'varsity', orNull(s.varsity_team_id));
    const juniorVarsity = team(s, 'junior-varsity', orNull(s.jv_team_id));
    const dates = [...(varsity?.games ?? []), ...(juniorVarsity?.games ?? [])].map(g => g.date).sort();
    return {
      id: s.id,
      name: s.name,
      // "JV" (ATT MHSHL seasons) or "Scholastic" (TSHL) for the second team
      jvLabel: jvLabel(s.league_short),
      active: s.active?.toLowerCase() === 'true',
      sortOrder: parseInt(s.sort_order) || 0,
      // Season photos live in src/assets/images/teams/<season id>/ as hero,
      // varsity and jv (or scholastic); a seasons.csv value overrides.
      heroImage: photoPath(s.hero_image, `teams/${s.id}`) ?? findNamed(`teams/${s.id}`, ['hero']),
      finish: orNull(s.finish),
      jvFinish: orNull(s.jv_finish),
      varsityTeamPhoto: photoPath(s.varsity_team_photo, `teams/${s.id}`) ?? findNamed(`teams/${s.id}`, ['varsity']),
      jvTeamPhoto: photoPath(s.jv_team_photo, `teams/${s.id}`) ?? findNamed(`teams/${s.id}`, ['jv', 'scholastic']),
      league: {
        name: orNull(s.league_name),
        shortName: orNull(s.league_short),
        division: orNull(s.division),
        // Older seasons shared one division between Varsity and JV; TSHL
        // (2026-27+) splits them, so jv_division falls back to division
        // when it isn't set. hasOwnJvDivision keeps the pre-fallback signal
        // around so season pages can tell "JV shared Varsity's division"
        // apart from "no JV team that season" (e.g. the 1997 inaugural
        // season, which predates JV/Scholastic hockey entirely).
        jvDivision: orNull(s.jv_division) || orNull(s.division),
        hasOwnJvDivision: Boolean(orNull(s.jv_division))
      },
      // The league's own id for this season; links to league-wide standings
      // and scores for it (the team links above are per team).
      leagueSeasonId: orNull(s.league_season_id),
      standingsUrl: s.league_season_id
        ? leagueUrl(s.league_short, orNull(s.league_id), `standings?season_id=${s.league_season_id}`)
        : null,
      leagueScoresUrl: s.league_season_id
        ? leagueUrl(s.league_short, orNull(s.league_id), `scores?season_id=${s.league_season_id}`)
        : null,
      varsity,
      juniorVarsity,
      // First and last game dates, used to find our posts from the season
      // (the postsForSeason filter). Null for seasons with no games on record.
      dateRange: dates.length ? {start: dates[0], end: dates.at(-1)} : null,
      // Outside links for this season, newest first (sources/season-links.csv)
      links: seasonLinks.filter(l => l.season === s.id)
    };
  });
}
