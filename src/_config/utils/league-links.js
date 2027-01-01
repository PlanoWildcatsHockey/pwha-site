/**
 * League stats-site links, shared by the seasons and players data files.
 * (Kept out of src/_data so those files only have a default export;
 * Eleventy treats a data module with named exports as a namespace.)
 */

// Both leagues run on the same stats platform (DigitalShift), so only the
// host differs. Keyed by league_short in seasons.csv. calendarClientId is the
// league's key for the platform's iCal feed (from "More → Subscribe" on any
// team schedule); leagues without one simply get no calendarUrl.
// ATT MHSHL links point at the Dallas Stars StarCenters HockeyShift site,
// which keeps the league's full archive (2014-15 onward).
export const LEAGUES = {
  'ATT MHSHL': {statsBase: 'https://starcenter.hockeyshift.com/stats#'},
  TSHL: {
    statsBase: 'https://www.texasscholastichockeyleague.com/stats#',
    calendarClientId: '8cee69b5-5180-4f28-9878-f5eb8cad8742'
  }
};

export const ICAL_BASE = 'https://web.api.digitalshift.ca/partials/stats/schedule/ical';

export const leagueUrl = (leagueShort, leagueId, path) => {
  const league = LEAGUES[leagueShort];
  if (!league || !leagueId) return null;
  return `${league.statsBase}/${leagueId}/${path}`;
};

// The second team was "JV" in the ATT MHSHL and became "Scholastic" with the
// move to TSHL in 2026-27. Used for season-by-season (history) labels.
export const jvLabel = leagueShort => (leagueShort === 'TSHL' ? 'Scholastic' : 'JV');
