/**
 * players.js — Eleventy global data file
 *
 * Reads sources/players.csv (identity) and sources/roster.csv (season
 * memberships) at build time, joins them, and returns the player array
 * that all templates consume as `players`.
 *
 * The dev server watches sources/*.csv and rebuilds when either file changes.
 */

import {readFileSync} from 'node:fs';
import {parseCSV, slugify, orNull} from '../_config/utils/parse-csv.js';
import {leagueUrl, jvLabel} from '../_config/utils/league-links.js';
import {loadSeasonLinks} from '../_config/utils/season-links.js';
import {findPhoto, photoPath} from '../_config/utils/photos.js';
import {normalizeInterest, interestGroups} from '../_config/utils/interests.js';
import {people} from '../_config/utils/people.js';

// "Band; Robotics; Fishing" -> ['Band', 'Robotics', 'Fishing']
const splitList = v => (orNull(v) ? v.split(';').map(s => s.trim()).filter(Boolean) : []);

const num = v =>(v === undefined || v === '' ? null : Number(v));

// sources/stats.csv: one line per player / season / team / game type
// (regular, playoffs, other), from the league archive. Goalies carry w..mp.
const statLine = r => ({
  gp: num(r.gp), g: num(r.g), a: num(r.a), pts: num(r.pts), pim: num(r.pim),
  ppg: num(r.ppg), shg: num(r.shg), gwg: num(r.gwg),
  ...(r.sa !== '' ? {
    goalie: true, w: num(r.w), l: num(r.l), t: num(r.t), otl: num(r.otl),
    sa: num(r.sa), ga: num(r.ga), sv: num(r.sv), so: num(r.so), mp: num(r.mp),
    svPct: num(r.sa) ? num(r.sv) / num(r.sa) : null
  } : {})
});

// Events that aren't a league season: their games count as tournament games
// in career totals even when the archive files them as "regular".
const TOURNAMENT_SEASON = /-(leveling-festival|city-championships|texas-cup|state-tournament)$/;

const SKATER_KEYS = ['gp', 'g', 'a', 'pts', 'pim', 'ppg', 'shg', 'gwg'];
const GOALIE_KEYS = ['gp', 'w', 'l', 't', 'otl', 'sa', 'ga', 'sv', 'so', 'mp'];

const addInto = (total, line, keys) => {
  for (const k of keys) total[k] = (total[k] ?? 0) + (line[k] ?? 0);
  return total;
};

const POSITION_LABELS = {F: 'Forward', D: 'Defense', G: 'Goalie'};
const LEAGUE_NAMES = {TSHL: 'Texas Scholastic Hockey League', 'ATT MHSHL': 'AT&T Metro High School Hockey League'};

/** All of a season entry's stat lines (regular, playoffs, other) added up. */
const seasonTotals = stats => {
  if (!stats) return {skater: null, goalie: null};
  let skater = null;
  let goalie = null;
  for (const line of Object.values(stats)) {
    if (!line.gp) continue;
    if (line.goalie) {
      goalie = addInto(goalie ?? {}, line, GOALIE_KEYS);
      // A goalie's points live on the same merged line.
      if (line.pts) skater = addInto(skater ?? {}, {...line, gp: 0}, SKATER_KEYS);
    } else {
      skater = addInto(skater ?? {}, line, SKATER_KEYS);
    }
  }
  if (goalie) goalie.svPct = goalie.sa ? goalie.sv / goalie.sa : null;
  return {skater, goalie};
};

/**
 * Season history grouped by league, newest league and season first.
 * Each group: {league, leagueName, rows, skaterRows, goalieRows, gp, pts,
 * seasonCount, tournamentCount}. A row is one season/team entry with its
 * added-up skater and goalie lines; rows without stats count as skater rows.
 */
const historyByLeague = seasons => {
  const groups = new Map();
  for (const s of [...seasons].sort((a, b) => b.sortOrder - a.sortOrder)) {
    const key = s.league ?? 'Other';
    if (!groups.has(key)) groups.set(key, {league: key, leagueName: LEAGUE_NAMES[key] ?? key, rows: []});
    groups.get(key).rows.push(s);
  }
  return [...groups.values()].map(g => {
    const gp = g.rows.reduce((n, r) => n + (r.total.goalie?.gp ?? r.total.skater?.gp ?? 0), 0);
    const pts = g.rows.reduce((n, r) => n + (r.total.skater?.pts ?? 0), 0);
    return {
      ...g,
      skaterRows: g.rows.filter(r => r.total.skater?.gp || !r.total.goalie),
      goalieRows: g.rows.filter(r => r.total.goalie),
      gp,
      pts,
      seasonCount: new Set(g.rows.map(r => r.season)).size,
      tournamentCount: g.rows.filter(r => r.isTournament).length
    };
  });
};

