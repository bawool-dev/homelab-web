#!/usr/bin/env bash
# 백업 복구 리허설 스크립트 (NFR-017)
# 사용법: ./infra/scripts/restore-rehearsal.sh /var/backups/homelab-web/db-2026-12-07.sql.gz /var/backups/homelab-web/uploads-2026-12-07.tar.gz
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "사용법: $0 <db-YYYY-MM-DD.sql.gz> <uploads-YYYY-MM-DD.tar.gz>" >&2
  exit 1
fi

resolve_abs_path() {
  local target="$1"
  if command -v realpath >/dev/null 2>&1; then
    realpath "$target"
  else
    local dir base
    dir="$(cd "$(dirname "$target")" && pwd)"
    base="$(basename "$target")"
    printf '%s/%s' "$dir" "$base"
  fi
}

if [[ ! -f "$1" ]]; then
  echo "[ERROR] DB 백업 파일을 찾을 수 없습니다: $1" >&2
  exit 1
fi
if [[ ! -f "$2" ]]; then
  echo "[ERROR] 업로드 백업 파일을 찾을 수 없습니다: $2" >&2
  exit 1
fi

DB_ARCHIVE="$(resolve_abs_path "$1")"
UPLOAD_ARCHIVE="$(resolve_abs_path "$2")"

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

if [[ ! -f .env ]]; then
  echo "[ERROR] .env 파일이 없습니다." >&2
  exit 1
fi

read_env_var() {
  local key="$1"
  local default_val="${2:-}"
  local line val
  line="$(grep -E "^[[:space:]]*${key}=" .env | tail -n 1 || true)"
  if [[ -z "$line" ]]; then
    printf '%s' "$default_val"
    return 0
  fi
  val="${line#*=}"
  val="${val%$'\r'}"
  if [[ "$val" =~ ^\".*\"$ ]] || [[ "$val" =~ ^\'.*\'$ ]]; then
    val="${val:1:${#val}-2}"
  fi
  if [[ -z "$val" ]]; then
    printf '%s' "$default_val"
  else
    printf '%s' "$val"
  fi
}

DB_ROOT_PASSWORD="$(read_env_var DB_ROOT_PASSWORD "")"
: "${DB_ROOT_PASSWORD:?DB_ROOT_PASSWORD가 .env에 설정되어 있어야 합니다.}"
DB_NAME="$(read_env_var DB_NAME "homelab")"

TEST_DB="${DB_NAME}_restore_check"
TEST_UPLOAD_DIR="$(mktemp -d /tmp/homelab-restore-uploads.XXXXXX)"

cleanup() {
  docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
    mariadb -u root -e "DROP DATABASE IF EXISTS \`${TEST_DB}\`;" >/dev/null 2>&1 || true
  rm -rf "${TEST_UPLOAD_DIR}"
}
trap cleanup EXIT

echo "[1/4] 임시 검증 DB(${TEST_DB}) 생성 및 복원"
docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root -e "DROP DATABASE IF EXISTS \`${TEST_DB}\`; CREATE DATABASE \`${TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

gunzip -c "$DB_ARCHIVE" | docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root "${TEST_DB}"

echo "[2/4] 복원된 테이블 행 수 검증 (V1 ~ V4 전체 테이블)"
docker compose exec -T -e MYSQL_PWD="${DB_ROOT_PASSWORD}" db \
  mariadb -u root "${TEST_DB}" -e "
SELECT 'admin_user' AS tbl, COUNT(*) AS cnt FROM admin_user
UNION ALL SELECT 'profile', COUNT(*) FROM profile
UNION ALL SELECT 'category', COUNT(*) FROM category
UNION ALL SELECT 'media', COUNT(*) FROM media
UNION ALL SELECT 'post', COUNT(*) FROM post
UNION ALL SELECT 'project', COUNT(*) FROM project
UNION ALL SELECT 'ai_query_log', COUNT(*) FROM ai_query_log
UNION ALL SELECT 'diary', COUNT(*) FROM diary
UNION ALL SELECT 'schedule', COUNT(*) FROM schedule
UNION ALL SELECT 'todo', COUNT(*) FROM todo;
"

echo "[3/4] 업로드 아카이브 압축 해제 검증 -> ${TEST_UPLOAD_DIR}"
mkdir -p "${TEST_UPLOAD_DIR}"
tar -xzf "$UPLOAD_ARCHIVE" -C "${TEST_UPLOAD_DIR}"
echo "복원된 파일 수: $(find "${TEST_UPLOAD_DIR}" -type f | wc -l)"

echo "[4/4] 리허설 임시 리소스 정리"
cleanup
trap - EXIT

echo "[OK] DB + 업로드 파일 복구 리허설 성공"
