#!/usr/bin/env python3
"""
Re-scrape all Yakovlev docs to fix formatting: preserve line breaks from original HTML.
Two phases:
  --scrape-only: Phase 1 — re-scrape text, update Russian text in DB (no translation)
  --translate-only: Phase 2 — translate docs that have stale/missing translations
  (default): Both phases
"""
import sys
import re
import time
import json
import sqlite3
import urllib.request
import urllib.parse
from html.parser import HTMLParser

DB_PATH = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "stella.db"
MODE = "both"
for a in sys.argv[1:]:
    if a == "--scrape-only":
        MODE = "scrape"
    elif a == "--translate-only":
        MODE = "translate"

FOOTER_RE = re.compile(
    r'\n*Назад\s*\n*©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$',
    re.DOTALL
)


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
        if self.in_content:
            if tag == "br":
                self.text_parts.append("\n")
            elif tag == "p":
                if self.text_parts and not self.text_parts[-1].endswith("\n"):
                    self.text_parts.append("\n")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if self.in_content:
            if tag == "p":
                self.text_parts.append("\n")
            elif tag == "div":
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
        print(f"  fetch failed: {e}", flush=True)
        return ""


def clean_text(text):
    """Clean text but PRESERVE line breaks from original HTML."""
    text = FOOTER_RE.sub("", text)
    text = re.sub(r'\n*Назад\s*$', '', text)
    text = re.sub(r'©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$', '', text, flags=re.DOTALL)
    lines = [line.rstrip() for line in text.split('\n')]
    text = '\n'.join(lines)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def translate_chunk(text, retries=8):
    for attempt in range(retries):
        try:
            url = "https://translate.googleapis.com/translate_a/single"
            params = urllib.parse.urlencode({
                "client": "gtx", "sl": "ru", "tl": "en", "dt": "t", "q": text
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
        except Exception as e:
            if attempt == retries - 1:
                print(f"  translate error: {e}", flush=True)
        wait = min(5 * (attempt + 1), 60)
        time.sleep(wait)
    return None


def translate_text(text, chunk_size=4500):
    if not text:
        return ""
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
        time.sleep(2.0)

    return "\n\n".join(translated)


def phase_scrape(db):
    """Phase 1: Re-scrape all docs, fix text extraction, update Russian text."""
    rows = db.execute("""
        SELECT p.id, p.url, p.title
        FROM posts p JOIN sites s ON s.id = p.site_id
        WHERE s.slug = 'alexanderyakovlev_org'
        ORDER BY p.id
    """).fetchall()

    print(f"PHASE 1: Re-scraping {len(rows)} docs for formatting fix\n", flush=True)
    updated = 0

    for i, (pid, url, title) in enumerate(rows):
        print(f"[{i+1}/{len(rows)}] #{pid}...", end="", flush=True)

        html = fetch(url)
        if not html:
            print(" SKIP (fetch failed)", flush=True)
            continue

        parser = DocParser()
        parser.feed(html)
        text = "".join(parser.text_parts).strip()
        text = clean_text(text)

        if not text:
            print(" SKIP (no text)", flush=True)
            continue

        title_ru = parser.title.replace("Архив Александра Н. Яковлева -", "").strip()

        db.execute(
            "UPDATE posts SET text = ?, title = ?, text_translated = NULL, title_translated = NULL WHERE id = ?",
            (text, title_ru, pid)
        )
        db.commit()
        updated += 1
        print(f" OK ({len(text)} chars)", flush=True)
        time.sleep(0.5)

    print(f"\nPhase 1 done: {updated} text updated\n", flush=True)
    return updated


def phase_translate(db):
    """Phase 2: Translate docs missing translations."""
    rows = db.execute("""
        SELECT p.id, p.text, p.title
        FROM posts p JOIN sites s ON s.id = p.site_id
        WHERE s.slug = 'alexanderyakovlev_org'
          AND (p.text_translated IS NULL OR p.text_translated = '')
        ORDER BY p.id
    """).fetchall()

    print(f"PHASE 2: Translating {len(rows)} docs\n", flush=True)
    translated = 0
    failed = 0

    for i, (pid, text, title) in enumerate(rows):
        print(f"[{i+1}/{len(rows)}] #{pid} ({len(text)} chars)...", end="", flush=True)

        text_en = translate_text(text)
        if not text_en:
            print(" FAIL", flush=True)
            failed += 1
            continue

        title_en = translate_chunk(title[:200]) or title
        time.sleep(1.0)

        db.execute(
            "UPDATE posts SET text_translated = ?, title_translated = ? WHERE id = ?",
            (text_en, title_en, pid)
        )
        db.commit()
        translated += 1
        print(f" OK", flush=True)
        time.sleep(3.0)

    print(f"\nPhase 2 done: {translated} translated, {failed} failed\n", flush=True)


def main():
    db = sqlite3.connect(DB_PATH)

    if MODE in ("scrape", "both"):
        phase_scrape(db)

    if MODE in ("translate", "both"):
        phase_translate(db)

    print("Rebuilding FTS index...", flush=True)
    db.execute("INSERT INTO posts_fts(posts_fts) VALUES('rebuild')")
    db.commit()

    print("All done!", flush=True)
    db.close()


if __name__ == "__main__":
    main()
