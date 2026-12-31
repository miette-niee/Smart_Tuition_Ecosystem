#!/usr/bin/env bash
# Counterpart to backup-db.sh — restores a dump it produced into a branch's
# database. For a restore drill, provision a *scratch* branch and name that
# one, never a live branch: "we have backups" isn't proven true until this
# has actually been run against a real dump and the row counts checked.
#
# Usage, from the repo root:
#   bash scripts/restore-db.sh --branch <slug> path/to/dump.dump
set -euo pipefail

DUMP_FILE="${3:-}"
if [ "${1:-}" != "--branch" ] || [ -z "${2:-}" ] || [ ! -f "$DUMP_FILE" ]; then
  echo "Usage: bash scripts/restore-db.sh --branch <slug> path/to/dump.dump" >&2
  exit 1
fi

BRANCH="$2"
PG_URL="$(npx tsx scripts/lib/branch-url.ts "$BRANCH")"

echo "Restoring ${DUMP_FILE} into branch ${BRANCH}: $(echo "$PG_URL" | sed -E 's#//[^@]+@#//***:***@#') ..."
echo "This drops and recreates every object the dump contains — confirm the"
echo "target above is the scratch branch, not a live one."
read -r -p "Type 'restore' to continue: " CONFIRM
if [ "$CONFIRM" != "restore" ]; then
  echo "Aborted."
  exit 1
fi

pg_restore --dbname="$PG_URL" --clean --if-exists --no-owner "$DUMP_FILE"

echo
echo "Restore finished. Now verify it actually worked — e.g.:"
echo "  psql \"\$(npx tsx scripts/lib/branch-url.ts ${BRANCH})\" -c 'SELECT count(*) FROM invoice;'"
echo "  psql \"\$(npx tsx scripts/lib/branch-url.ts ${BRANCH})\" -c 'SELECT count(*) FROM enrolment;'"
echo "and compare against production's counts as of the dump's timestamp."
echo "Record the date of this drill somewhere durable (STATUS.md) — an"
echo "untested restore is an unverified assumption, not a backup plan."