/**
 * Career totals from a player's season stat lines.
 * Returns null when the player has no stats on record.
 *   gp / skater / goalie   totals across every game on record
 *   byKind                 {league, playoffs, tournament} -> {gp, skater, goalie}
 *   seasons                number of seasons/events with at least one game
 *   first / last           names of the first and last season with stats
 */
/** Calendar years a player's seasons cover: "2022-2026", or "2024" alone. */
// School years a season belongs to, as [start, end]. A school year runs
// from summer to spring: summer leagues and leveling events start the next
// school year (graduates can't play them), and the spring City
// Championships / Texas Cup close the year that began the fall before.
const schoolYears = id => {
  const [y1, y2] = (id.match(/\d{4}/g) ?? []).map(Number);
  if (!y1) return null;
  if (y2) return [y1, y2];
  if (/summer|leveling/.test(id)) return [y1, y1 + 1];
  if (/championship|cup/.test(id)) return [y1 - 1, y1];
  return [y1, y1];
};

const yearSpan = seasons => {
  const spans = seasons.map(s => schoolYears(s.season)).filter(Boolean);
  if (!spans.length) return null;
  const from = Math.min(...spans.map(([a]) => a));
  const to = Math.max(...spans.map(([, b]) => b));
  return from === to ? String(from) : `${from}-${to}`;
};

const careerTotals = seasons => {
  const withStats = seasons
    .filter(s => s.stats && Object.values(s.stats).some(l => l.gp))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (!withStats.length) return null;

  const blank = () => ({gp: 0, skater: null, goalie: null});
  const career = {...blank(), skaterGp: 0, byKind: {league: blank(), playoffs: blank(), tournament: blank()}};
  const add = (bucket, line) => {
    bucket.gp += line.gp ?? 0;
    bucket.skater = addInto(bucket.skater ?? {}, line, SKATER_KEYS);
    if (line.goalie) bucket.goalie = addInto(bucket.goalie ?? {}, line, GOALIE_KEYS);
  };
  for (const s of withStats) {
    for (const [type, line] of Object.entries(s.stats)) {
      if (!line.gp) continue;
      const kind = TOURNAMENT_SEASON.test(s.season) || type === 'other'
        ? 'tournament'
        : type === 'playoffs' ? 'playoffs' : 'league';
      add(career, line);
      add(career.byKind[kind], line);
      if (!line.goalie) career.skaterGp += line.gp;
    }
  }
  for (const b of [career, ...Object.values(career.byKind)]) {
    if (b.goalie) b.goalie.svPct = b.goalie.sa ? b.goalie.sv / b.goalie.sa : null;
  }
  // A goalie's skater line is mostly zeros; only keep it if they scored.
  if (career.goalie && !career.skater.pts) career.skater = null;

  return {
    ...career,
    // Goalie pages lead with save percentage; everyone else with points.
    primaryRole: career.goalie && career.goalie.gp >= career.skaterGp ? 'goalie' : 'skater',
    seasons: withStats.length,
    // Leagues with stats on record, oldest first ("ATT MHSHL", "TSHL")
    leagues: [...new Set(withStats.map(s => s.league).filter(Boolean))],
    first: withStats[0].seasonName,
    last: withStats.at(-1).seasonName
  };
};

