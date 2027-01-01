/**
 * formerPlayers.js — players who aren't on the active roster and haven't
 * graduated (they left the team, or there's no grad year on file). They get
 * a player page (players/former-profile.njk) but aren't listed as alumni.
 */

import getPlayers from './players.js';

export default function () {
  return getPlayers().filter(p => p.listed && p.status === 'former');
}
