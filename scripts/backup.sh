#!/bin/bash
set -euo pipefail

# Ondernemen in de Kempen — Full Backup (Database + Uploads)
# Runs from MacBook via SSH to server-mini
# Cron: daily via launchd or manual

REMOTE="server-mini"
REMOTE_PATH="export PATH=/tmp:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:\$PATH"
BACKUP_DIR="/Users/Shared/srv/backups/oidk"
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
KEEP_DAYS=30

echo "=== OIDK Full Backup ==="
echo "Timestamp: $TIMESTAMP"

# Create backup directory on server
ssh "$REMOTE" "mkdir -p $BACKUP_DIR"

# 1. Database backup (consistent snapshot via SQLite .backup)
echo "Backing up database..."
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app sqlite3 /app/data/oidk.db '.backup /tmp/oidk-backup.db'"
ssh "$REMOTE" "$REMOTE_PATH && docker cp oidk-app:/tmp/oidk-backup.db $BACKUP_DIR/oidk-$TIMESTAMP.db"
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app rm -f /tmp/oidk-backup.db"
ssh "$REMOTE" "gzip $BACKUP_DIR/oidk-$TIMESTAMP.db"
DB_SIZE=$(ssh "$REMOTE" "ls -lh $BACKUP_DIR/oidk-$TIMESTAMP.db.gz | awk '{print \$5}'")
echo "Database: oidk-$TIMESTAMP.db.gz ($DB_SIZE)"

# 2. Uploads backup (tar the named volume contents)
echo "Backing up uploads..."
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app tar czf /tmp/oidk-uploads-backup.tar.gz -C /app/public/uploads ."
ssh "$REMOTE" "$REMOTE_PATH && docker cp oidk-app:/tmp/oidk-uploads-backup.tar.gz $BACKUP_DIR/oidk-uploads-$TIMESTAMP.tar.gz"
ssh "$REMOTE" "$REMOTE_PATH && docker exec oidk-app rm -f /tmp/oidk-uploads-backup.tar.gz"
UPLOADS_SIZE=$(ssh "$REMOTE" "ls -lh $BACKUP_DIR/oidk-uploads-$TIMESTAMP.tar.gz | awk '{print \$5}'")
echo "Uploads: oidk-uploads-$TIMESTAMP.tar.gz ($UPLOADS_SIZE)"

# 3. Cleanup old backups
ssh "$REMOTE" "find $BACKUP_DIR -name 'oidk-*.db.gz' -mtime +$KEEP_DAYS -delete 2>/dev/null || true"
ssh "$REMOTE" "find $BACKUP_DIR -name 'oidk-uploads-*.tar.gz' -mtime +$KEEP_DAYS -delete 2>/dev/null || true"

# Report
DB_COUNT=$(ssh "$REMOTE" "ls $BACKUP_DIR/oidk-*.db.gz 2>/dev/null | wc -l | tr -d ' '")
UPLOAD_COUNT=$(ssh "$REMOTE" "ls $BACKUP_DIR/oidk-uploads-*.tar.gz 2>/dev/null | wc -l | tr -d ' '")
echo "---"
echo "Total DB backups: $DB_COUNT | Upload backups: $UPLOAD_COUNT"
echo "Retention: $KEEP_DAYS days"
echo "=== Backup complete ==="