export default function () {
  const seasonRecords = parseCSV(readFileSync('./sources/seasons.csv', 'latin1'));
  const seasonMap = Object.fromEntries(
    seasonRecords.map(s => [s.id, {sortOrder: parseInt(s.sort_order) || 0, name: s.name}])
  );
  const activeSeasonId = seasonRecords.find(s => s.active?.toLowerCase() === 'true')?.id;

  const playerRecords = parseCSV(readFileSync('./sources/players.csv', 'latin1'));
  const seasonLinks = loadSeasonLinks();
  const rosterRecords = parseCSV(readFileSync('./sources/roster.csv', 'latin1'));
  const stats = {};
  for (const r of parseCSV(readFileSync('./sources/stats.csv', 'latin1'))) {
    const key = `${r.player_id}|${r.season}|${r.team}`;
    const line = statLine(r);
    const bucket = (stats[key] ??= {});
    // A goalie's skater line (points) and goalie line share a key; merge them.
    const prev = bucket[r.game_type] ?? {};
    bucket[r.game_type] = {...prev, ...Object.fromEntries(Object.entries(line).filter(([, v]) => v !== null))};
  }

  const list = playerRecords.map(p => {
    const seasons = rosterRecords
      .filter(r => r.player_id === p.id)
      .map(r => ({
        season: r.season,
        seasonName: seasonMap[r.season]?.name ?? r.season,
        sortOrder: seasonMap[r.season]?.sortOrder ?? 0,
        team: r.team,
        league: seasonRecords.find(x => x.id === r.season)?.league_short || null,
        // "Varsity", or "JV" / "Scholastic" depending on that season's league
        teamLabel: r.team === 'varsity'
          ? 'Varsity'
          : jvLabel(seasonRecords.find(x => x.id === r.season)?.league_short),
        number: parseInt(r.jersey_number) || null,
        captain: orNull(r.captain), // "C", "A", or null
        // Position/school can change season to season — roster.csv only
        // carries a value when it differs from the player's usual one, so
        // fall back to the players.csv identity fields when blank.
        position: orNull(r.position) ?? orNull(p.position),
        school: orNull(r.school) ?? orNull(p.school),
        // {regular, playoffs, other} stat lines for this season/team, if any
        stats: stats[`${p.id}|${r.season}|${r.team}`] ?? null,
        // Leveling festivals, City Championships, Texas Cup and TSHL leveling
        isTournament: TOURNAMENT_SEASON.test(r.season) || /-tshl-leveling$/.test(r.season)
      }))
      .map(s => ({...s, total: seasonTotals(s.stats)}));

    // HockeyShift gives a player a new person id most seasons; keep them all.
    const leaguePlayerIds = (p.league_player_ids || '').split(';').filter(Boolean);

    const currentEntry = seasons.find(s => s.season === activeSeasonId) ?? null;
    const lastEntry = seasons.at(-1) ?? null;
    const gradYear = parseInt(p.grad_year) || null;
    const dateOfDeath = orNull(p.date_of_death);
    const currentYear = new Date().getFullYear();
    // Alumni means actually graduated. Everyone else who isn't on the
    // active roster (left the team, no grad year on file, or passed away
    // before graduating) is a former player: they get a page too, just not
    // on the Alumni list. Players who passed away are in the Alumni page's
    // In Memoriam section either way.
    const status = currentEntry
      ? 'current'
      : gradYear && gradYear <= currentYear
        ? 'alumni'
        : 'former';

    const slug = slugify(`${p.first_name} ${p.last_name}`);
    return {
      id: parseInt(p.id),
      slug,
      firstName: p.first_name.trim(),
      lastName: p.last_name.trim(),
      name: `${p.first_name.trim()} ${p.last_name.trim()}`,
      // Phonetic respelling, stressed syllable in caps: "roo-GAR-mee"
      pronunciation: orNull(p.pronunciation),
      // Team nickname, e.g. "No Mercy" (Hudson Mun); handy for recaps.
      nickname: orNull(p.nickname),
      gradYear,
      year: gradYear, // alias — keeps existing filters working
      position: orNull(p.position),
      shoots: orNull(p.shoots),
      school: orNull(p.school),
      // Photos come from the player folders by name (src/_config/utils/photos.js);
      // a CSV value overrides. Rosters fall back to the portrait when there's
      // no card.
      headshot:
        photoPath(p.headshot, 'players/cards') ??
        findPhoto('players/cards', slug) ??
        photoPath(p.portrait, 'players/portraits') ??
        findPhoto('players/portraits', slug),
      // Player page photos: a plain 2:3 portrait (cropped to fill, aimed by
      // photo_focus) and a wide background photo for the maroon band
      // (hero_focus aims the crop). Without a portrait the page shows the
      // headshot/player card whole; without a hero photo the band stays plain.
      portrait: photoPath(p.portrait, 'players/portraits') ?? findPhoto('players/portraits', slug),
      photoFocus: orNull(p.photo_focus),
      heroPhoto: photoPath(p.hero_photo, 'players/backgrounds') ?? findPhoto('players/backgrounds', slug),
      heroFocus: orNull(p.hero_focus),
      // Memorial helmet sticker the team wears (players/stickers/<slug>.jpg,
      // found by name) and who made it (sticker_credit; linked when that
      // name is also a player). Shown in the memorial banner.
      sticker: findPhoto('players/stickers', slug),
      stickerCredit: orNull(p.sticker_credit)
        ? {
            name: p.sticker_credit.trim(),
            slug: people().playerSlugs.has(slugify(p.sticker_credit.trim())) ? slugify(p.sticker_credit.trim()) : null
          }
        : null,
      college: orNull(p.college),
      collegeHockey: orNull(p.college_hockey),
      collegeHockeyLevel: orNull(p.college_hockey_level),
      postHsHockey: orNull(p.post_hs_hockey),
      facebook: orNull(p.facebook),
      instagram: orNull(p.instagram),
      twitter: orNull(p.twitter),
      linkedin: orNull(p.linkedin),
      website: orNull(p.website),
      member: p.member?.toLowerCase() === 'true',
      listed: p.listed?.toLowerCase() !== 'false', // default true when blank
      notes: orNull(p.notes),
      dateOfDeath,
      status,
      team: currentEntry?.team ?? lastEntry?.team ?? null,
      number: currentEntry?.number ?? lastEntry?.number ?? null,
      captain: currentEntry?.captain ?? null, // current season captain designation
      positionLabel: POSITION_LABELS[orNull(p.position)] ?? null,
      // Short bio written by the player or family (players.csv `bio`)
      bio: orNull(p.bio),
      // More about the player, usually sent in through the profile update
      // form (/players/<slug>/update/). Lists are separated by semicolons.
      // Spellings merged by the alias list in utils/interests.js.
      interests: [...new Set(splitList(p.interests).map(normalizeInterest))],
      honors: splitList(p.honors),
      planoMeans: orNull(p.plano_means),
      // Favorite memories show on alumni and former players' pages only.
      memories: orNull(p.memories),
      // Social links show only when the player has opted in (`show_socials`).
      socials: p.show_socials?.toLowerCase() === 'true'
        ? [
            ['Instagram', p.instagram && `https://instagram.com/${p.instagram.replace(/^@/, '')}`],
            ['X', p.twitter && `https://x.com/${p.twitter.replace(/^@/, '')}`],
            ['Facebook', orNull(p.facebook)],
            ['LinkedIn', orNull(p.linkedin)],
            ['YouTube', orNull(p.youtube)],
            ['Website', orNull(p.website)]
          ].filter(([, url]) => url).map(([label, url]) => ({label, url}))
        : [],
      currentTeamLabel: currentEntry?.teamLabel ?? null,
      // Last team played for ("Varsity", "JV", "Scholastic") and the calendar
      // years of their seasons ("2022-2026"), for the database and alumni lists.
      lastTeamLabel: (currentEntry ?? lastEntry)?.teamLabel ?? null,
      yearsPlayed: yearSpan(seasons),
      currentSeasonName: currentEntry?.seasonName ?? null,
      seasons,
      history: historyByLeague(seasons),
      career: careerTotals(seasons),
      // Outside links that name this player (sources/season-links.csv)
      links: seasonLinks.filter(l => l.players.includes(slugify(`${p.first_name} ${p.last_name}`))),
      leaguePlayerIds,
      // Also on the coaching staff or the board (same name; utils/people.js).
      coachSlug: people().coachSlugs.has(slug) ? slug : null,
      officerRoles: people().officerRoles[slug] ?? [],
      // Outside hockey profiles (full URLs in players.csv), in display order.
      hockeyProfiles: [
        ['Elite Prospects', p.eliteprospects],
        ['GRAET', p.graet],
        ['ACHA', p.acha]
      ].filter(([, url]) => orNull(url)).map(([label, url]) => ({label, url: url.trim()})),
      // Newest archive profile (ATT MHSHL); older ids stay in leaguePlayerIds.
      leagueProfileUrl: leaguePlayerIds.length
        ? leagueUrl('ATT MHSHL', '31', `player/${leaguePlayerIds.at(-1)}`)
        : null
    };
  }).filter(p => p.listed);

  // "Off the ice" tags: each links to its interest page once two or more
  // players share it (utils/interests.js MIN_SHARED).
  const shared = new Map(interestGroups(list).map(g => [g.name, g]));
  for (const p of list) {
    p.interestTags = p.interests.map(name => {
      const g = shared.get(name);
      return {name, url: g?.shared ? g.url : null, count: g?.players.length ?? 1};
    });
  }
  return list;
}
