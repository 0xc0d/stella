#!/usr/bin/env python3
"""Fix Yakovlev dates: re-scrape pages for exact dates, and check for more docs."""
import sys
import re
import sqlite3
import urllib.request
from html.parser import HTMLParser

DB_PATH = sys.argv[1] if len(sys.argv) > 1 else "stella.db"

RUSSIAN_MONTHS = {
    "января": 1, "февраля": 2, "марта": 3, "апреля": 4,
    "мая": 5, "июня": 6, "июля": 7, "августа": 8,
    "сентября": 9, "октября": 10, "ноября": 11, "декабря": 12,
}

DATE_PATTERNS = [
    # "22 марта 1946 г." or "10 ноября 1945 г."
    re.compile(r'(\d{1,2})\s+(' + '|'.join(RUSSIAN_MONTHS.keys()) + r')\s+(\d{4})'),
    # "24.05.1945"
    re.compile(r'(\d{2})\.(\d{2})\.(\d{4})'),
]


class DateExtractor(HTMLParser):
    """Extract date from the italic date line on the page."""
    def __init__(self):
        super().__init__()
        self.in_italic = False
        self.date_text = ""
        self.found_date = None

    def handle_starttag(self, tag, attrs):
        if tag == "i" or tag == "em":
            self.in_italic = True
            self.date_text = ""

    def handle_endtag(self, tag):
        if tag in ("i", "em") and self.in_italic:
            self.in_italic = False
            if self.date_text and not self.found_date:
                d = parse_date(self.date_text)
                if d:
                    self.found_date = d

    def handle_data(self, data):
        if self.in_italic:
            self.date_text += data


def parse_date(text):
    """Try to extract a date from text."""
    # "22 марта 1946 г."
    m = DATE_PATTERNS[0].search(text)
    if m:
        day, month_name, year = m.groups()
        month = RUSSIAN_MONTHS.get(month_name)
        if month:
            return f"{year}-{month:02d}-{int(day):02d}"

    # "24.05.1945"
    m = DATE_PATTERNS[1].search(text)
    if m:
        day, month, year = m.groups()
        return f"{year}-{month}-{day}"

    return None


def fetch(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read().decode("utf-8", errors="replace")
    except Exception as e:
        print(f"  FAIL: {e}")
        return ""


def main():
    db = sqlite3.connect(DB_PATH)

    rows = db.execute("""
        SELECT p.id, p.url, p.text, p.date
        FROM posts p JOIN sites s ON s.id = p.site_id
        WHERE s.slug = 'alexanderyakovlev_org'
        ORDER BY p.id
    """).fetchall()

    print(f"Checking dates for {len(rows)} docs", flush=True)

    updated = 0
    for i, (pid, url, text, current_date) in enumerate(rows):
        print(f"\n[{i+1}/{len(rows)}] #{pid} current={current_date}", end="", flush=True)

        # First try: parse date from article text (first 500 chars)
        found = parse_date(text[:500]) if text else None

        # Second try: scrape the page for italic date
        if not found:
            import time
            time.sleep(0.5)
            html = fetch(url)
            if html:
                parser = DateExtractor()
                parser.feed(html)
                found = parser.found_date

                # Also look in the first 2000 chars of HTML for dates
                if not found:
                    found = parse_date(html[:3000])

        if found and found != current_date:
            db.execute("UPDATE posts SET date = ? WHERE id = ?", (found, pid))
            db.commit()
            print(f" -> {found}", end="", flush=True)
            updated += 1
        elif found:
            print(f" (already correct)", end="", flush=True)
        else:
            print(f" (no exact date found)", end="", flush=True)

    print(f"\n\nUpdated {updated} dates", flush=True)

    # Check for more docs in the propaganda collection
    print("\n\nChecking for more docs in propaganda collection...", flush=True)
    collection_url = "https://www.alexanderyakovlev.org/fond/issues/62106"
    html = fetch(collection_url)
    if html:
        doc_ids = set(re.findall(r'/fond/issues-doc/(\d+)', html))
        existing = set()
        for row in db.execute("SELECT url FROM posts p JOIN sites s ON s.id=p.site_id WHERE s.slug='alexanderyakovlev_org'"):
            m = re.search(r'/(\d+)$', row[0])
            if m:
                existing.add(m.group(1))

        missing = doc_ids - existing
        print(f"  Collection has {len(doc_ids)} docs, we have {len(existing)}, missing: {len(missing)}")
        if missing:
            print(f"  Missing doc IDs: {sorted(missing)}")

        # Check pagination
        pages = re.findall(r'page=(\d+)', html)
        if pages:
            max_page = max(int(p) for p in pages)
            print(f"  Collection has pagination up to page {max_page}")

    db.close()


if __name__ == "__main__":
    main()
