#!/usr/bin/env bash
set -euo pipefail
umask 077

backup_dir=/var/backups/roammin-beta
database=$(sed -nE 's|^DB_URL=jdbc:mysql://[^/]+/([A-Za-z0-9_]+).*|\1|p' /etc/roammin-beta/backend.env)
if [[ ! $database =~ ^[A-Za-z0-9_]+$ ]]; then
  printf 'Could not identify the Beta MySQL schema.\n' >&2
  exit 1
fi
install -d -m 0700 "$backup_dir"
backup=$(mktemp "$backup_dir/.dump.XXXXXXXX")
trap 'rm -f -- "$backup"' EXIT
mysqldump --protocol=socket --user=root --single-transaction --quick --no-tablespaces --databases "$database" | gzip -c > "$backup"
gzip -t -- "$backup"
destination="$backup_dir/beta-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
mv -n -- "$backup" "$destination"
printf 'MySQL backup verified at %s\n' "$destination"
