#!/bin/bash
set -euo pipefail

# Ondernemen in de Kempen — SQLite Database Backup
# Runs inside Docker container via: docker exec oidk-app node -e "..."
# Or directly on server via cron

REMOTE="server-mini"
REMOTE_PATH="export PATH=/tmp:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:\$PATH"
BACKUP_DIR="/Users/Shared/srv/backups/oidk"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
KEEP_DAYS=30

echo "=== OIDK Database Backup ==="
echo "Timestamp: $TIMESTAMP"

# Create backup directory on server
ssh "$REMOTE" "mkdir -p $BACKUP_DIR"

# Use SQLite .backup command via docker exec for a consistent snapshot
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app sqlite3 /app/data/oidk.db '.backup /tmp/oidk-backup.db'"
ssh "$REMOTE" "$REMOTE_PATH && docker cp oidk-app:/tmp/oidk-backup.db $BACKUP_DIR/oidk-$TIMESTAMP.db"
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app rm -f /tmp/oidk-backup.db"

# Compress
ssh "$REMOTE" "gzip $BACKUP_DIR/oidk-$TIMESTAMP.db"

# Cleanup old backups
ssh "$REMOTE" "find $BACKUP_DIR -name 'oidk-*.db.gz' -mtime +$KEEP_DAYS -delete 2>/dev/null || true"

# Report
SIZE=$(ssh "$REMOTE" "ls -lh $BACKUP_DIR/oidk-$TIMESTAMP.db.gz | awk '{print \$5}'")
COUNT=$(ssh "$REMOTE" "ls $BACKUP_DIR/oidk-*.db.gz 2>/dev/null | wc -l | tr -d ' '")
echo "Backup: oidk-$TIMESTAMP.db.gz ($SIZE)"
echo "Total backups: $COUNT"
echo "=== Backup complete ==="
