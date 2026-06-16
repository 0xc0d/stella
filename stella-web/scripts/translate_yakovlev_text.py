#!/usr/bin/env python3
"""Translate Russian article text for Yakovlev Archive documents."""
import sys
import time
import json
import sqlite3
import urllib.request
import urllib.parse
import re

DB_PATH = sys.argv[1] if len(sys.argv) > 1 else "stella.db"
CHUNK_SIZE = 4500

def translate_chunk(text):
    try:
        encoded = urllib.parse.quote(text)
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=ru&tl=en&dt=t&q={encoded}"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read())
            return "".join(part[0] for part in data[0] if part[0])
    except Exception as e:
        print(f"    translate fail: {e}")
        return ""

def translate_text(text):
    if len(text) <= CHUNK_SIZE:
        return translate_chunk(text)

    chunks = []
    remaining = text
    while remaining:
        if len(remaining) <= CHUNK_SIZE:
            chunks.append(remaining)
            break
        split_at = remaining.rfind("\n", 0, CHUNK_SIZE)
        if split_at < CHUNK_SIZE // 2:
            split_at = remaining.rfind(". ", 0, CHUNK_SIZE)
        if split_at < CHUNK_SIZE // 4:
            split_at = CHUNK_SIZE
        chunks.append(remaining[:split_at + 1])
        remaining = remaining[split_at + 1:]

    translated_parts = []
    for i, chunk in enumerate(chunks):
        result = translate_chunk(chunk)
        if not result:
            translated_parts.append(chunk)
        else:
            translated_parts.append(result)
        if i < len(chunks) - 1:
            time.sleep(0.5)

    return "\n".join(translated_parts)

def clean_text(text):
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

def main():
    db = sqlite3.connect(DB_PATH)

    rows = db.execute("""
        SELECT p.id, p.text
        FROM posts p
        JOIN sites s ON s.id = p.site_id
        WHERE s.slug = 'alexanderyakovlev_org'
          AND (p.text_translated IS NULL OR p.text_translated = '')
          AND p.text IS NOT NULL AND p.text != ''
    """).fetchall()

    print(f"Found {len(rows)} documents to translate")

    for i, (post_id, text) in enumerate(rows):
        clean = clean_text(text)
        print(f"  [{i+1}/{len(rows)}] Translating post {post_id} ({len(clean)} chars)...", end="", flush=True)

        translated = translate_text(clean)
        if translated:
            db.execute("UPDATE posts SET text_translated = ?, text = ? WHERE id = ?",
                       (translated, clean, post_id))
            db.commit()
            print(f" done ({len(translated)} chars)")
        else:
            print(" FAILED")

        time.sleep(0.5)

    print("Rebuilding FTS index...")
    db.execute("INSERT INTO posts_fts(posts_fts) VALUES('rebuild')")
    db.commit()
    print(f"\n=== Done: translated {len(rows)} documents ===")
    db.close()

if __name__ == "__main__":
    main()
