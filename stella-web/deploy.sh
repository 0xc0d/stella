#!/usr/bin/env bash
set -euo pipefail

SERVER="ali@ali-server.tail7f8012.ts.net"
REMOTE_DIR="~/stella-web"
export SSH_AUTH_SOCK=""
SSH="ssh -o BatchMode=yes"
SCP="scp -o BatchMode=yes"

usage() {
    echo "Usage: deploy.sh [--with-db] [--db-only]"
    echo ""
    echo "  (default)   Build & deploy code only. DB untouched."
    echo "  --with-db   Deploy code + upsert DB (preserves server sessions,"
    echo "              read states, bookmarks, tags)."
    echo "  --db-only   Upsert DB only, no code rebuild."
    exit 1
}

MODE="code"
for arg in "$@"; do
    case "$arg" in
        --with-db) MODE="both" ;;
        --db-only) MODE="db" ;;
        -h|--help) usage ;;
        *) echo "Unknown arg: $arg"; usage ;;
    esac
done

deploy_code() {
    echo "==> Syncing source to server..."
    rsync -az \
        --exclude='.git' --exclude='node_modules' --exclude='stella.db*' \
        --exclude='data/' --exclude='stella-web-linux' \
        -e "ssh -o BatchMode=yes" \
        ./ "${SERVER}:${REMOTE_DIR}/"

    echo "==> Building Docker image on server..."
    $SSH "$SERVER" "cd ${REMOTE_DIR} && docker compose build"

    echo "==> Restarting container..."
    $SSH "$SERVER" "cd ${REMOTE_DIR} && docker compose down && docker compose up -d"

    echo "==> Code deployed."
}

upsert_db() {
    echo "==> Checkpointing local WAL..."
    # Kill local server if running so WAL can be checkpointed
    lsof -ti :8080 | xargs kill 2>/dev/null || true
    sleep 1
    sqlite3 stella.db "PRAGMA wal_checkpoint(TRUNCATE);"

    echo "==> Extracting server state (sessions, read, bookmarks, tags)..."
    SERVER_STATE=$($SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db '
        SELECT \"sessions:\" || count(*) FROM sessions;
        SELECT \"read:\" || count(*) FROM posts WHERE is_read=1;
        SELECT \"bookmarked:\" || count(*) FROM posts WHERE is_bookmarked=1;
        SELECT \"tags:\" || count(*) FROM tags;
        SELECT \"post_tags:\" || count(*) FROM post_tags;
    '")
    echo "    Server state: $SERVER_STATE"

    echo "==> Dumping server user data..."
    $SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db '
        .mode insert sessions
        SELECT * FROM sessions;
        .mode insert tags
        SELECT * FROM tags;
        .mode insert post_tags
        SELECT * FROM post_tags;
        .mode insert saved_filters
        SELECT * FROM saved_filters;
        .mode insert settings
        SELECT * FROM settings;
        .mode insert annotations
        SELECT * FROM annotations;
    '" > /tmp/stella_server_state.sql

    # Dump read/bookmark states as UPDATE statements
    $SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db \"
        SELECT 'UPDATE posts SET is_read=1 WHERE norm_url=''' || norm_url || ''';'
        FROM posts WHERE is_read=1;
        SELECT 'UPDATE posts SET is_bookmarked=1 WHERE norm_url=''' || norm_url || ''';'
        FROM posts WHERE is_bookmarked=1;
    \"" >> /tmp/stella_server_state.sql

    echo "==> Stopping container..."
    $SSH "$SERVER" "cd ${REMOTE_DIR} && docker compose down"

    echo "==> Uploading local DB..."
    $SSH "$SERVER" "rm -f ${REMOTE_DIR}/data/stella.db*"
    $SCP stella.db "${SERVER}:${REMOTE_DIR}/data/stella.db"

    echo "==> Restoring server user data..."
    $SCP /tmp/stella_server_state.sql "${SERVER}:/tmp/stella_server_state.sql"
    $SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db '
        DELETE FROM sessions;
        DELETE FROM tags;
        DELETE FROM post_tags;
        DELETE FROM saved_filters;
        DELETE FROM settings;
        DELETE FROM annotations;
    '"
    $SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db < /tmp/stella_server_state.sql"

    echo "==> Starting container..."
    $SSH "$SERVER" "cd ${REMOTE_DIR} && docker compose up -d"

    AFTER=$($SSH "$SERVER" "sqlite3 ${REMOTE_DIR}/data/stella.db '
        SELECT \"sessions:\" || count(*) FROM sessions;
        SELECT \"read:\" || count(*) FROM posts WHERE is_read=1;
        SELECT \"bookmarked:\" || count(*) FROM posts WHERE is_bookmarked=1;
        SELECT \"tags:\" || count(*) FROM tags;
    '")
    echo "==> DB deployed. Restored state: $AFTER"

    echo "==> Restarting local server..."
    STELLA_PASSWORD=orange ./stella-web > /tmp/stella.log 2>&1 &
}

case "$MODE" in
    code) deploy_code ;;
    db)   upsert_db ;;
    both) deploy_code; upsert_db ;;
esac

echo "==> Done! https://ali-server.tail7f8012.ts.net/"
