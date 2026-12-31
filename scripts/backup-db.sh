#!/usr/bin/env bash
# Security audit F7: there was no backup procedure anywhere in this repo —
# only an assumption that whatever hosts Postgres in production backs it up
# automatically. This script is the concrete piece of that story that
# belongs in the repo: a nightly-cronnable dump of one branch, kept separate
# from the primary database so the event that destroys production data
# doesn't also destroy its backup.
#
# Usage, from the repo root:
#   bash scripts/backup-db.sh --branch <slug> [output-dir]
#
# Requires `pg_dump` (same major version as the server, or newer) on PATH.
# Writes a timestamped, custom-format dump — restore with restore-db.sh or
# `pg_restore` directly. Custom format (-Fc) rather than plain SQL: it's
# compressed, and pg_restore can select individual tables from it without
# replaying the whole file.
set -euo pipefail

if [ "${1:-}" != "--branch" ] || [ -z "${2:-}" ]; then
  echo "Usage: bash scripts/backup-db.sh --branch <slug> [output-dir]" >&2
  exit 1
fi

BRANCH="$2"
PG_URL="$(npx tsx scripts/lib/branch-url.ts "$BRANCH")"

OUT_DIR="${3:-./backups}"
mkdir -p "$OUT_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$OUT_DIR/${BRANCH}-${TIMESTAMP}.dump"

echo "Backing up branch ${BRANCH} to ${OUT_FILE} ..."
pg_dump --dbname="$PG_URL" --format=custom --file="$OUT_FILE"
echo "Done: $(du -h "$OUT_FILE" | cut -f1) written."

echo
echo "Reminder: this file just landed on local/CI disk. Copy it to storage"
echo "in a separate account/region from the primary database before this"
echo "job's workspace is discarded — a backup that lives next to what it's"
echo "backing up doesn't survive the event it exists for."
