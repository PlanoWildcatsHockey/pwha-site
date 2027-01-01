/**
 * Outside links for seasons and players (news articles, school features,
 * videos), kept by hand in sources/season-links.csv:
 *
 *   date, season, team, kind, title, source, url, players, game_id
 *
 * season   a season id from seasons.csv (required)
 * team     varsity | junior-varsity, or blank for the whole club
 * kind     article | video | photos | ... (shown as a label)
 * players  player slugs separated by ";" (those players' pages list it too)
 * game_id  optional league game id the link is about
 *
 * Shared by the seasons and players data files (kept out of src/_data so
 * they only have default exports).
 */

import {existsSync, readFileSync} from 'node:fs';
import {parseCSV, orNull} from './parse-csv.js';

const KIND_LABELS = {article: 'Article', video: 'Video', photos: 'Photos', podcast: 'Podcast'};

export const loadSeasonLinks = () => {
  const path = './sources/season-links.csv';
  // Read fresh each time: the dev server reruns data files on CSV changes.
  return existsSync(path)
    ? parseCSV(readFileSync(path, 'latin1'))
        .filter(r => r.url && r.season)
        .map(r => ({
          date: orNull(r.date),
          season: r.season,
          team: orNull(r.team),
          kind: orNull(r.kind),
          kindLabel: KIND_LABELS[r.kind] ?? (r.kind ? r.kind[0].toUpperCase() + r.kind.slice(1) : 'Link'),
          title: r.title,
          source: orNull(r.source),
          url: r.url,
          players: (r.players || '').split(';').map(p => p.trim()).filter(Boolean),
          gameId: orNull(r.game_id),
          external: true
        }))
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    : [];
};
