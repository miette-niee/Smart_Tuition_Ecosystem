#!/usr/bin/env bash
# Counterpart to backup-db.sh — restores a dump it produced into a target
# database. Point this at a *scratch* database for a restore drill, never
# straight at production: "we have backups" isn't proven true until this
# has actually been run against a real dump and the row counts checked.
#
# Usage:
#   DATABASE_URL=postgresql://.../scratch_db ./scripts/restore-db.sh path/to/dump.dump
set -euo pipefail

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is not set — point it at the SCRATCH database to restore into." >&2
  exit 1
fi

# Same Prisma-style-URL caveat as backup-db.sh.
PG_URL="${DATABASE_URL%%\?*}"

DUMP_FILE="${1:-}"
if [ -z "$DUMP_FILE" ] || [ ! -f "$DUMP_FILE" ]; then
  echo "Usage: DATABASE_URL=... ./scripts/restore-db.sh path/to/dump.dump" >&2
  exit 1
fi

echo "Restoring ${DUMP_FILE} into $(echo "$PG_URL" | sed -E 's#//[^@]+@#//***:***@#') ..."
echo "This drops and recreates every object the dump contains — confirm the"
echo "target above is the scratch database, not production."
read -r -p "Type 'restore' to continue: " CONFIRM
if [ "$CONFIRM" != "restore" ]; then
  echo "Aborted."
  exit 1
fi

pg_restore --dbname="$PG_URL" --clean --if-exists --no-owner "$DUMP_FILE"

echo
echo "Restore finished. Now verify it actually worked — e.g.:"
echo "  psql \"\$DATABASE_URL\" -c \"SELECT count(*) FROM invoice;\""
echo "  psql \"\$DATABASE_URL\" -c \"SELECT count(*) FROM mc_application;\""
echo "and compare against production's counts as of the dump's timestamp."
echo "Record the date of this drill somewhere durable (STATUS.md) — an"
echo "untested restore is an unverified assumption, not a backup plan."
