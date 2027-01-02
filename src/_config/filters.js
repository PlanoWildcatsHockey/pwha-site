import {toISOString, formatDate} from './filters/dates.js';
import {ordinal, savePct, clock, heroFit} from './filters/numbers.js';
import {storiesForSeason, storiesForPlayer} from './filters/stories.js';
import {teamSheet, seasonStaff, seasonNeighbors} from './filters/season-page.js';
import {championships, careerLeaders, seasonLeaders, classLeaders} from './filters/records.js';
import {staffBySeason} from './filters/staff.js';
import {markdownFormat} from './filters/markdown-format.js';
import {shuffleArray} from './filters/sort-random.js';
import {sortAlphabetically} from './filters/sort-alphabetic.js';
import {splitlines} from './filters/splitlines.js';
import {striptags} from './filters/striptags.js';
import {slugifyString} from './filters/slugify.js';
import {filterCurrentStaff, sortStaff, staffSince, filterDeceased, filterStatus, groupByYear, playersInSeason, rosterGroups} from './filters/players.js';

export default {
  toISOString,
  formatDate,
  ordinal,
  savePct,
  clock,
  heroFit,
  storiesForSeason,
  storiesForPlayer,
  teamSheet,
  seasonStaff,
  seasonNeighbors,
  championships,
  careerLeaders,
  seasonLeaders,
  classLeaders,
  markdownFormat,
  splitlines,
  striptags,
  shuffleArray,
  sortAlphabetically,
  slugifyString,
  staffBySeason,
  filterCurrentStaff,
  sortStaff,
  staffSince,
  filterDeceased,
  filterStatus,
  groupByYear,
  playersInSeason,
  rosterGroups
};
