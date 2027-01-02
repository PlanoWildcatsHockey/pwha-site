#!/usr/bin/env python3
"""Download the photos, flyers and documents from the club's old websites.

Run by .github/workflows/wayback-media.yml (GitHub's runners can reach the
archive; Claude's workspace can't). Writes everything to wayback-media/ and
uploads it as a workflow artifact.

1. Asks the Wayback Machine's index (CDX) for every archived image, PDF and
   Office file under planowildcatshockey.com and the old eTeamz site, and for
   every archived page address (saved as pages.tsv, for reference).
2. Adds the files the page crawl found (sources/wayback/media-manifest.tsv),
   which includes images hosted on SportsEngine and Hostinger CDNs.
3. Downloads each one: from its original host if it's still up, otherwise
   from the archive's raw copy (web.archive.org/web/<time>im_/<url>).

Output: wayback-media/<era>/<host>/<path> plus files.tsv listing the source,
size and where each file came from.
"""
import csv
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

OUT = "wayback-media"
UA = "PlanoWildcatsHockey-archive-recovery/1.0"
CDX = "https://web.archive.org/cdx/search/cdx"
MEDIA_RE = re.compile(r"\.(jpe?g|png|gif|webp|bmp|tiff?|pdf|docx?|pptx?|xlsx?|eps|mp4|mov)$", re.I)


START = time.time()
BUDGET = int(os.environ.get("BUDGET_MINUTES", "100")) * 60  # stop downloading after this


def get(url, timeout=45, tries=2):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read(), r.headers.get("content-type", "")
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and i < tries - 1:
                time.sleep(10)
                continue
            return e.code, b"", ""
        except Exception:
            if i < tries - 1:
                time.sleep(5)
                continue
            return None, b"", ""


def cdx(params):
    """Page through a CDX query with resume keys; returns rows."""
    rows, resume = [], None
    while True:
        q = dict(params, output="json", showResumeKey="true", limit="2000")
        if resume:
            q["resumeKey"] = resume
        # The archive's index is slow on whole-site queries; give up fast
        # rather than hold up the downloads.
        st, body, _ = get(CDX + "?" + urllib.parse.urlencode(q), timeout=30, tries=1)
        if st != 200 or not body:
            print(f"  CDX {params.get('url')}: status {st}", flush=True)
            break
        try:
            data = json.loads(body or b"[]")
        except ValueError:
            print(f"  CDX {params.get('url')}: not JSON (archive busy)", flush=True)
            break
        if not data:
            break
        head, resume = data[0], None
        for r in data[1:]:
            if len(r) == 1:  # resume key row
                resume = r[0]
            elif r:
                rows.append(dict(zip(head, r)))
        if not resume:
            break
        time.sleep(3)
    return rows


def era_of(ts, host):
    y = int(ts[:4]) if ts else 0
    if "eteamz" in host:
        return "2004-2009-eteamz"
    if "zyrosite" in host:
        return "2024-2026-hostinger"
    if "sportngin" in host or "ngin.com" in host:
        return "2018-2024-sportsengine"
    if "/uploads/" in host or y and y < 2018:
        return "2013-2017-weebly"
    if y >= 2024:
        return "2024-2026-hostinger"
    return "2018-2024-sportsengine"


def write_log(log):
    with open(os.path.join(OUT, "files.tsv"), "w") as f:
        f.write("url\tera\tfound_on\tresult\tbytes\tsaved_as\n")
        for row in log:
            f.write("\t".join(str(x) for x in row) + "\n")


def main():
    os.makedirs(OUT, exist_ok=True)
    want = {}  # url -> (ts, era, found_on)

    print("Listing archived files…", flush=True)
    pages = []
    for target in ["planowildcatshockey.com/*", "eteamz.com/planowildcatshockeyassoc/*",
                   "eteamz.active.com/planowildcatshockeyassoc/*"]:
        rows = cdx({"url": target, "fl": "original,timestamp,mimetype,statuscode",
                    "collapse": "urlkey", "filter": "statuscode:200"})
        print(f"  {target}: {len(rows)} addresses", flush=True)
        for r in rows:
            u, mt = r["original"], r.get("mimetype", "")
            if mt.startswith("image/") or "pdf" in mt or "officedocument" in mt or "msword" in mt \
                    or "powerpoint" in mt or MEDIA_RE.search(urllib.parse.urlparse(u).path):
                host = urllib.parse.urlparse(u).netloc + urllib.parse.urlparse(u).path
                want.setdefault(u, (r["timestamp"], era_of(r["timestamp"], host), ""))
            elif "html" in mt:
                pages.append((r["timestamp"], u))
        time.sleep(5)
    with open(os.path.join(OUT, "pages.tsv"), "w") as f:
        f.write("first_capture\turl\n")
        for ts, u in sorted(set(pages), key=lambda x: x[1]):
            f.write(f"{ts}\t{u}\n")

    manifest = "sources/wayback/media-manifest.tsv"
    if os.path.exists(manifest):
        with open(manifest) as f:
            for r in csv.DictReader(f, delimiter="\t"):
                u = r["url"]
                host = urllib.parse.urlparse(u).netloc + urllib.parse.urlparse(u).path
                want.setdefault(u, (r["capture"], era_of(r["capture"], host), r["found_on"]))

    # Files the crawl found come first; index-only extras after.
    order = sorted(want.items(), key=lambda kv: (kv[1][2] == "", kv[0]))
    print(f"Downloading {len(order)} files…", flush=True)
    seen_hash, log = {}, []
    for i, (u, (ts, era, found)) in enumerate(order, 1):
        if time.time() - START > BUDGET:
            print("Time budget used up; stopping here.", flush=True)
            break
        if i % 25 == 0:
            write_log(log)
        p = urllib.parse.urlparse(u)
        rel = (p.netloc.replace("www.", "") + urllib.parse.unquote(p.path)).strip("/")
        rel = re.sub(r"[^A-Za-z0-9._/\-]+", "_", rel) or "file"
        dest = os.path.join(OUT, era, rel)
        source, body = "", b""
        if "zyrosite" in p.netloc or "sportngin" in p.netloc or "ngin.com" in p.netloc:
            st, body, ct = get(u, tries=2)
            source = "live" if st == 200 and body and "html" not in ct else ""
        if not source:
            st, body, ct = get(f"https://web.archive.org/web/{ts or '2'}im_/{u}")
            source = "archive" if st == 200 and body and "html" not in ct else ""
        if not source:
            log.append((u, era, found, "missing", 0, ""))
            print(f"[{i}/{len(want)}] missing {u}", flush=True)
            time.sleep(1)
            continue
        h = hashlib.sha1(body).hexdigest()
        if h in seen_hash:
            log.append((u, era, found, "duplicate", len(body), seen_hash[h]))
            continue
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(body)
        seen_hash[h] = os.path.relpath(dest, OUT)
        log.append((u, era, found, source, len(body), os.path.relpath(dest, OUT)))
        print(f"[{i}/{len(want)}] {source} {len(body)//1024} KB {rel}", flush=True)
        time.sleep(1.5)

    write_log(log)
    got = sum(1 for r in log if r[3] in ("live", "archive"))
    print(f"Saved {got} files; {sum(1 for r in log if r[3]=='missing')} missing.")
    if not got:
        sys.exit(1)


if __name__ == "__main__":
    main()
