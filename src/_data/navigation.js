// Plano Wildcats Hockey Association navigation.
// Top-level nav prioritizes parent/player usability and in-season practicality.
// Store is an external link — replace the placeholder URL when the storefront is set up.
export default {
  // Five links plus Search (an icon button) and Join (a button). Items with
  // `submenu` open a dropdown (Eleventy Excellent's sub menu, meta.js
  // `subMenu: true`). `variant` styles the last two; the footer keeps the
  // full sitemap.
  top: [
    {text: 'News', url: '/news/'},
    {text: 'Schedule', url: '/schedule/'},
    {
      text: 'Teams',
      submenu: [
        {text: 'Varsity', url: '/teams/varsity/'},
        {text: 'Scholastic', url: '/teams/junior-varsity/'},
        {text: 'Player database', url: '/players/'},
        {text: 'Off the ice', url: '/players/off-the-ice/'},
        {text: 'Coaches & staff', url: '/coaches/'}
      ]
    },
    {
      text: 'History',
      submenu: [
        {text: 'Our story', url: '/history/'},
        {text: 'Seasons', url: '/history/seasons/'},
        {text: 'Championships', url: '/history/championships/'},
        {text: 'All-time leaders', url: '/history/leaders/'},
        {text: 'Top scorer by class', url: '/history/leaders/by-class/'},
        {text: 'Alumni', url: '/history/alumni/'}
      ]
    },
    {
      text: 'About',
      submenu: [
        {text: 'About the club', url: '/about/'},
        {text: 'Officers', url: '/about/officers/'},
        {text: 'Resources', url: '/resources/'},
        {text: 'Sponsors', url: '/sponsors/'},
        {text: 'Contact', url: '/contact/'}
      ]
    },
    {text: 'Search', url: '/search/', variant: 'icon'},
    {text: 'Join', url: '/join/', variant: 'button'}
  ],
  // Imprint/Privacy/Accessibility links removed for now — pages still exist,
  // just not linked from the footer.
  bottom: [],
  // Deeper sitemap for the footer — pulls in subpages that aren't in the
  // top-level header nav (bylaws, officers, coaches, etc).
  footer: [
    {
      heading: 'Explore',
      links: [
        {text: 'News', url: '/news/'},
        {text: 'Schedule', url: '/schedule/'},
        {text: 'Teams', url: '/teams/'},
        {text: 'Player Database', url: '/players/'},
        {text: 'Wildcats off the ice', url: '/players/off-the-ice/'},
        {text: 'History', url: '/history/'},
        {text: 'Championships', url: '/history/championships/'},
        {text: 'All-time leaders', url: '/history/leaders/'},
        {text: 'Top scorer by class', url: '/history/leaders/by-class/'},
        {text: 'Search', url: '/search/'}
      ]
    },
    {
      heading: 'Club',
      links: [
        {text: 'Join the Wildcats', url: '/join/'},
        {text: 'Resources', url: '/resources/'},
        {text: 'By-Laws', url: '/resources/bylaws/'},
        {text: 'Code of Conduct', url: '/resources/conduct/'},
        {text: 'Support the Club', url: '/support/'}
      ]
    },
    {
      heading: 'Organization',
      links: [
        {text: 'About', url: '/about/'},
        {text: 'Officers', url: '/about/officers/'},
        {text: 'Coaches & Staff', url: '/coaches/'},
        {text: 'Sponsors', url: '/sponsors/'},
        {text: 'Contact', url: '/contact/'}
      ]
    }
  ]
};
