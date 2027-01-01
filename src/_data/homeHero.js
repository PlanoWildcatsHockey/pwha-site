/**
 * Homepage hero photos. The page shows one per visit and moves to the next
 * on each reload (hero-rotator in src/pages/index.njk). Up to four; any
 * file that isn't in src/assets/images is skipped, so the list can name
 * photos before they're added. `focus` aims the crop (CSS object-position).
 * The photos sit under an 80% maroon wash, so action shots work best.
 */
import {imagePath} from '../_config/utils/parse-csv.js';

const photos = [
  {src: 'IMG_9055.jpeg', focus: '50% 40%'},
  {src: '2026-12-20-varsity-keller.jpg', focus: '50% 40%'},
  {src: '2026-12-02-varsity-raiders.jpg', focus: '50% 45%'},
  {src: '2026-11-18-highland-park-shootout.jpg', focus: '50% 45%'}
];

export default photos
  .map(p => ({...p, src: imagePath(p.src)}))
  .filter(p => p.src)
  .slice(0, 4);
