#!/usr/bin/env python3
"""
import-archive.py — merge the ATT MHSHL (HockeyShift) archive for Plano Senior
into the site's source CSVs.

Input: sources/archive/att-mhshl-plano-senior.txt, a pipe-delimited dump pulled
from the league's public stats site (starcenter.hockeyshift.com/stats#/31) on
2026-12-31. One record per line, first field is the record type:

  F|idx|facility                      facility lookup
  O|team_id|name                      opponent lookup
  P|player_id|Last, First             HockeyShift person lookup
  T|team_id|season_id|team name|division
  W|team_id|game_type|teams|rank|gp|rw|otw|sow|l|otl|pts|gf|ga|pim   standings row
  K|team_id|game_type|player_id|#|pos|gp|g|a|pim|ppg|shg|gwg          skater stats
  G|team_id|game_type|player_id|#|gp|w|l|t|otl|sa|ga|so|mp|pim|g|a    goalie stats
  R|team_id|#|player_id|pos           rostered player with no stats line
  C|team_id|name|role                 bench staff (or, on 2014-2016 teams, the
                                      whole roster: "Last, First @id|#")
  M|team_id|game_id|date|time|gt|opp_id|H/A|gf|ga|status|ot|so|facility_idx
  Z|team_id|game_id|player_id|#|decision|sa|ga|sv|mp   goalie line from one game's
                                      Team Stats tab (TSHL). The league's season
                                      totals credit every dressed goalie with a
                                      game; a goalie only played if mp > 0, so
                                      Z lines, where present, set goalie GP.
  Y|team_id|player_id|game_id,game_id,...   the same for ATT, compacted: the
                                      games where that goalie logged minutes.

game_type: R = regular season, P = playoffs, E = other (festival seeding).

What it writes (merging, never overwriting values already in the files):
  sources/seasons.csv        one row per archive season Plano Senior played in
  sources/players.csv        new players appended; league_player_ids filled in
  sources/roster.csv         season/team memberships (blank # / position filled)
  sources/stats.csv          rebuilt from the archive (team + game_type columns)
  sources/games.csv          every Plano Senior game (new)
  sources/standings.csv      final regular-season standings per team (new)
  sources/coaches.csv        new coaches appended
  sources/coaching-staff.csv season/team assignments appended

Dry-run by default (prints a report). Pass --apply to write.
"""

import argparse
import csv
import io
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'sources'
# One dump per league. A file may start with "L|<league_short>|<league_id>";
# without it the file is ATT MHSHL.
ARCHIVES = [SRC / 'archive' / 'att-mhshl-plano-senior.txt',
            SRC / 'archive' / 'tshl-plano-senior.txt']

LEAGUES = {
    'ATT MHSHL': ('AT&T Metro High School Hockey League', 'ATT MHSHL', '31'),
    'TSHL': ('Texas Scholastic Hockey League', 'TSHL', '3964'),
}

# Archive season id -> archive season name (from the league's season filter).
ARCHIVE_SEASONS = {
    74: '2014-15 Regular Season', 108: '2015 City Championships', 138: 'Summer 2015',
    230: '2015 Leveling Festival', 238: '2015-16 Regular Season', 323: '2016 City Championships',
    410: 'Summer 2016', 514: '2016 Leveling Festival', 542: '2016-17 Regular Season',
    691: '2017 City Championships', 736: 'Summer 2017', 874: '2017 Leveling Festival',
    903: '2017-18 Regular Season', 1156: 'Summer 2018', 1316: '2018 Leveling Festival',
    1366: '2018-19 Regular Season', 1597: '2019 City Championships', 1762: 'Summer 2019',
    1993: '2019 Leveling Festival', 2036: '2019-20 Regular Season', 2283: '2020 City Championships',
    2519: 'Summer 2020', 2714: '2020 Leveling Festival', 2799: '2020-21 Regular Season',
    3090: '2021 City Championships', 3276: 'Summer 2021', 3601: '2021 Leveling Festival',
    3656: '2021-22 Regular Season', 4043: '2022 City Championships', 4312: 'Summer 2022',
    4705: '2022 Leveling Festival', 4758: '2022-23 Regular Season', 5487: 'Summer 2023',
    6086: '2023 Leveling Festival', 6161: '2023-24 Regular Season', 6747: '2024 City Championships',
    7169: 'Summer 2024', 7752: '2024 Leveling Festival', 7918: '2024-25 Regular Season',
    8461: '2025 City Championships', 8903: 'Summer 2025', 9494: '2025 Leveling Festival',
    9674: '2025-26 Regular Season', 10442: '2026 Texas Cup', 10627: 'Summer 2026',
    # TSHL (league 3964)
    11182: '2026 Leveling', 11155: '2026-27 Regular Season',
}


