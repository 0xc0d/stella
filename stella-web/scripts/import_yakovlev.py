#!/usr/bin/env python3
"""Scrape Yakovlev Archive documents and insert into stella.db with translated titles."""
import re
import sys
import time
import sqlite3
import urllib.request
import urllib.parse
from html.parser import HTMLParser

DB_PATH = sys.argv[1] if len(sys.argv) > 1 else "stella.db"
BASE = "https://www.alexanderyakovlev.org"
SITE_ID = None

# Collections with actual /fond/issues-doc/ document links
COLLECTIONS = [
    "/fond/issues/62106",   # Stalin and Cosmopolitanism (propaganda)
    "/fond/issues/62056",   # Lubyanka: Stalin and NKVD Security
    "/fond/issues/62057",   # Lubyanka: Stalin and NKVD-NKGB-SMERSH 1939-1946
    "/fond/issues/62154",   # Germans in Russian History 1652-1917
    "/fond/issues/62181",   # Soviet-American Relations 1949-1952
]

def fetch(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception as e:
        print(f"  FAIL {url}: {e}")
        return ""

def extract_doc_links(html):
    return list(set(re.findall(r'/fond/issues-doc/(\d+)', html)))

class DocParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_content = False
        self.in_title = False
        self.text_parts = []
        self.title = ""
        self.depth = 0

    def handle_starttag(self, tag, attrs):
        attrs_dict = dict(attrs)
        cls = attrs_dict.get("class", "")
        if "DocumentContentDiv" in cls:
            self.in_content = True
            self.depth = 0
        if tag == "title":
            self.in_title = True
        if self.in_content:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if self.in_content:
            self.depth -= 1
            if tag in ("p", "div", "br"):
                self.text_parts.append("\n")

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_content:
            self.text_parts.append(data)

def scrape_doc(doc_id):
    url = f"{BASE}/fond/issues-doc/{doc_id}"
    html = fetch(url)
    if not html:
        return None

    parser = DocParser()
    parser.feed(html)

    title = parser.title.replace("Архив Александра Н. Яковлева -", "").strip()
    text = "".join(parser.text_parts).strip()
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)

    if not title and text:
        title = text.split("\n")[0][:120]

    if len(text) < 50:
        return None

    # Extract year from text
    years = re.findall(r'\b(19\d{2}|20[012]\d)\b', text[:500])
    date = f"{years[0]}-01-01" if years else "1950-01-01"

    return {
        "title": title,
        "url": url,
        "text": text,
        "date": date,
    }

def translate_title(title):
    """Use Google Translate web to translate Russian title to English."""
    try:
        encoded = urllib.parse.quote(title[:200])
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=ru&tl=en&dt=t&q={encoded}"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            import json
            data = json.loads(resp.read())
            return "".join(part[0] for part in data[0] if part[0])
    except Exception as e:
        print(f"  translate fail: {e}")
        return ""

def main():
    db = sqlite3.connect(DB_PATH)

    # Get site ID
    row = db.execute("SELECT id FROM sites WHERE slug = 'alexanderyakovlev_org'").fetchone()
    if not row:
        print("ERROR: Yakovlev site not found in DB")
        return
    site_id = row[0]

    total_new = 0

    for collection_path in COLLECTIONS:
        print(f"\n=== Collection: {collection_path} ===")
        html = fetch(BASE + collection_path)
        if not html:
            continue

        doc_ids = extract_doc_links(html)
        print(f"  Found {len(doc_ids)} documents")

        for doc_id in doc_ids:
            # Check if already exists
            norm = f"https://alexanderyakovlev.org/fond/issues-doc/{doc_id}"
            exists = db.execute("SELECT id FROM posts WHERE norm_url = ?", (norm,)).fetchone()
            if exists:
                continue

            doc = scrape_doc(doc_id)
            if not doc:
                continue

            # Translate title
            title_en = translate_title(doc["title"])
            time.sleep(0.3)

            db.execute(
                """INSERT OR IGNORE INTO posts
                   (site_id, title, title_translated, url, norm_url, date, text, language, is_read, is_bookmarked)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 'ru', 0, 0)""",
                (site_id, doc["title"], title_en, doc["url"], norm, doc["date"], doc["text"])
            )

            # Also insert into FTS
            last_id = db.execute("SELECT last_insert_rowid()").fetchone()[0]
            if last_id:
                db.execute(
                    "INSERT INTO posts_fts(rowid, title, title_translated, text, text_translated) VALUES (?, ?, ?, ?, ?)",
                    (last_id, doc["title"], title_en, doc["text"], "")
                )

            total_new += 1
            print(f"  + [{doc['date']}] {title_en or doc['title'][:60]}")

            time.sleep(0.5)

        db.commit()

    print(f"\n=== Done: {total_new} new documents imported ===")
    db.close()

if __name__ == "__main__":
    main()
