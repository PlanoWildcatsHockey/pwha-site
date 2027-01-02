/**
 * Who is who across the three people lists, so player, coach and officer
 * pages can link to each other: the same first and last name (as a slug)
 * in sources/players.csv, sources/coaches.csv and sources/officers.csv is
 * the same person. Spell a name the same way in each file to link them
 * (officers.csv once had "Hunting" for coach Michael Huntting).
 *
 * Kept in _config/utils so the data files keep a single default export.
 */
import {readFileSync} from 'node:fs';
import {parseCSV, slugify} from './parse-csv.js';

const listed = r => r.listed?.toLowerCase() !== 'false';
const slugOf = r => slugify(`${r.first_name.trim()} ${r.last_name.trim()}`);

// "2026-2027" -> "2026-27"
export const shortSeason = s => s.replace(/^(\d{4})-\d{2}(\d{2})$/, '$1-$2');

// Board roles in the order the club lists them.
const ROLE_ORDER = ['President', 'Vice President', 'Treasurer', 'Secretary', 'Fundraising', 'Ways & Means', 'Varsity Manager', 'JV Manager'];
export const officerRoleRank = role => {
  const i = ROLE_ORDER.indexOf(role);
  return i === -1 ? ROLE_ORDER.length : i;
};

let cache;
export const people = () => {
  if (cache) return cache;
  const read = f => parseCSV(readFileSync(`./sources/${f}`, 'latin1')).filter(listed);
  const playerSlugs = new Set(read('players.csv').map(slugOf));
  const coachSlugs = new Set(read('coaches.csv').map(slugOf));
  // slug -> [{season, seasonLabel, role}], newest first
  const officerRoles = {};
  for (const r of read('officers.csv')) {
    (officerRoles[slugOf(r)] ??= []).push({season: r.season, seasonLabel: shortSeason(r.season), role: r.role});
  }
  for (const list of Object.values(officerRoles)) {
    list.sort((a, b) => b.season.localeCompare(a.season) || officerRoleRank(a.role) - officerRoleRank(b.role));
  }
  cache = {playerSlugs, coachSlugs, officerRoles};
  return cache;
};
