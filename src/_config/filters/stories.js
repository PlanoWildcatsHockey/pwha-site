/**
 * "Stories" for season and player pages: our own posts plus outside links
 * (sources/season-links.csv, already on season.links / player.links),
 * merged newest first into one list of
 * {date, title, url, kindLabel, source, external}.
 */

import {readFileSync} from 'node:fs';

const rawCache = new Map();
const rawText = post => {
  const path = post.inputPath ?? post.page?.inputPath;
  if (!path) return '';
  if (!rawCache.has(path)) {
    try {
      rawCache.set(path, readFileSync(path, 'utf8'));
    } catch {
      rawCache.set(path, '');
    }
  }
  return rawCache.get(path);
};

const isoDate = d => new Date(d).toISOString().slice(0, 10);

const fromPost = post => ({
  date: isoDate(post.date),
  title: post.data.title,
  url: post.url,
  kindLabel: post.data.recap ? 'Recap' : 'News',
  source: 'Plano Wildcats',
  external: false
});

const merge = (posts, links, limit) =>
  [...posts.map(fromPost), ...(links ?? [])]
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, limit ?? Infinity);

/**
 * A season's stories. A post belongs to a season when its front matter says
 * `season: <id>`, or, with no `season` set, when it's dated between the
 * season's first game and a week after its last.
 */
export const storiesForSeason = (posts, season, limit) => {
  if (!Array.isArray(posts) || !season) return [];
  const range = season.dateRange;
  const end = range ? isoDate(new Date(new Date(range.end).getTime() + 7 * 864e5)) : null;
  const mine = posts.filter(p => {
    if (p.data.draft) return false;
    // `season` is also a global data object (src/_data/season.js), so only a
    // string or list set in the post's front matter counts as a tag.
    const tagged = p.data.season;
    if (typeof tagged === 'string' || Array.isArray(tagged)) return [].concat(tagged).includes(season.id);
    if (!range) return false;
    const d = isoDate(p.date);
    return d >= range.start && d <= end;
  });
  return merge(mine, season.links, limit);
};

/**
 * A player's stories: posts that list them in front matter
 * (`players: [kai-hu]`) or link to their page (/players/kai-hu/), which
 * recaps already do.
 */
export const storiesForPlayer = (posts, player, limit) => {
  if (!Array.isArray(posts) || !player) return [];
  const href = `/players/${player.slug}/`;
  const mine = posts.filter(
    p => !p.data.draft && ([].concat(p.data.players ?? []).includes(player.slug) || rawText(p).includes(href))
  );
  return merge(mine, player.links, limit);
};