def site_season(archive_name):
    """'2019-20 Regular Season' -> ('2019-2020', '2019-2020 Season'), etc."""
    m = re.match(r'(\d{4})-(\d{2}) Regular Season$', archive_name)
    if m:
        y1 = int(m.group(1))
        return f'{y1}-{y1 + 1}', f'{y1}-{y1 + 1} Season'
    m = re.match(r'Summer (\d{4})$', archive_name)
    if m:
        return f'{m.group(1)}-summer', archive_name
    m = re.match(r'(\d{4}) Leveling$', archive_name)  # TSHL's pre-season leveling
    if m:
        return f'{m.group(1)}-tshl-leveling', f'{m.group(1)} TSHL Leveling'
    m = re.match(r'(\d{4}) (Leveling Festival|City Championships|Texas Cup)$', archive_name)
    if m:
        return f'{m.group(1)}-{m.group(2).lower().replace(" ", "-")}', archive_name
    raise ValueError(archive_name)


def team_slug(team_name):
    # ATT: "Plano Senior-JVB"; TSHL: "Plano Senior VB" / "Plano Senior SB" (Scholastic)
    suffix = team_name.rsplit('-', 1)[1] if '-' in team_name else team_name.rsplit(' ', 1)[1]
    if suffix.startswith('JV') or suffix == 'LJV' or suffix.startswith('S'):
        return 'junior-varsity'
    if suffix.startswith('V') or suffix == 'LV':
        return 'varsity'
    raise ValueError(team_name)


# ── People ────────────────────────────────────────────────────────────────

# Spelling variants in the archive that are the same person. Keys and values
# are (last, first) in lower case; values are the spelling the site uses.
PLAYER_ALIASES = {
    ('litaker', 'zach'): ('litaker', 'zachary'),
    ('wolfe', 'benjamin'): ('wolfe', 'ben'),
    ('lee', 'steve'): ('lee', 'stephen'),
    ('ysasaga', 'braden'): ('ysasaga', 'braeden'),
    ('fowler', 'isaih'): ('fowler', 'isiah'),
    ('shelton', 'josh'): ('shelton', 'joshua'),
    ('stevens', 'mathew'): ('stevens', 'matthew'),
    ('gageby', 'derrick'): ('gageby', 'derick'),
    ('waltrous', 'matthew'): ('watrous', 'matthew'),
    ('plandsen', 'brett'): ('pladsen', 'brett'),
    ('weersinghe', 'dilanka'): ('weerasinghe', 'dilanka'),
    ('salvidar', 'rico'): ('saldivar', 'rico'),
    ('saldivar jr', 'ricardo'): ('saldivar', 'rico'),
    ('saldivar', 'ricardo'): ('saldivar', 'rico'),
    ('roberston', 'karter'): ('robertson', 'karter'),
    ('hatch', 'liam'): ('hatch', 'william'),
    ('rose', 'maxwell'): ('rose', 'max'),
    ('ferkany', 'aj'): ('ferkany', 'andrew'),
    ('medusevschi', 'sergey'): ('medushevski', 'sergey'),
    ('vesel', 'jaqueline'): ('vesel', 'jacqueline'),
    ('markowitz', 'yehuda zev'): ('markowitz', 'yehuda'),
    ('morel', 'alexandre'): ('morel', 'sasha'),
    ('oneill', 'nolan'): ("o'neill", 'nolan'),
    ('warriner', 'zach'): ('warriner', 'zachary'),
    ('marshall', 'sam'): ('marshall', 'samuel'),
    ('williams', 'sam'): ('williams', 'samuel'),
}

