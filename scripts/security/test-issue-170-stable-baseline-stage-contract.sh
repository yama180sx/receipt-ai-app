#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "${project_root}"

helper='ops/systemd/libexec/receipt-issue-170-baseline-stage-stable'
sudoers='ops/systemd/sudoers.d/receipt-deploy'
docs='ops/systemd/README.md'

bash -n "${helper}"

for expected in \
  '[ "$#" -eq 3 ] && [ "$1" = stable ] || die' \
  "readonly database_container='receipt-stable-db'" \
  "readonly candidate_db='receipt_issue170_stable_candidate'" \
  'backup_age_seconds=$((now_epoch - backup_epoch))' \
  'sort -r)' \
  '[ "${backup_age_seconds}" -ge 0 ] && [ "${backup_age_seconds}" -le 86400 ] || die' \
  'Type STAGE ISSUE 170 BASELINE ON STABLE to continue:' \
  'pg_restore -U cntadm --exit-on-error --no-owner --no-acl -d "${candidate_db}"' \
  'live receipt_db and uploads unchanged'; do
  grep -Fq "${expected}" "${helper}" || {
    echo '[ERROR] stable baseline staging safety contract is incomplete.' >&2
    exit 1
  }
done

if grep -Eq 'systemctl (start|stop)|docker stop|ALTER DATABASE|FLUSHALL|mv --|rm -rf' "${helper}"; then
  echo '[ERROR] stable candidate staging must not alter or stop the live environment.' >&2
  exit 1
fi

grep -Fq '/usr/local/libexec/receipt-issue-170-baseline-stage-stable stable * --dry-run' "${sudoers}"
grep -Fq '/usr/local/libexec/receipt-issue-170-baseline-stage-stable stable * --stage' "${sudoers}"
grep -Fq 'receipt-issue-170-baseline-stage-stable stable YYYYMMDD_HHMMSS --dry-run|--stage' "${docs}"

echo '[OK] Issue #170 stable baseline staging remains isolated from live data.'
