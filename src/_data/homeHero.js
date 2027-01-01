/**
 * Homepage hero photos: every image in src/assets/images/home-hero/.
 * Drop a photo in to add it to the rotation; delete it to take it out.
 * The page shows one per visit and moves to the next on each reload
 * (the hero rotator in src/pages/index.njk), in file-name order.
 * Photos are centered under an 80% maroon wash, so landscape action shots
 * work best; downsize to about 2000-2600 px wide before adding.
 */
import {readdirSync} from 'node:fs';

const FOLDER = 'home-hero';
const IMAGE = /\.(jpe?g|png|webp|avif)$/i;

let files = [];
try {
  files = readdirSync(`./src/assets/images/${FOLDER}`);
} catch {
  // No folder: the hero falls back to the plain maroon band.
}

export default files
  .filter(f => IMAGE.test(f) && !f.startsWith('.'))
  .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}))
  .map(f => ({src: `/assets/images/${FOLDER}/${f}`}));
