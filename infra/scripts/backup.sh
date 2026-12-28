#!/usr/bin/env bash
# 일일 MariaDB 전체 백업 + 업로드 이미지 백업 + 7일 순환 보관 + 외부 저장소 복사 (NFR-016, NFR-017)
# cron 예시 (매일 새벽 02:00): 0 2 * * * /opt/homelab-web/infra/scripts/backup.sh >> /var/log/homelab-backup.log 2>&1
set -euo pipefail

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

DB_PASSWORD="$(read_env_var DB_PASSWORD "")"
: "${DB_PASSWORD:?DB_PASSWORD가 .env에 설정되어 있어야 합니다.}"
DB_USERNAME="$(read_env_var DB_USERNAME "homelab")"
DB_NAME="$(read_env_var DB_NAME "homelab")"
BACKUP_DIR="$(read_env_var BACKUP_DIR "/var/backups/homelab-web")"
RETENTION_DAYS="$(read_env_var BACKUP_RETENTION_DAYS "7")"
if ! [[ "$RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  echo "[ERROR] BACKUP_RETENTION_DAYS는 1 이상의 정수여야 합니다: ${RETENTION_DAYS}" >&2
  exit 1
fi
UPLOAD_SRC="$(read_env_var HOST_UPLOAD_DIR "./data/uploads")"
OFFSITE_BACKUP_DIR="$(read_env_var OFFSITE_BACKUP_DIR "")"
HOST_APP_LOG_DIR="$(read_env_var HOST_APP_LOG_DIR "./data/logs/app")"
HEALTHCHECKS_PING_URL="$(read_env_var HEALTHCHECKS_PING_URL "")"
DATE_TAG="$(date '+%Y-%m-%d')"

DB_ARCHIVE="${BACKUP_DIR}/db-${DATE_TAG}.sql.gz"
DB_TMP="${DB_ARCHIVE}.tmp"
UPLOAD_ARCHIVE="${BACKUP_DIR}/uploads-${DATE_TAG}.tar.gz"
UPLOAD_TMP="${UPLOAD_ARCHIVE}.tmp"

cleanup_tmp() {
  rm -f "${DB_TMP}" "${UPLOAD_TMP}"
}
trap cleanup_tmp EXIT

# 임시 덤프 생성 순간부터 600 권한을 보장해 chmod 전 짧은 노출 윈도우를 제거합니다.
umask 077
mkdir -p "$BACKUP_DIR"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 1) MariaDB 백업 시작 -> ${DB_ARCHIVE}"
docker compose exec -T -e MYSQL_PWD="${DB_PASSWORD}" db \
  mariadb-dump \
    --user="${DB_USERNAME:-homelab}" \
    --single-transaction \
    --quick \
    --routines \
    --triggers \
    --default-character-set=utf8mb4 \
    "${DB_NAME:-homelab}" | gzip -9 > "${DB_TMP}"

chmod 600 "${DB_TMP}"
mv -f "${DB_TMP}" "${DB_ARCHIVE}"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 2) 업로드 이미지 백업 시작 -> ${UPLOAD_ARCHIVE}"
mkdir -p "${UPLOAD_SRC}"
TAR_RC=0
tar -czf "${UPLOAD_TMP}" -C "${UPLOAD_SRC}" . || TAR_RC=$?
if [[ "$TAR_RC" -eq 1 ]]; then
  echo "[WARN] tar 실행 중 업로드 디렉터리 변경 감지(exit 1) — 아카이브는 계속 진행합니다." >&2
elif [[ "$TAR_RC" -ne 0 ]]; then
  echo "[ERROR] 업로드 이미지 아카이브 실패 (tar exit ${TAR_RC})" >&2
  exit "$TAR_RC"
fi
chmod 600 "${UPLOAD_TMP}"
mv -f "${UPLOAD_TMP}" "${UPLOAD_ARCHIVE}"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 3) ${RETENTION_DAYS}일 초과 백업 정리"
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name "db-*.sql.gz" -o -name "uploads-*.tar.gz" \) -mtime +"$((RETENTION_DAYS - 1))" -delete

if [[ -n "${OFFSITE_BACKUP_DIR:-}" ]]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] 4) 외부 저장소(NAS/별도 디스크) 동기화 -> ${OFFSITE_BACKUP_DIR}"
  mkdir -p "${OFFSITE_BACKUP_DIR}"
  cp -p "${DB_ARCHIVE}" "${UPLOAD_ARCHIVE}" "${OFFSITE_BACKUP_DIR}/"
  find "${OFFSITE_BACKUP_DIR}" -maxdepth 1 -type f \( -name "db-*.sql.gz" -o -name "uploads-*.tar.gz" \) -mtime +"$((RETENTION_DAYS - 1))" -delete
else
  echo "[WARN] OFFSITE_BACKUP_DIR 미설정: NFR-016 충족을 위해 운영 VM 외부 저장소(NAS/다른 디스크) 경로를 설정하세요."
fi

# 홈 화면 실시간 백업 상태 표시용 마커 기록 (권한 문제 등으로 실패해도 백업 본작업은 중단하지 않음)
APP_LOG_DIR="${HOST_APP_LOG_DIR:-./data/logs/app}"
BACKUP_MARKER_TMP="${APP_LOG_DIR}/last-backup.txt.tmp"
if mkdir -p "${APP_LOG_DIR}" 2>/dev/null \
  && date '+%Y-%m-%dT%H:%M:%S' > "${BACKUP_MARKER_TMP}" 2>/dev/null \
  && chmod 644 "${BACKUP_MARKER_TMP}" 2>/dev/null \
  && mv -f "${BACKUP_MARKER_TMP}" "${APP_LOG_DIR}/last-backup.txt" 2>/dev/null; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] 5) 백업 상태 마커 기록 완료 -> ${APP_LOG_DIR}/last-backup.txt"
else
  rm -f "${BACKUP_MARKER_TMP}" 2>/dev/null || true
  echo "[WARN] 백업 상태 마커(${APP_LOG_DIR}/last-backup.txt) 기록 실패 — 권한(uid 1001)을 확인하세요. 백업 파일은 정상 생성되었습니다." >&2
fi

# 6) 외부 백업 감시(Healthchecks.io 등) 성공 핑 전송 (선택 · .env 미설정 시 건너뜀 · 실패해도 백업은 성공 종료)
if [[ -n "${HEALTHCHECKS_PING_URL:-}" ]]; then
  if curl -fsS -m 10 --retry 3 "${HEALTHCHECKS_PING_URL}" >/dev/null 2>&1; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 6) Healthchecks 핑 전송 완료"
  else
    echo "[WARN] Healthchecks 핑 전송 실패 — 백업 본작업은 정상 완료되었습니다." >&2
  fi
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] 백업 완료"
ls -lh "$BACKUP_DIR"
