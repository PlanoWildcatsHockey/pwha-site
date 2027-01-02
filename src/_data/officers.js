/**
 * officers.js — Eleventy global data file
 *
 * Reads sources/officers.csv and returns PWHA board officers.
 * Officers serve by org year (e.g. 2025-2026), not by hockey season,
 * so "current" is whoever appears in the most recent season in the CSV.
 *
 * Each officer carries their board history (every role, newest first) and
 * links to their coach or player page when the same name is in
 * coaches.csv or players.csv (src/_config/utils/people.js).
 */

import {readFileSync} from 'node:fs';
import {parseCSV, slugify, orNull} from '../_config/utils/parse-csv.js';
import {people, shortSeason, officerRoleRank} from '../_config/utils/people.js';

export default function () {
  const {playerSlugs, coachSlugs, officerRoles} = people();
  const records = parseCSV(readFileSync('./sources/officers.csv', 'latin1'))
    .filter(r => r.listed?.toLowerCase() !== 'false');

  // All seasons represented, sorted newest first
  const seasons = [...new Set(records.map(r => r.season))].sort().reverse();
  const currentSeason = seasons[0] ?? null;

  const officer = r => {
    const slug = slugify(`${r.first_name.trim()} ${r.last_name.trim()}`);
    const history = officerRoles[slug] ?? [];
    const years = history.map(h => Number(h.season.slice(0, 4)));
    const boardYears = new Set(history.map(h => h.season)).size;
    return {
      role: r.role,
      firstName: r.first_name.trim(),
      lastName: r.last_name.trim(),
      name: `${r.first_name.trim()} ${r.last_name.trim()}`,
      slug,
      email: orNull(r.email),
      history,
      boardYears,
      since: years.length ? Math.min(...years) : null,
      // Earlier roles, for "Vice President 2024-25, 2023-24" lines
      earlier: history.filter(h => h.season !== r.season),
      coachSlug: coachSlugs.has(slug) ? slug : null,
      playerSlug: playerSlugs.has(slug) ? slug : null
    };
  };

  const bySeason = seasons.map(s => ({
    season: s,
    label: shortSeason(s),
    officers: records
      .filter(r => r.season === s)
      .sort((a, b) => officerRoleRank(a.role) - officerRoleRank(b.role))
      .map(officer)
  }));

  // Everyone who has served, with all their roles: most board years first.
  const everyone = Object.values(
    Object.fromEntries(records.map(r => [slugify(`${r.first_name.trim()} ${r.last_name.trim()}`), officer(r)]))
  ).sort((a, b) => b.boardYears - a.boardYears || a.lastName.localeCompare(b.lastName));

  // Past boards as a grid: one row per year, one column per role used in
  // any past year (club order); a cell can hold two people (Ways & Means 2024-25).
  const past = bySeason.slice(1);
  const roles = [...new Set(past.flatMap(b => b.officers.map(o => o.role)))].sort(
    (a, b) => officerRoleRank(a) - officerRoleRank(b) || a.localeCompare(b)
  );
  const pastGrid = {
    roles,
    rows: past.map(b => ({
      season: b.season,
      label: b.label,
      cells: roles.map(role => b.officers.filter(o => o.role === role))
    }))
  };

  return {
    currentSeason,
    pastGrid,
    currentLabel: currentSeason ? shortSeason(currentSeason) : null,
    current: bySeason[0]?.officers ?? [],
    bySeason,
    everyone
  };
}
