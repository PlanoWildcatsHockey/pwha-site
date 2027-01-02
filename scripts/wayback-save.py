#!/usr/bin/env python3
"""Ask the Internet Archive's Wayback Machine to capture the site.

Run weekly by .github/workflows/wayback.yml. The archive stopped capturing
planowildcatshockey.com on its own after June 2026 (the old site's pages went
away and nothing led its crawler to the new ones), so we ask it directly.

Each run saves the main pages, plus every sitemap page changed in the last
DAYS days (all of them with --all).

With IA_ACCESS_KEY and IA_SECRET_KEY set (free keys from
https://archive.org/account/s3.php), it uses the Save Page Now API, which
allows more captures and also saves each page's images and stylesheets.
Without keys it uses the plain /save/ address, which works but is slower and
rate-limited.
"""
import datetime as dt
import os
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

SITE = os.environ.get("SITE_URL", "https://www.planowildcatshockey.com").rstrip("/")
DAYS = int(os.environ.get("DAYS", "8"))
CORE = ["/", "/news/", "/schedule/", "/teams/", "/teams/varsity/",
        "/teams/junior-varsity/", "/players/", "/coaches/", "/history/",
        "/history/seasons/", "/history/alumni/", "/history/championships/",
        "/history/leaders/", "/about/", "/about/officers/", "/sponsors/",
        "/support/", "/join/"]
UA = "PlanoWildcatsHockey-archiver/1.0 (+https://www.planowildcatshockey.com)"
KEY, SECRET = os.environ.get("IA_ACCESS_KEY"), os.environ.get("IA_SECRET_KEY")


def sitemap_urls(all_pages):
    with urllib.request.urlopen(urllib.request.Request(f"{SITE}/sitemap.xml", headers={"User-Agent": UA}), timeout=60) as r:
        root = ET.fromstring(r.read())
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=DAYS)
    out = []
    for u in root.findall("s:url", ns):
        loc = u.findtext("s:loc", namespaces=ns)
        mod = u.findtext("s:lastmod", namespaces=ns)
        if not loc:
            continue
        if all_pages:
            out.append(loc)
            continue
        try:
            if mod and dt.datetime.fromisoformat(mod.replace("Z", "+00:00")) >= cutoff:
                out.append(loc)
        except ValueError:
            pass
    return out


def save(url):
    if KEY and SECRET:
        data = urllib.parse.urlencode({"url": url, "skip_first_archive": "1", "if_not_archived_within": "3d"}).encode()
        req = urllib.request.Request("https://web.archive.org/save", data=data, headers={
            "Accept": "application/json", "Authorization": f"LOW {KEY}:{SECRET}", "User-Agent": UA})
    else:
        req = urllib.request.Request(f"https://web.archive.org/save/{url}", headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.status
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 520, 523) and attempt < 2:
                time.sleep(60 * (attempt + 1))
                continue
            return e.code
        except Exception as e:  # timeouts: the capture usually still happens
            print(f"  {type(e).__name__}: {e}")
            return None


def main():
    all_pages = "--all" in sys.argv
    urls = [SITE + p for p in CORE]
    try:
        urls += sitemap_urls(all_pages)
    except Exception as e:
        print(f"Couldn't read the sitemap ({e}); saving the main pages only.")
    urls = list(dict.fromkeys(urls))
    pause = 6 if KEY else 15
    print(f"Saving {len(urls)} pages ({'API keys' if KEY else 'no keys'}).")
    failures = 0
    for i, url in enumerate(urls, 1):
        status = save(url)
        print(f"[{i}/{len(urls)}] {status} {url}")
        if status not in (200, None):
            failures += 1
        time.sleep(pause)
    # Don't fail the run for a few archive hiccups; do if nothing worked.
    if failures == len(urls):
        sys.exit(1)


if __name__ == "__main__":
    main()
