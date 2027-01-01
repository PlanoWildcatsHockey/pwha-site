/**
 * Photos found by file name, so adding one is just dropping it in a folder.
 *
 *   src/assets/images/players/cards/        designed player cards
 *   src/assets/images/players/portraits/    plain 2:3 portraits
 *   src/assets/images/players/backgrounds/  wide photos behind the header
 *   src/assets/images/teams/<season id>/    hero, varsity, jv (or scholastic)
 *
 * Player photos are named after the player's slug, optionally with the
 * season: kai-hu.jpg or kai-hu-2026-27.jpg. The newest season wins, so a
 * new card each year replaces the old one and the old one stays on file.
 * A value in the CSV column still overrides: a bare file name is looked up
 * in that column's folder, a path with a slash is relative to
 * src/assets/images.
 */
import {readdirSync} from 'node:fs';
import {imagePath} from './parse-csv.js';

const IMAGE = /\.(jpe?g|png|webp|avif)$/i;
const ROOT = './src/assets/images';

const list = folder => {
  try {
    return readdirSync(`${ROOT}/${folder}`).filter(f => IMAGE.test(f) && !f.startsWith('.'));
  } catch {
    return [];
  }
};

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Newest photo in `folder` named `<name>.<ext>` or `<name>-YYYY-YY.<ext>`. */
export const findPhoto = (folder, name) => {
  const re = new RegExp(`^${escape(name)}(?:-(\\d{4}-\\d{2,4}))?\\.(?:jpe?g|png|webp|avif)$`, 'i');
  const match = list(folder)
    .map(f => ({f, m: re.exec(f)}))
    .filter(x => x.m)
    .sort((a, b) => (b.m[1] ?? '').localeCompare(a.m[1] ?? ''))[0];
  return match ? `/assets/images/${folder}/${match.f}` : null;
};

/** First photo in `folder` named any of `names` (e.g. ['jv', 'scholastic']). */
export const findNamed = (folder, names) => {
  for (const n of names) {
    const hit = findPhoto(folder, n);
    if (hit) return hit;
  }
  return null;
};

/** A CSV value: a path with a slash, or a file name in `folder`. */
export const photoPath = (value, folder) => {
  if (!value) return null;
  if (value.includes('/')) return imagePath(value);
  return imagePath(`${folder}/${value}`) ?? imagePath(value);
};
