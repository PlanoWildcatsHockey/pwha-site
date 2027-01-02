/**
 * interests.js: "Off the ice" groups for the interest pages
 * (players/interest.njk, one page per shared interest) and the overview
 * (players/off-the-ice.njk). Built from the same player data as players.js.
 */

import players from './players.js';
import {interestGroups} from '../_config/utils/interests.js';

export default function () {
  return interestGroups(players());
}
