/**
 * Most adjustments must be made in `./src/_config/*`
 *
 * Hint VS Code for eleventyConfig autocompletion.
 * © Henry Desroches - https://gist.github.com/xdesro/69583b25d281d055cd12b144381123bf
 * @param {import("@11ty/eleventy/src/UserConfig")} eleventyConfig -
 * @returns {Object} -
 */

// register dotenv for process.env.* variables to pickup
import dotenv from 'dotenv';
dotenv.config();

// add yaml support
import yaml from 'js-yaml';

//  config import
import {getAllPosts, showInSitemap, tagList} from './src/_config/collections.js';
import events from './src/_config/events.js';
import filters from './src/_config/filters.js';
import plugins from './src/_config/plugins.js';
import shortcodes from './src/_config/shortcodes.js';
import {copyCachedImages} from './src/_config/shortcodes/image.js';

export default async function (eleventyConfig) {
  // --------------------- Events: before build
  eleventyConfig.on('eleventy.before', async () => {
    await events.buildAllCss();
    await events.buildAllJs();
  });

  // --------------------- custom watch targets
  eleventyConfig.addWatchTarget('./src/assets/**/*.{css,js,svg,png,jpeg}');
  eleventyConfig.addWatchTarget('./src/_includes/**/*.{webc}');
  eleventyConfig.addWatchTarget('./sources/*.csv');

  // --------------------- layout aliases
  eleventyConfig.addLayoutAlias('base', 'base.njk');
  eleventyConfig.addLayoutAlias('page', 'page.njk');
  eleventyConfig.addLayoutAlias('post', 'post.njk');
  eleventyConfig.addLayoutAlias('tags', 'tags.njk');

  //	---------------------  Collections
  eleventyConfig.addCollection('allPosts', getAllPosts);
  eleventyConfig.addCollection('showInSitemap', showInSitemap);
  eleventyConfig.addCollection('tagList', tagList);

  // ---------------------  Plugins
  eleventyConfig.addPlugin(plugins.htmlConfig);
  eleventyConfig.addPlugin(plugins.drafts);

  eleventyConfig.addPlugin(plugins.EleventyRenderPlugin);
  eleventyConfig.addPlugin(plugins.rss);
  eleventyConfig.addPlugin(plugins.syntaxHighlight);

  eleventyConfig.addPlugin(plugins.webc, {
    components: ['./src/_includes/webc/**/*.webc'],
    useTransform: true
  });

  eleventyConfig.addPlugin(plugins.eleventyImageTransformPlugin, {
    formats: ['webp', 'jpeg'],
    widths: ['auto'],
    htmlOptions: {
      imgAttributes: {
        loading: 'lazy',
        decoding: 'async'
      },
      pictureAttributes: {}
    }
  });

  // ---------------------  bundle
  eleventyConfig.addBundle('css', {hoist: true});

  // 	--------------------- Library and Data
  eleventyConfig.setLibrary('md', plugins.markdownLib);
  eleventyConfig.addDataExtension('yaml', contents => yaml.load(contents));

  // --------------------- Filters
  eleventyConfig.addFilter('toIsoString', filters.toISOString);
  eleventyConfig.addFilter('formatDate', filters.formatDate);
  eleventyConfig.addFilter('ordinal', filters.ordinal);
  eleventyConfig.addFilter('savePct', filters.savePct);
  eleventyConfig.addFilter('clock', filters.clock);
  eleventyConfig.addFilter('heroFit', filters.heroFit);
  eleventyConfig.addFilter('storiesForSeason', filters.storiesForSeason);
  eleventyConfig.addFilter('storiesForPlayer', filters.storiesForPlayer);
  eleventyConfig.addFilter('teamSheet', filters.teamSheet);
  eleventyConfig.addFilter('seasonStaff', filters.seasonStaff);
  eleventyConfig.addFilter('seasonNeighbors', filters.seasonNeighbors);
  eleventyConfig.addFilter('championships', filters.championships);
  eleventyConfig.addFilter('careerLeaders', filters.careerLeaders);
  eleventyConfig.addFilter('seasonLeaders', filters.seasonLeaders);
  eleventyConfig.addFilter('classLeaders', filters.classLeaders);
  eleventyConfig.addFilter('markdownFormat', filters.markdownFormat);
  eleventyConfig.addFilter('splitlines', filters.splitlines);
  eleventyConfig.addFilter('striptags', filters.striptags);
  eleventyConfig.addFilter('shuffle', filters.shuffleArray);
  eleventyConfig.addFilter('alphabetic', filters.sortAlphabetically);
  eleventyConfig.addFilter('slugify', filters.slugifyString);
  // Player-data filters used by Teams and History pages
  eleventyConfig.addFilter('filterCurrentStaff', filters.filterCurrentStaff);
  eleventyConfig.addFilter('sortStaff', filters.sortStaff);
  eleventyConfig.addFilter('staffBySeason', filters.staffBySeason);
  eleventyConfig.addFilter('staffSince', filters.staffSince);
  eleventyConfig.addFilter('filterDeceased', filters.filterDeceased);
  eleventyConfig.addFilter('filterStatus', filters.filterStatus);
  eleventyConfig.addFilter('groupByYear', filters.groupByYear);
  eleventyConfig.addFilter('playersInSeason', filters.playersInSeason);
  eleventyConfig.addFilter('rosterGroups', filters.rosterGroups);

  // --------------------- Shortcodes
  eleventyConfig.addShortcode('svg', shortcodes.svgShortcode);
  eleventyConfig.addShortcode('image', shortcodes.imageShortcode);
  eleventyConfig.addShortcode('imageKeys', shortcodes.imageKeysShortcode);
  eleventyConfig.addShortcode('ogImage', shortcodes.ogImageShortcode);
  eleventyConfig.addShortcode('year', () => `${new Date().getFullYear()}`);

  // --------------------- Events: after build
  // Copy the resized images this build used from .cache into dist.
  eleventyConfig.on('eleventy.after', copyCachedImages);

  // --------------------- Passthrough File Copy

  // -- same path
  [
    'src/assets/fonts/',
    'src/assets/images/template',
    'src/assets/downloads',
    'src/assets/forms'
  ].forEach(path => eleventyConfig.addPassthroughCopy(path));

  eleventyConfig.addPassthroughCopy({
    // -- to root
    'src/assets/images/favicon/*': '/',

    // -- Cloudflare Pages headers config, must land in the dist root
    'src/_headers': '_headers',

    // -- header logo (referenced as a raw <img>, not inlined via {% svg %}:
    // SVGO's class-merging corrupts this file's fill-rule and collapses
    // the mark to a sliver, so it's served untouched instead)
    'logos/planohockeylogo.svg': 'logos/planohockeylogo.svg',

    // -- footer watermark (crest above the footer)
    'logos/original4logo.svg': 'logos/original4logo.svg',

    // -- node_modules
    'node_modules/lite-youtube-embed/src/lite-yt-embed.{css,js}': `assets/components/`
  });

  // ----------------------  ignore test files
  if (process.env.ELEVENTY_ENV != 'test') {
    eleventyConfig.ignores.add('src/common/pa11y.njk');
  }

  // -- self-contained static pages (own <html>/<head>/<body>, no site layout)
  // served as-is via the passthrough copy above; stop Eleventy from also
  // templating them, which would otherwise double-build a duplicate copy
  // at a directory-style URL (e.g. .../winter-spirit-wear-order-form/).
  eleventyConfig.ignores.add('src/assets/forms/*.html');

  // --------------------- general config
  return {
    markdownTemplateEngine: 'njk',

    dir: {
      output: 'dist',
      input: 'src',
      includes: '_includes',
      layouts: '_layouts'
    }
  };
}
