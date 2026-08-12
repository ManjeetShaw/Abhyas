#!/usr/bin/env bash
# Backup strategy for Abhyas's MongoDB data.
#
# Usage (manual):
#   MONGO_URI="mongodb://..." BACKUP_DIR="/var/backups/abhyas" ./scripts/backup-mongo.sh
#
# Recommended: run via cron nightly, e.g.
#   0 2 * * * MONGO_URI="mongodb://..." BACKUP_DIR="/var/backups/abhyas" /path/to/scripts/backup-mongo.sh >> /var/log/abhyas-backup.log 2>&1
#
# Retention: keeps the last RETENTION_DAYS (default 14) days of backups and
# deletes anything older, so disk usage stays bounded automatically.
#
# Restore:
#   mongorestore --uri="$MONGO_URI" --archive=/var/backups/abhyas/abhyas-2026-08-01.archive.gz --gzip

set -euo pipefail

: "${MONGO_URI:?MONGO_URI environment variable is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DATE_STAMP=$(date +%Y-%m-%d)
ARCHIVE_PATH="${BACKUP_DIR}/abhyas-${DATE_STAMP}.archive.gz"

mkdir -p "$BACKUP_DIR"

echo "[$(date)] Starting backup to ${ARCHIVE_PATH}"
mongodump --uri="$MONGO_URI" --archive="$ARCHIVE_PATH" --gzip

echo "[$(date)] Backup complete: $(du -h "$ARCHIVE_PATH" | cut -f1)"

echo "[$(date)] Pruning backups older than ${RETENTION_DAYS} days"
find "$BACKUP_DIR" -name "abhyas-*.archive.gz" -mtime "+${RETENTION_DAYS}" -delete

echo "[$(date)] Done. Current backups:"
ls -lh "$BACKUP_DIR"
