import {toISOString, formatDate} from './filters/dates.js';
import {ordinal, savePct} from './filters/numbers.js';
import {markdownFormat} from './filters/markdown-format.js';
import {shuffleArray} from './filters/sort-random.js';
import {sortAlphabetically} from './filters/sort-alphabetic.js';
import {splitlines} from './filters/splitlines.js';
import {striptags} from './filters/striptags.js';
import {slugifyString} from './filters/slugify.js';
import {filterCurrentStaff, filterDeceased, filterStatus, groupByYear, playersInSeason, rosterGroups} from './filters/players.js';

export default {
  toISOString,
  formatDate,
  ordinal,
  savePct,
  markdownFormat,
  splitlines,
  striptags,
  shuffleArray,
  sortAlphabetically,
  slugifyString,
  filterCurrentStaff,
  filterDeceased,
  filterStatus,
  groupByYear,
  playersInSeason,
  rosterGroups
};
