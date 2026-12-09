#!/usr/bin/env bash
set -euo pipefail
umask 077

frontend_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
repo_dir="$(cd "$frontend_dir/.." && pwd)"
export_dir="$repo_dir/.migration-export"
auth_export="$export_dir/.auth-data.sql"
mkdir -p "$export_dir"
chmod 700 "$export_dir"
trap 'rm -f "$auth_export"' EXIT

supabase --workdir "$repo_dir" db dump --remote --data-only --schema public --file "$export_dir/public-data.sql"
supabase --workdir "$repo_dir" db dump --remote --data-only --schema auth --file "$auth_export"
chmod 600 "$auth_export" "$export_dir/public-data.sql"
python3 "$frontend_dir/scripts/convert-supabase-dump.py" \
  "$export_dir/public-data.sql" "$auth_export" "$export_dir/d1-import.sql"
chmod 600 "$export_dir"/*.sql
echo "Export and D1 import SQL saved under $export_dir"
