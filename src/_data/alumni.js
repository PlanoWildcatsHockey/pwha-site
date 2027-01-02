/**
 * alumni.js — Eleventy global data file
 *
 * Returns players who have graduated (gradYear ≤ current year). Players who
 * passed away before graduating are former players; the Alumni page lists
 * them in In Memoriam from all players, not from this list.
 *
 * Players on the active season's roster are always excluded (they're
 * "current" in players.js), even once their grad year arrives.
 */

import getPlayers from './players.js';

export default function () {
  // Go by the status players.js already works out: anyone on the active
  // season's roster is "current" even in their graduation year (seniors
  // graduate in May, but the calendar year ticks over in January), so they
  // must not also get an alumni page at the same /players/<slug>/ URL.
  return getPlayers().filter(p => p.listed && p.status === 'alumni');
}
