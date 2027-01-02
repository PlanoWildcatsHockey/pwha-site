#!/usr/bin/env python3
"""Save the text of every archived page of the club's old websites.

Reads wayback-media/pages.tsv (the page addresses the archive's index
listed) and saves each page's readable text to wayback-media/pages/, plus
youtube.tsv with every YouTube video the pages link or embed. Skips
calendar/day pages and other near-duplicates. Run by
.github/workflows/wayback-pages.yml.
"""
import csv
import html
import os
import re
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser

OUT = "wayback-media"
UA = "PlanoWildcatsHockey-archive-recovery/1.0"
SKIP = re.compile(r"schedule/day|calendar|\.css|\.js|login|sign_in|message/show_sms|print=|format=|"
                  r"photo_gallery/show/\d+#|/users/|tags=|news_aggregator", re.I)
YT = re.compile(r"(?:youtube(?:-nocookie)?\.com/(?:watch\?v=|embed/|v/)|youtu\.be/)([\w-]{11})")


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.out, self.skip, self.title = [], 0, ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "noscript", "svg"):
            self.skip += 1
        if tag == "title":
            self._in_title = True
        if tag in ("br", "p", "div", "li", "tr", "h1", "h2", "h3", "h4", "td"):
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg") and self.skip:
            self.skip -= 1
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        elif not self.skip:
            self.out.append(data)

    def text(self):
        t = html.unescape("".join(self.out))
        lines = [re.sub(r"[ \t\xa0]+", " ", l).strip() for l in t.splitlines()]
        return "\n".join(l for l in lines if l)


def get(url, timeout=45):
    for i in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504) and i == 0:
                time.sleep(15)
                continue
            return e.code, ""
        except Exception:
            if i == 0:
                time.sleep(5)
                continue
            return None, ""


def slug(u):
    p = urllib.parse.urlparse(u)
    s = (p.netloc.replace("www.", "") + p.path + ("_" + p.query if p.query else ""))
    return re.sub(r"[^A-Za-z0-9.\-]+", "_", s).strip("_")[:150]


def main():
    with open(os.path.join(OUT, "pages.tsv")) as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    seen, todo = set(), []
    for r in rows:
        u = r["url"]
        key = re.sub(r"^https?://(www\.)?", "", u).replace(":80/", "/").rstrip("/")
        if SKIP.search(u) or key in seen:
            continue
        seen.add(key)
        todo.append((r["first_capture"], u))
    os.makedirs(os.path.join(OUT, "pages"), exist_ok=True)
    yt, saved = [], 0
    start = time.time()
    print(f"{len(todo)} pages", flush=True)
    for i, (ts, u) in enumerate(todo, 1):
        if time.time() - start > 70 * 60:
            print("Time budget used up.", flush=True)
            break
        # Newest capture of each page ("2" = nearest to year 2999).
        st, body = get(f"https://web.archive.org/web/2id_/{u}")
        if st != 200 or not body:
            print(f"[{i}] {st} {u}", flush=True)
            continue
        p = Text()
        try:
            p.feed(body)
        except Exception:
            pass
        txt = p.text()
        with open(os.path.join(OUT, "pages", slug(u) + ".txt"), "w") as f:
            f.write(f"URL: {u}\nTitle: {p.title.strip()}\n\n{txt}\n")
        for vid in sorted(set(YT.findall(body))):
            yt.append((vid, u))
        saved += 1
        print(f"[{i}] ok {len(txt)} chars {u}", flush=True)
        time.sleep(1.5)
    with open(os.path.join(OUT, "youtube.tsv"), "w") as f:
        f.write("video_id\turl\tfound_on\n")
        for vid, u in yt:
            f.write(f"{vid}\thttps://www.youtube.com/watch?v={vid}\t{u}\n")
    print(f"Saved {saved} pages, {len(set(v for v, _ in yt))} YouTube videos.")


if __name__ == "__main__":
    main()