# Archive tags some players' last names with a marker when they were listed
# from another roster (e.g. "Shelton - U", "Rose-FVS", "Herr-E").
TAG_RE = re.compile(r'\s*-\s*(FVS|U|F|E)$')
STAFF_RE = re.compile(r'\b(AC|HC|Ac)\b|\d{5,}')


def smart_case(s):
    s = s.strip()
    if s.isupper() or s.islower():
        s = ' '.join(w.capitalize() for w in s.split())
    s = re.sub(r'\bMc([a-z])', lambda m: 'Mc' + m.group(1).upper(), s)
    return s


def parse_player(raw):
    """'Shelton - U, Joshua' (ATT) or 'Joshua Shelton' (TSHL) -> dict(first, last, tag)."""
    if ',' in raw:
        last, _, first = raw.partition(',')
    else:
        first, _, last = raw.strip().partition(' ')
    last, first = last.strip(), first.strip()
    tag = None
    m = TAG_RE.search(last)
    if m:
        tag = m.group(1)
        last = last[:m.start()].strip()
    nickname = None
    q = re.search(r'["(]([^")]+)[")]', first)
    if q:
        nickname = q.group(1)
        first = re.sub(r'\s*["(][^")]+[")]', '', first).strip()
    first, last = smart_case(first), smart_case(last)
    if last.lower() == 'oneill':
        last = "O'Neill"
    return {'first': first, 'last': last, 'tag': tag, 'nickname': nickname}


def player_key(first, last):
    k = (last.strip().lower(), first.strip().lower())
    return PLAYER_ALIASES.get(k, k)


# Bench staff. Names come as "First Last <cert junk>", sometimes "Last First",
# and on 2014-16 rosters as "Last AC 123456-4 MD, First".
COACH_NOTES = {
    'garrett heinz': 'TSHL lists as Nicholas Heinz',
    'bryce gullah': 'ATT archive spells it Goulah',
    'tyler fulton': 'Listed as Joseph Fulton on some 2016-2019 ATT rosters (same USA Hockey coach number)',
    'michael soulen': 'Listed as Mike Soulen on some ATT rosters',
}
COACH_ALIASES = {
    'bryce goulah': 'bryce gullah',     # coaches.csv spelling; archive says Goulah
    'joseph fulton': 'tyler fulton',    # same USA Hockey number (218294)
    'mike soulen': 'michael soulen',    # same number (467635)
    'mike peirce': 'michael pierce',
    'mike huntting': 'michael huntting',
    'nicholas heinz': 'garrett heinz',  # TSHL bench name; coaches.csv has Garrett
}
REVERSED = {'deraleau derrick', 'johnson garrett', 'wallace eric'}
ROLE_FIX = {'Assistant Coacg': 'Assistant Coach'}


def parse_staff(raw, role):
    raw = raw.split(' @')[0].strip()
    if ',' in raw:  # old roster format
        last_part, _, first = raw.partition(',')
        tok = last_part.split()
        last = tok[0]
        code = next((t for t in tok[1:] if t.upper() in ('AC', 'HC')), '')
        role = role or {'AC': 'Assistant Coach', 'HC': 'Head Coach'}.get(code.upper(), 'Coach')
        name = [first.strip(), last]
    else:
        name = []
        for t in raw.split():
            if t in ('HC', 'AC', 'CEP', 'Pending', '-') or re.search(r'\d', t):
                break
            if name and name[-1].lower() == t.lower():
                continue
            name.append(t)
        if ' '.join(name).lower() in REVERSED:
            name = name[::-1]
    full = smart_case(' '.join(name))
    key = COACH_ALIASES.get(full.lower(), full.lower())
    return full, key, ROLE_FIX.get(role, role)


