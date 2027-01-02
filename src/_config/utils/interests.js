/**
 * "Off the ice" interests (players.csv `interests`).
 *
 * Tags are grouped across players so each shared interest gets a page at
 * /players/off-the-ice/<slug>/. A tag links to its page only once at least
 * MIN_SHARED players have it; until then it shows as plain text.
 *
 * ALIASES merges spellings people send in through the update form into one
 * tag. Keys are lower case; values are the name shown on the site.
 */

import {slugify} from './parse-csv.js';

export const MIN_SHARED = 2;

const ALIASES = {
  drama: 'Theatre',
  theater: 'Theatre',
  theatre: 'Theatre'
};

// "band " -> "Band", "drama" -> "Theatre"; keeps the sender's capitals otherwise.
export const normalizeInterest = name => {
  const clean = name.trim().replace(/\s+/g, ' ');
  const alias = ALIASES[clean.toLowerCase()];
  if (alias) return alias;
  return clean.charAt(0).toUpperCase() + clean.slice(1);
};

export const interestSlug = name => slugify(name);

export const interestUrl = name => `/players/off-the-ice/${interestSlug(name)}/`;

const STATUS_ORDER = {current: 0, alumni: 1, former: 2};

const byStatusThenName = (a, b) =>
  (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3) ||
  // Alumni: newest class first
  (a.status === 'alumni' ? (Number(b.gradYear) || 0) - (Number(a.gradYear) || 0) : 0) ||
  a.lastName.localeCompare(b.lastName) ||
  a.firstName.localeCompare(b.firstName);

/**
 * Every interest with its players: most players first, then by name.
 * @param {Array} players - from players.js (interests already normalized)
 * @returns {Array<{name, slug, url, shared, players, current, alumni}>}
 */
export const interestGroups = players => {
  const map = new Map();
  for (const p of players ?? []) {
    for (const name of p.interests ?? []) {
      const slug = interestSlug(name);
      if (!map.has(slug)) map.set(slug, {name, slug, url: interestUrl(name), players: []});
      map.get(slug).players.push(p);
    }
  }
  return [...map.values()]
    .map(g => {
      g.players.sort(byStatusThenName);
      return {
        ...g,
        shared: g.players.length >= MIN_SHARED,
        current: g.players.filter(p => p.status === 'current'),
        alumni: g.players.filter(p => p.status !== 'current')
      };
    })
    .sort((a, b) => b.players.length - a.players.length || a.name.localeCompare(b.name));
};
