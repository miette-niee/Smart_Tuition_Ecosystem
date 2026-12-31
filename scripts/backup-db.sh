#!/usr/bin/env bash
# Security audit F7: there was no backup procedure anywhere in this repo —
# only an assumption that whatever hosts Postgres in production backs it up
# automatically. This script is the concrete piece of that story that
# belongs in the repo: a nightly-cronnable dump, kept separate from the
# primary database so the event that destroys production data doesn't also
# destroy its backup.
#
# Usage:
#   DATABASE_URL=postgresql://... ./scripts/backup-db.sh [output-dir]
#
# Requires `pg_dump` (same major version as the server, or newer) on PATH.
# Writes a timestamped, custom-format dump — restore with restore-db.sh or
# `pg_restore` directly. Custom format (-Fc) rather than plain SQL: it's
# compressed, and pg_restore can select individual tables from it without
# replaying the whole file.
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set." >&2
  exit 1
fi

# Prisma's own connection strings carry a `?schema=public` query param that
# libpq (and so pg_dump) doesn't understand — strip it rather than asking
# whoever runs this to hand-edit their DATABASE_URL first.
PG_URL="${DATABASE_URL%%\?*}"

OUT_DIR="${1:-./backups}"
mkdir -p "$OUT_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$OUT_DIR/tuition-system-${TIMESTAMP}.dump"

echo "Backing up to ${OUT_FILE} ..."
pg_dump --dbname="$PG_URL" --format=custom --file="$OUT_FILE"
echo "Done: $(du -h "$OUT_FILE" | cut -f1) written."

echo
echo "Reminder: this file just landed on local/CI disk. Copy it to storage"
echo "in a separate account/region from the primary database before this"
echo "job's workspace is discarded — a backup that lives next to what it's"
echo "backing up doesn't survive the event it exists for."