# ── CSV helpers (sources are CRLF + latin1) ───────────────────────────────

def read_csv(name):
    path = SRC / name
    text = path.read_bytes().decode('latin1')
    rows = list(csv.reader(io.StringIO(text.replace('\r\n', '\n'))))
    rows = [r for r in rows if any(c.strip() for c in r)]
    return rows[0], rows[1:]


def write_csv(name, header, rows):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\r\n')
    w.writerow(header)
    for r in rows:
        r = list(r) + [''] * (len(header) - len(r))
        w.writerow(['' if v is None else v for v in r[:len(header)]])
    (SRC / name).write_bytes(buf.getvalue().encode('latin1', errors='replace'))


def ms_to_min(v):
    v = (v or '').strip()
    if not v:
        return ''
    if ':' not in v:
        return v
    m, s = v.split(':', 1)
    return f'{int(m) + int(s) / 60:.2f}'.rstrip('0').rstrip('.') if (int(m) or int(s)) else '0'


# ── Load the archive ──────────────────────────────────────────────────────

def load_archive():
    """All archive files merged. T rows get the file's league appended.
    Ids (teams, people, games) are unique across leagues on the platform."""
    A = defaultdict(list)
    for path in ARCHIVES:
        if not path.exists():
            continue
        league = 'ATT MHSHL'
        fac_offset = len(A['F'])
        for line in path.read_text(encoding='utf-8').splitlines():
            if not line:
                continue
            if line.startswith('L|'):
                league = line.split('|')[1]
                continue
            # Division names can contain "|" ("Varsity | Silver"): T is last-field-greedy.
            f = line.split('|', 4) if line.startswith('T|') else line.split('|')
            if f[0] == 'T':
                f.append(league)
            elif f[0] == 'F':
                f[1] = str(int(f[1]) + fac_offset)
            elif f[0] == 'M' and f[13] != '':
                f[13] = str(int(f[13]) + fac_offset)
            A[f[0]].append(f[1:])
    return A


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true')
    args = ap.parse_args()

    A = load_archive()
    facilities = {int(i): n for i, n in A['F']}
    opponents = {i: n for i, n in A['O']}
    hs_people = {i: n for i, n in A['P']}

    teams = {}  # archive team id -> info
    for tid, sid, name, div, league in A['T']:
        sid = int(sid)
        season_id, season_name = site_season(ARCHIVE_SEASONS[sid])
        teams[tid] = dict(tid=tid, archive_season=sid, season=season_id, season_name=season_name,
                          name=name, team=team_slug(name), league=league, division=div.replace(' | ', ' ').replace('SIlver', 'Silver'))

    # ── Players ──
    p_header, p_rows = read_csv('players.csv')
    if 'league_player_ids' not in p_header:
        p_header.append('league_player_ids')
    col = {h: i for i, h in enumerate(p_header)}
    for r in p_rows:
        r += [''] * (len(p_header) - len(r))
    by_key = {player_key(r[col['first_name']], r[col['last_name']]): r for r in p_rows}
    next_id = max(int(r[0]) for r in p_rows) + 1
    report = defaultdict(list)

    new_ids = set()
    person = {}   # HockeyShift person id -> players.csv row
    seen_spellings = defaultdict(Counter)

    def resolve(hsid):
        if hsid in person:
            return person[hsid]
        raw = hs_people[hsid]
        p = parse_player(raw)
        key = player_key(p['first'], p['last'])
        seen_spellings[key][(p['first'], p['last'])] += 1
        row = by_key.get(key)
        if row is None:
            nonlocal next_id
            row = [''] * len(p_header)
            row[col['id']] = str(next_id)
            row[col['first_name']] = p['first']
            row[col['last_name']] = p['last']
            row[col['member']] = 'FALSE'
            row[col['listed']] = 'TRUE'
            if p['nickname']:
                row[col['nickname']] = p['nickname']
            new_ids.add(row[col['id']])
            next_id += 1
            p_rows.append(row)
            by_key[key] = row
            report['new_players'].append(f"{p['first']} {p['last']}")
        if p['tag']:
            note = f'ATT archive lists as "{raw}"'
            if note not in row[col['notes']]:
                row[col['notes']] = (row[col['notes']] + '; ' if row[col['notes']] else '') + note
        ids = [x for x in row[col['league_player_ids']].split(';') if x]
        if hsid not in ids:
            ids.append(hsid)
            row[col['league_player_ids']] = ';'.join(sorted(ids, key=int))
        person[hsid] = row
        return row

    # Memberships collected per (player row id, season, team)
    members = {}      # (pid, season, team) -> dict(number, positions Counter)
    stat_lines = []   # rows for stats.csv
    staff = []        # (team info, raw name, role)

    def member(row, t, number, pos):
        k = (row[col['id']], t['season'], t['team'])
        m = members.setdefault(k, {'number': '', 'pos': Counter()})
        if number and not m['number']:
            m['number'] = number
        # Count skater appearances too ('S' for an unlisted skater position),
        # so a few games in net don't outvote a career as a skater.
        if pos in ('F', 'D', 'G'):
            m['pos'][pos] += 1
        elif pos == 'P':
            m['pos']['S'] += 1

    def is_staff(hsid):
        return bool(STAFF_RE.search(hs_people.get(hsid, '')))

    for tid, gt, hsid, num, pos, gp, g, a, pim, ppg, shg, gwg in A['K']:
        t = teams[tid]
        if hsid.startswith('~'):
            report['unlinked_stats'].append((t['season'], hsid)); continue
        if is_staff(hsid):
            staff.append((t, hs_people[hsid], '')); continue
        row = resolve(hsid)
        member(row, t, num, pos)
        stat_lines.append([row[col['id']], t['season'], t['team'], {'R': 'regular', 'P': 'playoffs'}.get(gt, 'other'),
                           gp, g, a, str(int(g) + int(a)), ms_to_min(pim), ppg, shg, gwg] + [''] * 8)
    goalie_real = {}  # (player row id, season, team, game_type) -> games in net
    # Goalie games actually played, from per-game lines: (team, player, gt) -> n
    game_type = {gid: gt for tid, gid, date, time, gt, *_ in A['M']}
    teams_with_z = {z[0] for z in A['Z']} | {y[0] for y in A['Y']}
    played = Counter((tid, pid, game_type.get(gid, ''))
                     for tid, gid, pid, num, dec, zsa, zga, zsv, zmp in A['Z']
                     if ms_to_min(zmp) not in ('', '0'))
    for tid, pid, gids in A['Y']:
        for gid in gids.split(','):
            played[(tid, pid, game_type.get(gid, ''))] += 1
    # Only trust a team's sheets if nearly every scored game has a goalie with
    # minutes; some old sheets never recorded goalie minutes at all.
    scored = Counter(m[0] for m in A['M'] if m[7] != '' and m[9] != 'Forfeit')
    appearances = Counter()
    for (tid, _, _), n in played.items():
        appearances[tid] += n
    for tid in list(teams_with_z):
        if appearances[tid] < 0.9 * scored[tid]:
            teams_with_z.discard(tid)
            report['goalie_gp'].append(f"{teams[tid]['season']} {teams[tid]['team']}: sheets incomplete "
                                       f"({appearances[tid]} goalie appearances, {scored[tid]} games); kept league GP")
    for tid, gt, hsid, num, gp, w, l, tt, otl, sa, ga, so, mp, pim, g, a in A['G']:
        t = teams[tid]
        if is_staff(hsid):
            continue
        if tid in teams_with_z:
            real = str(played[(tid, hsid, gt)])
            if real != gp:
                report['goalie_gp'].append(f"{t['season']} {t['team']} #{num}: league {gp}, played {real}")
            gp = real
            goalie_real[(resolve(hsid)[col['id']], t['season'], t['team'],
                         {'R': 'regular', 'P': 'playoffs'}.get(gt, 'other'))] = gp
            if gp == '0':
                continue
        row = resolve(hsid)
        member(row, t, num, 'G')
        sv = str(int(sa) - int(ga)) if sa and ga else ''
        stat_lines.append([row[col['id']], t['season'], t['team'], {'R': 'regular', 'P': 'playoffs'}.get(gt, 'other'),
                           gp, g, a, str(int(g or 0) + int(a or 0)), ms_to_min(pim), '', '', '',
                           w, l, tt, otl, sa, ga, sv, so, ms_to_min(mp)])
    # People listed as bench staff somewhere (e.g. Jodie Bruner) who also show
    # up on a roster with no number are staff, not players.
    staff_names = {parse_staff(n, r)[1] for _, n, r in A['C'] if '@' not in n}
    for tid, num, hsid, pos in A['R']:
        t = teams[tid]
        pp = parse_player(hs_people.get(hsid, ''))
        if STAFF_RE.search(hs_people.get(hsid, '')) or (
                not num and f"{pp['first']} {pp['last']}".lower() in staff_names):
            staff.append((t, hs_people[hsid], '')); continue
        member(resolve(hsid), t, num, pos)
    for tid, name, role in A['C']:
        t = teams[tid]
        m = re.search(r'@(\d+)$', name)
        if m and not STAFF_RE.search(name[:m.start()]):  # 2014-16 roster format: player
            member(resolve(m.group(1)), t, role, '')
        else:
            staff.append((t, name, role))

    # Skater stat lines for goalies duplicate their goalie lines; keep both
    # (the archive lists goalies in both tables) but drop the skater copy
    # when it has no points and the player has a goalie line.
    goalie_keys = {(r[0], r[1], r[2], r[3]) for r in stat_lines if r[12] != ''} | set(goalie_real)
    stat_lines = [r for r in stat_lines
                  if not (r[12] == '' and (r[0], r[1], r[2], r[3]) in goalie_keys and r[7] == '0')]
    # A goalie's skater copy that kept points gets the corrected games too.
    for r in stat_lines:
        k = (r[0], r[1], r[2], r[3])
        if r[12] == '' and k in goalie_real and goalie_real[k] != '0':
            r[4] = goalie_real[k]

    # Prefer the most common proper spelling for new players
    for key, c in seen_spellings.items():
        row = by_key[key]
        if row[col['id']] in new_ids:
            first, last = c.most_common(1)[0][0]
            row[col['first_name']], row[col['last_name']] = first, last

    # Usual position for new players
    pos_by_player = defaultdict(Counter)
    for (pid, _, _), m in members.items():
        pos_by_player[pid].update(m['pos'])
    def usual_position(c):
        skater = c['F'] + c['D'] + c['S']
        if c['G'] > skater:
            return 'G'
        if c['F'] or c['D']:
            return 'F' if c['F'] >= c['D'] else 'D'
        return 'P'

    for row in p_rows:
        if not row[col['position']] and pos_by_player.get(row[col['id']]):
            row[col['position']] = usual_position(pos_by_player[row[col['id']]])

    # ── Roster ──
    r_header, r_rows = read_csv('roster.csv')
    rc = {h: i for i, h in enumerate(r_header)}
    existing = {(r[0], r[1], r[2]): r for r in r_rows}
    added_roster = 0
    for (pid, season, team), m in sorted(members.items(), key=lambda kv: (kv[0][1], kv[0][2], int(kv[0][0]))):
        pos = m['pos'].most_common(1)[0][0] if m['pos'] else ''
        if pos == 'S':
            pos = 'P'
        r = existing.get((pid, season, team))
        if r:
            r += [''] * (len(r_header) - len(r))
            if not r[rc['jersey_number']] and m['number']:
                r[rc['jersey_number']] = m['number']
            continue
        p = next(x for x in p_rows if x[col['id']] == pid)
        row = [''] * len(r_header)
        row[rc['player_id']], row[rc['season']], row[rc['team']] = pid, season, team
        row[rc['jersey_number']] = m['number']
        if pos and pos != p[col['position']]:
            row[rc['position']] = pos
        r_rows.append(row)
        added_roster += 1

    # ── Seasons ──
    s_header, s_rows = read_csv('seasons.csv')
    if 'league_season_id' not in s_header:
        s_header.append('league_season_id')
    sc = {h: i for i, h in enumerate(s_header)}
    s_by_id = {}
    for r in s_rows:
        r += [''] * (len(s_header) - len(r))
        s_by_id[r[0]] = r
    first_game = {}
    for tid, gid, date, *_ in A['M']:
        s = teams[tid]['season']
        first_game[s] = min(first_game.get(s, date), date)
    for t in teams.values():
        r = s_by_id.get(t['season'])
        if r is None:
            r = [''] * len(s_header)
            r[sc['id']], r[sc['name']], r[sc['active']] = t['season'], t['season_name'], 'FALSE'
            s_rows.append(r)
            s_by_id[t['season']] = r
            report['new_seasons'].append(t['season'])
        r[sc['league_name']], r[sc['league_short']], r[sc['league_id']] = LEAGUES[t['league']]
        r[sc['league_season_id']] = str(t['archive_season'])
        if t['team'] == 'varsity':
            r[sc['division']] = t['division']
            r[sc['varsity_team_id']] = t['tid']
        else:
            r[sc['jv_division']] = t['division']
            r[sc['jv_team_id']] = t['tid']
    # Chronological sort order by first game (1997 stays first; seasons with no
    # games on record go last, in their current order).
    rest = sorted((r for r in s_rows if r[0] != '1997'),
                  key=lambda r: (first_game.get(r[0], '9999'), int(r[sc['sort_order']] or 0)))
    for i, r in enumerate(rest, start=1):
        r[sc['sort_order']] = str(i * 10)
    s_rows.sort(key=lambda r: int(r[sc['sort_order']] or 0))

    # ── Games ──
    g_header = ['season', 'team', 'league_game_id', 'date', 'time', 'game_type', 'home_away',
                'opponent', 'opponent_team_id', 'goals_for', 'goals_against', 'result',
                'overtime', 'shootout', 'status', 'facility']
    g_rows = []
    for tid, gid, date, time, gt, oid, ha, gf, ga, status, ot, so, fac in A['M']:
        t = teams[tid]
        if status in ('Cancelled', 'Postponed'):
            gf = ga = ''
        # A forfeit's score doesn't say who was awarded the game (the league's
        # standings do), so forfeits keep their status and get no result.
        played = gf != '' and ga != '' and status != 'Forfeit'
        result = ''
        if played:
            gf_i, ga_i = int(gf), int(ga)
            result = 'W' if gf_i > ga_i else 'L' if gf_i < ga_i else 'T'
        g_rows.append([t['season'], t['team'], gid, date, time,
                       {'R': 'regular', 'P': 'playoffs'}.get(gt, 'other'), 'home' if ha == 'H' else 'away',
                       opponents[oid], oid, gf, ga, result, 'TRUE' if ot else '', 'TRUE' if so else '',
                       status, facilities.get(int(fac), '') if fac else ''])
    g_rows.sort(key=lambda r: (r[3], r[4], r[1]))

    # ── Standings ──
    st_header = ['season', 'team', 'league_team_id', 'team_name', 'division', 'rank', 'teams',
                 'gp', 'reg_wins', 'ot_wins', 'so_wins', 'losses', 'ot_losses', 'points',
                 'goals_for', 'goals_against', 'pim']
    st_rows = []
    for tid, gt, nteams, rk, gp, rw, otw, sow, l, otl, pts, gf, ga, pim in A['W']:
        if gt == 'P':
            continue
        t = teams[tid]
        st_rows.append([t['season'], t['team'], tid, t['name'], t['division'], rk, nteams, gp, rw, otw,
                        sow, l, otl, pts, gf, ga, ms_to_min(pim)])
    season_order = {r[0]: int(r[sc['sort_order']]) for r in s_rows}
    st_rows.sort(key=lambda r: (season_order.get(r[0], 0), r[1]))

    # ── Stats ──
    stats_header = ['player_id', 'season', 'team', 'game_type', 'gp', 'g', 'a', 'pts', 'pim', 'ppg', 'shg',
                    'gwg', 'w', 'l', 't', 'otl', 'sa', 'ga', 'sv', 'so', 'mp']
    stat_lines.sort(key=lambda r: (season_order.get(r[1], 0), r[2], r[3], -int(r[7] or 0), int(r[0])))

    # ── Coaches ──
    c_header, c_rows = read_csv('coaches.csv')
    cc = {h: i for i, h in enumerate(c_header)}
    for r in c_rows:
        r += [''] * (len(c_header) - len(r))
    c_by_key = {f"{r[cc['first_name']]} {r[cc['last_name']]}".strip().lower(): r for r in c_rows}
    next_cid = max(int(r[0]) for r in c_rows) + 1
    cs_header, cs_rows = read_csv('coaching-staff.csv')
    cs_keys = {(r[0], r[1], r[2]) for r in cs_rows}
    for t, raw, role in staff:
        full, key, role = parse_staff(raw, role)
        r = c_by_key.get(key)
        if r is None:
            first, _, last = (full if key == full.lower() else key.title()).partition(' ')
            r = [''] * len(c_header)
            r[cc['id']], r[cc['first_name']], r[cc['last_name']], r[cc['listed']] = str(next_cid), first, last, 'TRUE'
            next_cid += 1
            c_rows.append(r)
            c_by_key[key] = r
            report['new_coaches'].append(f'{first} {last}')
        note = COACH_NOTES.get(key)
        if note and note not in r[cc['notes']]:
            r[cc['notes']] = (r[cc['notes']] + '; ' if r[cc['notes']] else '') + note
        k = (r[0], t['season'], t['team'])
        if k not in cs_keys:
            cs_keys.add(k)
            cs_rows.append([r[0], t['season'], t['team'], role])
    cs_rows.sort(key=lambda r: (season_order.get(r[1], 0), r[2], r[3] != 'Head Coach', int(r[0])))

    # ── Report ──
    print(f"teams: {len(teams)}  games: {len(g_rows)}  standings: {len(st_rows)}  stat lines: {len(stat_lines)}")
    print(f"players: {len(p_rows)} total, {len(report['new_players'])} new; roster rows added: {added_roster}")
    print(f"seasons added: {len(report['new_seasons'])}; coaches added: {report['new_coaches']}")
    for line in report['goalie_gp']:
        print('goalie GP from game sheets:', line)
    if report['unlinked_stats']:
        print('stat lines with no player link:', report['unlinked_stats'])

    if args.apply:
        write_csv('players.csv', p_header, p_rows)
        write_csv('roster.csv', r_header, r_rows)
        write_csv('seasons.csv', s_header, s_rows)
        write_csv('stats.csv', stats_header, stat_lines)
        write_csv('games.csv', g_header, g_rows)
        write_csv('standings.csv', st_header, st_rows)
        write_csv('coaches.csv', c_header, c_rows)
        write_csv('coaching-staff.csv', cs_header, cs_rows)
        print('written.')


if __name__ == '__main__':
    main()
