#!/usr/bin/env python3
"""Import additional Yakovlev docs from censorship/culture/art/theater categories."""
import sys
import re
import time
import json
import sqlite3
import urllib.request
import urllib.parse
from html.parser import HTMLParser

DB_PATH = sys.argv[1] if len(sys.argv) > 1 else "stella.db"
BASE = "https://www.alexanderyakovlev.org"
MIN_TEXT_LENGTH = 500

FOOTER_RE = re.compile(
    r'\n*Назад\s*\n*©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$',
    re.DOTALL
)

DOC_IDS = [
    '1014047', '1014076', '1014082', '1014118', '1014123', '1014133',
    '1014138', '1014142', '1014146', '1014150', '1014151', '1014153',
    '1014166', '1014169', '1014171', '1014176', '1014286', '1014309',
    '1014339', '1014343', '1014358', '1014369', '1014374', '1014391',
    '1014503', '1014530', '1014533', '1014540', '1014546', '1014941',
    '1014945', '1014947', '1014982', '1015015', '1015054', '1015115',
    '1015137', '1015139', '1015145', '1015621', '1015646', '1015679',
    '1015811', '1015912', '1015959', '1015977', '1016100', '1016208',
    '1016259', '1020338', '1020449',
]


class DocParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_content = False
        self.in_title = False
        self.text_parts = []
        self.title = ""

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get("class", "")
        if "DocumentContentDiv" in cls:
            self.in_content = True
        if tag == "title":
            self.in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if self.in_content and tag in ("p", "div", "br"):
            self.text_parts.append("\n")

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_content:
            self.text_parts.append(data)


def fetch(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception as e:
        return ""


def clean_text(text):
    text = FOOTER_RE.sub("", text)
    text = re.sub(r'\n*Назад\s*$', '', text)
    text = re.sub(r'©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$', '', text, flags=re.DOTALL)
    lines = text.split("\n")
    paragraphs = []
    current = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current:
                paragraphs.append(" ".join(current))
                current = []
        else:
            current.append(stripped)
    if current:
        paragraphs.append(" ".join(current))
    return "\n\n".join(paragraphs).strip()


def translate_text(text, chunk_size=4500):
    if not text:
        return ""

    def translate_chunk(t):
        for attempt in range(5):
            try:
                url = "https://translate.googleapis.com/translate_a/single"
                params = urllib.parse.urlencode({
                    "client": "gtx", "sl": "ru", "tl": "en", "dt": "t", "q": t
                }).encode("utf-8")
                req = urllib.request.Request(url, data=params, headers={
                    "User-Agent": "Mozilla/5.0",
                    "Content-Type": "application/x-www-form-urlencoded",
                })
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = json.loads(resp.read())
                    result = "".join(part[0] for part in data[0] if part[0])
                    if result:
                        return result
            except:
                pass
            time.sleep(2 * (attempt + 1))
        return None

    if len(text) <= chunk_size:
        return translate_chunk(text) or ""

    paragraphs = text.split("\n\n")
    chunks = []
    current = ""
    for para in paragraphs:
        candidate = (current + "\n\n" + para) if current else para
        if len(candidate) > chunk_size and current:
            chunks.append(current)
            current = para
        else:
            current = candidate
    if current:
        chunks.append(current)

    translated = []
    for chunk in chunks:
        result = translate_chunk(chunk)
        if result is None:
            return ""
        translated.append(result)
        time.sleep(1.5)

    return "\n\n".join(translated)


def main():
    db = sqlite3.connect(DB_PATH)

    row = db.execute("SELECT id FROM sites WHERE slug = 'alexanderyakovlev_org'").fetchone()
    if not row:
        print("ERROR: site not found")
        return
    site_id = row[0]

    existing_urls = set()
    for r in db.execute("SELECT norm_url FROM posts WHERE site_id = ?", (site_id,)):
        existing_urls.add(r[0])

    imported = 0
    skipped_short = 0
    skipped_existing = 0
    failed = 0

    for i, doc_id in enumerate(DOC_IDS):
        norm = f"https://alexanderyakovlev.org/fond/issues-doc/{doc_id}"
        if norm in existing_urls:
            skipped_existing += 1
            continue

        print(f"\n[{i+1}/{len(DOC_IDS)}] Scraping {doc_id}...", end="", flush=True)
        url = f"{BASE}/fond/issues-doc/{doc_id}"
        html = fetch(url)
        if not html:
            print(" fetch failed", flush=True)
            failed += 1
            continue

        # Parse
        parser = DocParser()
        parser.feed(html)
        title = parser.title.replace("Архив Александра Н. Яковлева -", "").strip()
        text = "".join(parser.text_parts).strip()
        text = clean_text(text)

        if len(text) < MIN_TEXT_LENGTH:
            print(f" too short ({len(text)} chars)", flush=True)
            skipped_short += 1
            continue

        # Get date from HTML
        dates = re.findall(r'(\d{2})\.(\d{2})\.(\d{4})', html)
        if dates:
            d, m, y = dates[0]
            date = f"{y}-{m}-{d}"
        else:
            years = re.findall(r'\b(19\d{2}|20[012]\d)\b', text[:500])
            date = f"{years[0]}-01-01" if years else "1950-01-01"

        # Translate title
        title_en = translate_text(title[:200]) or title
        time.sleep(0.5)

        # Translate text
        print(f" translating ({len(text)} chars)...", end="", flush=True)
        text_en = translate_text(text)
        time.sleep(0.5)

        # Insert
        db.execute(
            """INSERT OR IGNORE INTO posts
               (site_id, title, title_translated, url, norm_url, date, text, text_translated, language, is_read, is_bookmarked)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ru', 0, 0)""",
            (site_id, title, title_en, url, norm, date, text, text_en)
        )
        db.commit()
        imported += 1
        print(f" OK [{date}] {title_en[:60]}", flush=True)
        time.sleep(1.0)

    print(f"\nRebuilding FTS index...", flush=True)
    db.execute("INSERT INTO posts_fts(posts_fts) VALUES('rebuild')")
    db.commit()

    print(f"\nDone: {imported} imported, {skipped_short} too short, {skipped_existing} existing, {failed} failed", flush=True)
    db.close()


if __name__ == "__main__":
    main()
