#!/usr/bin/env python3
"""Fix Yakovlev Archive: strip footer junk, translate preserving paragraph structure."""
import sys
import time
import json
import sqlite3
import urllib.request
import urllib.parse
import re

DB_PATH = sys.argv[1] if len(sys.argv) > 1 else "stella.db"
CHUNK_SIZE = 4500


def strip_footer(text):
    """Remove footer and navigation junk from scraped text."""
    text = re.sub(r'\n*Назад\s*\n*©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$', '', text, flags=re.DOTALL)
    text = re.sub(r'\n*Назад\s*$', '', text, flags=re.DOTALL)
    text = re.sub(r'©\s*\d{4}[-–]\d{4}\s+АРХИВ АЛЕКСАНДРА Н\. ЯКОВЛЕВА.*$', '', text, flags=re.DOTALL)
    return text.strip()


def translate_chunk(text, retries=5):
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
            pass
        wait = 2 * (attempt + 1)
        sys.stdout.write(f"  retry{attempt+1}")
        sys.stdout.flush()
        time.sleep(wait)
    return None


def translate_text(text):
    """Split at paragraph boundaries, translate chunk by chunk, preserve structure."""
    if len(text) <= CHUNK_SIZE:
        return translate_chunk(text)

    # Split into paragraphs (double newline separated)
    paragraphs = text.split("\n\n")
    chunks = []
    current = ""

    for para in paragraphs:
        candidate = (current + "\n\n" + para) if current else para
        if len(candidate) > CHUNK_SIZE and current:
            chunks.append(current)
            # If single paragraph too long, split at sentences
            if len(para) > CHUNK_SIZE:
                sentences = re.split(r'(?<=[.!?])\s+', para)
                sub = ""
                for s in sentences:
                    test = (sub + " " + s) if sub else s
                    if len(test) > CHUNK_SIZE and sub:
                        chunks.append(sub)
                        sub = s
                    else:
                        sub = test
                current = sub
            else:
                current = para
        else:
            current = candidate

    if current:
        chunks.append(current)

    translated = []
    for i, chunk in enumerate(chunks):
        sys.stdout.write(f" [{i+1}/{len(chunks)}]")
        sys.stdout.flush()
        result = translate_chunk(chunk)
        if result is None:
            sys.stdout.write("FAIL")
            sys.stdout.flush()
            return None
        translated.append(result)
        time.sleep(1.5)

    return "\n\n".join(translated)


def main():
    db = sqlite3.connect(DB_PATH)

    rows = db.execute("""
        SELECT p.id, p.text
        FROM posts p JOIN sites s ON s.id = p.site_id
        WHERE s.slug = 'alexanderyakovlev_org'
        ORDER BY p.id
    """).fetchall()

    print(f"Processing {len(rows)} Yakovlev docs", flush=True)

    success = 0
    failed = 0

    for i, (pid, text) in enumerate(rows):
        cleaned = strip_footer(text or "")

        print(f"\n[{i+1}/{len(rows)}] #{pid} ({len(cleaned)} chars)", end="", flush=True)

        # Update cleaned text (footer stripped)
        db.execute("UPDATE posts SET text = ? WHERE id = ?", (cleaned, pid))
        db.commit()

        translated = translate_text(cleaned)
        if translated:
            db.execute("UPDATE posts SET text_translated = ? WHERE id = ?", (translated, pid))
            db.commit()
            print(f" OK ({len(translated)} chars)", flush=True)
            success += 1
        else:
            db.execute("UPDATE posts SET text_translated = '' WHERE id = ?", (pid,))
            db.commit()
            print(f" FAILED", flush=True)
            failed += 1

        time.sleep(2.0)

    print(f"\nRebuilding FTS index...", flush=True)
    db.execute("INSERT INTO posts_fts(posts_fts) VALUES('rebuild')")
    db.commit()

    print(f"\nDone: {success} translated, {failed} failed out of {len(rows)}", flush=True)
    db.close()


if __name__ == "__main__":
    main()
