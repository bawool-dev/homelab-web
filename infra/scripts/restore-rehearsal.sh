#!/usr/bin/env bash
# 백업 복구 리허설 스크립트 (NFR-017)
# 사용법: ./infra/scripts/restore-rehearsal.sh /var/backups/homelab-web/db-2026-12-07.sql.gz /var/backups/homelab-web/uploads-2026-12-07.tar.gz
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "사용법: $0 <db-YYYY-MM-DD.sql.gz> <uploads-YYYY-MM-DD.tar.gz>" >&2
  exit 1
fi

DB_ARCHIVE="$1"
UPLOAD_ARCHIVE="$2"

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

set -a
source .env
set +a

TEST_DB="${DB_NAME:-homelab}_restore_check"
TEST_UPLOAD_DIR="/tmp/homelab-restore-uploads-$$"

echo "[1/4] 임시 검증 DB(${TEST_DB}) 생성 및 복원"
docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root -e "DROP DATABASE IF EXISTS \`${TEST_DB}\`; CREATE DATABASE \`${TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

gunzip -c "$DB_ARCHIVE" | docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root "${TEST_DB}"

echo "[2/4] 복원된 테이블 행 수 검증"
docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root "${TEST_DB}" -e "
SELECT 'admin_user' AS tbl, COUNT(*) AS cnt FROM admin_user
UNION ALL SELECT 'profile', COUNT(*) FROM profile
UNION ALL SELECT 'category', COUNT(*) FROM category
UNION ALL SELECT 'media', COUNT(*) FROM media
UNION ALL SELECT 'post', COUNT(*) FROM post
UNION ALL SELECT 'project', COUNT(*) FROM project;
"

echo "[3/4] 업로드 아카이브 압축 해제 검증 -> ${TEST_UPLOAD_DIR}"
mkdir -p "${TEST_UPLOAD_DIR}"
tar -xzf "$UPLOAD_ARCHIVE" -C "${TEST_UPLOAD_DIR}"
echo "복원된 파일 수: $(find "${TEST_UPLOAD_DIR}" -type f | wc -l)"

echo "[4/4] 리허설 임시 리소스 정리"
docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root -e "DROP DATABASE IF EXISTS \`${TEST_DB}\`;"
rm -rf "${TEST_UPLOAD_DIR}"

echo "[OK] DB + 업로드 파일 복구 리허설 성공"
