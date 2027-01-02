#!/usr/bin/env python3
"""Second pass for files the first media run couldn't find.

Reads wayback-media/files.tsv (checked out from the wayback-media branch) and,
for each file marked missing, asks the archive which versions of it were
actually captured, then saves the biggest one:

- Hostinger images were served through Cloudflare resizing
  (assets.zyrosite.com/cdn-cgi/image/<options>/<site>/<file>); the archive
  has those resized copies, not the originals. One prefix query lists them.
- Weebly photos: the gallery linked both <id>.jpg and <id>_orig.jpg; try both.
- Everything else: an exact lookup with any scheme or www.

Saved files go next to the others under wayback-media/<era>/, and
files.tsv is updated in place.
"""
import csv
import json
import os
import re
import time
import urllib.parse
import urllib.request

OUT = "wayback-media"
UA = "PlanoWildcatsHockey-archive-recovery/1.0"
CDX = "https://web.archive.org/cdx/search/cdx"


def get(url, timeout=45, tries=2):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read(), r.headers.get("content-type", "")
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504) and i < tries - 1:
                time.sleep(10)
                continue
            return e.code, b"", ""
        except Exception:
            if i < tries - 1:
                time.sleep(5)
                continue
            return None, b"", ""


def captures(url, match="exact"):
    q = {"url": url, "matchType": match, "output": "json", "fl": "original,timestamp,length",
         "filter": "statuscode:200", "limit": "5000"}
    st, body, _ = get(CDX + "?" + urllib.parse.urlencode(q), timeout=60)
    if st != 200:
        return []
    try:
        data = json.loads(body or b"[]")
    except ValueError:
        return []
    return [dict(zip(data[0], r)) for r in data[1:]] if data else []


def width(u):
    m = re.search(r"[,/]w=(\d+)", u)
    return int(m.group(1)) if m else 0


def main():
    path = os.path.join(OUT, "files.tsv")
    with open(path) as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    missing = [r for r in rows if r["result"] == "missing"]
    print(f"{len(missing)} missing files to retry", flush=True)

    zyro = {}
    if any("zyrosite" in r["url"] for r in missing):
        for c in captures("assets.zyrosite.com/cdn-cgi/image/", "prefix"):
            name = c["original"].rsplit("/", 1)[-1].split("?")[0]
            if width(c["original"]) >= width(zyro.get(name, {}).get("original", "")):
                zyro[name] = c
        print(f"  Hostinger: {len(zyro)} resized files in the archive", flush=True)

    fixed = 0
    for r in missing:
        u = r["url"]
        cands = []
        if "zyrosite" in u:
            name = u.rsplit("/", 1)[-1]
            if name in zyro:
                cands = [zyro[name]]
        else:
            variants = [u]
            if "_orig." in u:
                variants.append(u.replace("_orig.", "."))
            for v in variants:
                bare = re.sub(r"^https?://(www\.)?", "", v).replace(":80/", "/")
                cands += captures(bare)
                if cands:
                    break
                time.sleep(1)
        cands.sort(key=lambda c: int(c.get("length") or 0), reverse=True)
        for c in cands[:3]:
            st, body, ct = get(f"https://web.archive.org/web/{c['timestamp']}im_/{c['original']}")
            if st == 200 and body and "html" not in ct:
                p = urllib.parse.urlparse(u)
                rel = (p.netloc.replace("www.", "") + urllib.parse.unquote(p.path)).strip("/")
                rel = re.sub(r"[^A-Za-z0-9._/\-]+", "_", rel)
                dest = os.path.join(OUT, r["era"], rel)
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                with open(dest, "wb") as f:
                    f.write(body)
                r.update(result="archive-retry", bytes=str(len(body)), saved_as=os.path.relpath(dest, OUT))
                fixed += 1
                print(f"  saved {rel} ({len(body)//1024} KB)", flush=True)
                break
        else:
            print(f"  still missing {u}", flush=True)
        time.sleep(1.5)

    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=rows[0].keys(), delimiter="\t", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"Recovered {fixed} of {len(missing)}.")


if __name__ == "__main__":
    main()
