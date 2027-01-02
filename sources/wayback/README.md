# What the Wayback Machine has from the club's old websites

Pulled 2027-01-02 from web.archive.org (captures 2004 to June 2026). Text below is
from the club's own earlier sites, so it can be reused. Photos and documents are in
the `wayback-media` download (see "Photos and files"). `media-manifest.tsv` lists the
352 files the page crawl found.

## The five sites

| Years | Platform | Address | Notes |
|---|---|---|---|
| 2004–2009 | eTeamz (Active.com) | eteamz.com/planowildcatshockeyassoc (planowildcatshockey.com forwarded there) | Board, calendar with scores, rink list, old logos. Handouts, message boards and chat were members-only and weren't archived. |
| About 2013–2017 | Weebly | planowildcatshockey.com/*.html | Season "At A Glance" dates, 2015-16 coaches with bios, board, logos page, Summer 2014 photo gallery (about 70 photos). |
| About 2018–2024 | SportsEngine | planowildcatshockey.com/page/show/… | Rosters (2018 Spring, 2022-23), 2018 Spring results, sponsors, 25th-anniversary history, captains, news. |
| 2024–June 2026 | Hostinger | planowildcatshockey.com/varsity etc. | 1997 history photos, 25th anniversary alumni game, 2025-26 roster graphics, sponsorship flyer, board. |
| Aug 2026– | This site (Cloudflare) | | |

## History worth putting on the site

**1997, the Original Four.** The SportsEngine home page (2021-22) explained that high
school hockey between local city schools started in 1997 with four teams in one
division: Southlake Carroll, Plano, Jesuit and Coppell. With the Dallas Stars behind it,
the second season had 20 teams in two divisions, and the league later grew to about 70
teams. 2021-22 was the league's 25th full season, and the four original schools wore a
25th-anniversary patch (linked article: Mike Heika, dallasstars.com, "Metroplex High
School Hockey League celebrates 25th anniversary"; the 54-team league also honored past
players and teams at Stars games).

**The Hostinger home page (2025-26) had a "1997 Original Four" history section:**
- A newspaper article, the championship medal and a player's pass from the inaugural
  season (photo: `img_9800`).
- The original Wildcats' first game, against Jesuit in 1997 (`img_9799`).
- Michael Wanigasekera (class of 1997, inaugural team) and family (`img_9801`).
- The 25th Anniversary alumni game, two photos; one shows Michael Wanigasekera ('97) with
  David Huntting ('23, then playing at Dallas Baptist University) getting ready.
- Alumni page photos from June 7, 2025 (`20250607_*`, likely the alumni game) and
  `gb9a0658`.

**Slogans used over the years:** "Power, Pride, Passion, Tradition" (Weebly, 2014);
"Plano Senior Wildcats 25 Years Strong" (2021-22); "one of the oldest teams in the
league" (SportsEngine, 2019-20).

## Titles and results found

- **2015-16 City Champions.** The Weebly home page (2016) congratulated the "2015-2016
  City Champions." The league data shows the JV won both its 2016 City Championship
  games, the last 3–2 in overtime over Southlake Carroll. Added as `jv_finish =
  Champions` on `2016-city-championships`.
- **2024 City Championships: JV champions, varsity second.** The May 2024 home page had
  "JV Champion 'Cats!" and "Varsity Takes 2nd Place!" The varsity won its semifinal in
  overtime, then lost the final 3–0 to Plano East. Added `finish = Runner-up`.
- **2015 Summer JV: "2nd Place Winners."** The league standings have them 4th in the
  regular season, so this was probably a playoff or tournament finish. Not added; worth
  confirming.
- **2004-05 results (eTeamz calendar, November 2004):** Varsity 4–1 over McKinney (Nov 4),
  3–0 at Plano East (Nov 11); JV 8–0 over Allen Red JV (Nov 7). Upcoming games that month:
  JV vs Plano West Silver, McKinney Blue, Rockwall Yellow Jackets, Plano East Gold;
  Varsity vs Plano West, Allen, Mansfield.
- **2006-07 (eTeamz, December 2006):** the club had three teams: Varsity, Varsity Silver
  and Junior Varsity. Opponents that month: Coppell, Marcus, Arlington Martin and Bishop
  Lynch (Varsity and Varsity Silver), Richardson and Bishop Lynch (JV). Notes on the page
  say the AT&T league charged admission to varsity games only, the team had new helmet
  stickers and windsuits, and there were homecoming parade photos.
- **2018 Spring season (SportsEngine; the league data calls it `2018-summer`).**
  Varsity 4–6: W 7–2 Plano East, L 4–5 at Frisco Red, W 5–1 Prosper, L 2–3 Frisco White,
  W 7–4, L 1–5 McKinney, L 4–8 Plano West, L 1–6 Frisco Red, W 10–2 Plano East,
  L 0–16 (Jul 15, Farmers Branch). JV 3–6 plus one game with no score shown (Plano West JV): W 4–2 at Frisco Red JV, W 3–0 Plano
  East JV, L 2–8 Frisco White JV, L 1–3 Frisco Black JV, L 2–4 Prosper JV, L 3–4 McKinney
  JV, L 2–3 Richardson, W 8–1, L 0–4. Check these against `games.csv`.

## People

### Boards (added to `officers.csv`, emails left out)

- **2004-05:** Chip Jensen (President), Steve Weissenborn (Vice President), Warren
  McLaughlin (Secretary), Ernie Schmalzried (Treasurer), Marty Eskenazi (Varsity co-team
  manager), Cheryl Barr (JV co-team manager).
- **2015-16:** Jodie Rea (President), Tommy Rose (Vice President), Paula Harrison
  (Treasurer; the position was open in Feb 2016), Lisa Buchanan (Secretary).
- **Contacts named on later pages (roles not stated, so not added):** Mary Gamache and
  Guy Perry (2019-20 and 2020-21 registration contacts), Chris Goeters (2021-22), Grady
  Pace and Michael Huntting (sponsorships, 2022-23), Matthew Perez and Michelle Peterson
  (2023-24 and 2024-25). Tommy Rose was the recruiting contact 2014–2017.
- Mailing address the whole time: PO Box 867512, Plano, TX 75086-7512. EIN 75-2724589
  (on the 2022 sponsors page). Early email: pwhainfo@yahoo.com.

### Coaches

2015-16 JV staff from the Weebly coaching page, with bios (the bios could go into
`coaches.csv` `bio`; they're 10 years old, so update or trim them first):

- **Daniel Marks, head coach.** Level 4 certified; about 20 years playing, coaching since
  2010. From Pittsburgh, started playing in Dallas soon after the Stars arrived, played at
  the AA level for the Texas Aces, was the Sooner Schooner driver at Oklahoma, coached in
  the Oklahoma City men's league and then the Texas Aces. Plano ISD and University of
  Oklahoma graduate.
- **Michael Rosen, assistant coach.** Level 4 certified; coached in Dallas for about 15
  years, mite to midget, house to AA; 10 years on the Texas Aces board including 5 as
  president. Grew up in New York, played in high school and club hockey at George
  Washington University. Three sons who all played through high school in Plano ISD.
- **Nathaniel Rosen, assistant coach.** Plano ISD and Texas Tech graduate; played
  competitively from 7 until college, mostly with the Texas Aces (A to AA), including a
  high school state championship. His first coaching job.
- **Robert (Rob) Smith, goalie coach.**

Other staff from SportsEngine rosters (already in `coaches.csv`): 2018 Spring: Cory Love,
Mike Soulen, Sam Roberts, Tyler Fulton (also the club's strength coach). 2022-23: Ken
Atkinson, Derrick Deraleau, Chris Goeters, Bryce Goulah (spelled "Gullah" in
`coaches.csv`; check which is right).

### Players

- **2023-24 captains** (added to `roster.csv` for leveling, regular season and City
  Championships): Varsity Brady Pampillonia (C), Landon Zheng (A). JV Hudson Mun (C), Gage
  Hageman (A), Leon Chen (A), Isiah Fowler (A).
- **Seth Perry** made Team Texas in 2021, the TAHA all-star team of Texas high school
  players (the Americas' Showcase was canceled that year; an all-star game was played
  May 15 at Comerica Center). Added to his `honors`.
- **"Karter and Sebby"** left in 2019 for the South Carolina Colonials juniors, won a
  championship and went to nationals in Boston. Probably Karter Robertson and Sebastian
  Hale; confirm before adding to `post_hs_hockey`.
- **Landon Zheng** made the "Wildcats 2019-2020 Video."
- **2018 Spring rosters (SportsEngine).** Varsity: Ethan Harrison 5 F, Jake Rose 6 F,
  Brenden Coon 10 F, Kyle Gamache 13 F/D, Jack Roberts 14 F, Xander Nygaard 15 D, Jacob
  Norkiewicz 17 D, Ricardo "Rico" Saldivar Jr. 19 F, Trey Williams 22 F, Camden Aragon
  24 F, Maddie Laue 25 G, Seth Perry 30 G, Brett Pladsen 43 F, Rryan Priest 44 F, Liam
  Hatch 45 F, Maxwell Rose 68 G, Nahuel "Frenchie" Veyan 81 G, Joshua Norkiewicz 89 D,
  Matthew Stevens 91 D. JV: Strummer McHenry 1 G, Landon Zheng 2, Karter Robertson 6,
  Grant Norkiewicz 7, Michael Zvezdin 8 D, Tom Machness 11 D, Kyle Gamache 13, Rial Smith
  16 F, Maddie Laue 25 G, Seth Perry 30 G, Samuel Williams 31, Brendan Pierce 34,
  Kimberly Monzingo 36, Grady Laidlaw 39, Zane Scott 44, Bailin Kirk 46, Asa Fowler 47 F,
  Ryan Chen 48 F, Kaine Caldwell 66 D, Maxwell Rose 68 G. Nicknames "Rico" and "Frenchie"
  could go in `nickname`. Two girls on the roster (Maddie Laue, Kimberly Monzingo).
- **2022-23 rosters (SportsEngine)** match the league data; the numbers and positions can
  double-check `roster.csv`.

## Sponsors over the years

5th Street Pizza (2019–20), Angela Navarette Photography (2019–22, team photographer),
Smiles by Morel / Dr. Aleksandra Morel, "Official Dentist of the Plano Wildcats"
(2020–22), Tyler Fulton conditioning (2019–20), Clarke Athletics dryland (2020). The club
took part in North Texas Giving Day (2021–22). Hostinger had a 2025-26 sponsorship flyer
(two pages) and a sponsors graphic.

## Traditions (from the 2019-20 volunteer list)

Homecoming parade float, Senior Night at the last home game (flowers for moms, families
announced), spring banquet with a video and gifts, photo and video teams for both
squads, team-bonding activities, a Rink of Dreams fundraiser game vs Plano East at
American Airlines Center after a Stars game (Nov 18, 2014), pep rally (2022), and
spirit wear, car decals and yard signs.

## Rinks (eTeamz, 2004)

DPSC Frisco, DPSC Plano, Ice Training Center (Richardson), PSA StarCenter (Plano, 6500
Preston Meadow), DPSC Euless, DPSC Farmers Branch, Grapevine StarCenter (Polar Ice) and
Valley Ranch (Irving). The 2004 league was the "SBC High School Hockey League."

## Logos and graphics

- eTeamz: `PlanoLogo.JPG`, `NewLogBanner.JPG`, `WildcatsSkater.JPG`.
- Weebly logos page: `pwhalogo.jpg`, `pwhalogo.eps` (not archived), `planologo.jpg`,
  `maroon_paw.jpg`, plus the header `1441766545.png`.
- Hostinger: header `planohockey-1-1.png`, team photos (`team2026`, `seniorsweb`,
  `sponsorsweb`, `varsitywebphotos2`, `gb9a0324`), 2025-26 roster graphics.
- SportsEngine: season team and senior photos for 2018-19 to 2023-24, the 25th
  Anniversary patch, captains photos, and the background graphic.

## Photos and files

The `Recover media from old sites` workflow (on the `wayback-fixes` branch) downloads
every archived image, PDF and Office file it can find, from the live host if it's still
up, otherwise from the archive. The result is the `wayback-media` artifact on the run
(kept 30 days), with `files.tsv` (what came from where) and `pages.tsv` (every archived
page address, for further digging).
