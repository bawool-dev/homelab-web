#!/usr/bin/env bash
# GHCR 단방향 Pull 자동/수동 배포 스크립트 (Public 저장소 최고 보안 CD)
# - 아웃바운드 443(HTTPS)으로만 ghcr.io 새 이미지를 조회·반영 (인바운드 포트 개방 0개 · RCE 표면 0개)
# - 이미지 변경이 없으면 즉시 종료 (불필요한 재기동·로그 스팸 없음)
# - 새 이미지 감지 시: 직전 이미지 백업 태그 → 선택적 DB 백업 → 무중단 갱신 → 헬스체크 → 실패 시 자동 롤백
#
# 사용법:
#   ./infra/scripts/pull-deploy.sh          # 변경 감지 시에만 배포 (Cron 5분 주기 권장)
#   ./infra/scripts/pull-deploy.sh --force  # 이미지 동일해도 강제 재기동 검증
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

FORCE_DEPLOY="false"
if [[ "${1:-}" == "--force" ]]; then
  FORCE_DEPLOY="true"
fi

if [[ ! -f .env ]]; then
  echo "[ERROR] .env 파일이 없습니다. .env.example을 복사해 설정하세요." >&2
  exit 1
fi

# Cron 중복 실행 방지 (이미 배포 중이면 조용히 종료; /tmp 대신 프로젝트 내부 파일 사용)
LOCK_FILE="${PULL_DEPLOY_LOCK:-${PROJECT_DIR}/.pull-deploy.lock}"
FAILED_STATE_FILE="${PULL_DEPLOY_FAILED_STATE:-${PROJECT_DIR}/.pull-deploy-failed}"
ROLLBACK_APP_TAG="homelab-rollback-app:prev"
ROLLBACK_NGINX_TAG="homelab-rollback-nginx:prev"
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  exit 0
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

DOMAIN_NAME="$(read_env_var DOMAIN_NAME "")"
APP_IMAGE="$(read_env_var GHCR_APP_IMAGE "ghcr.io/bawool-dev/homelab-web-app:latest")"
NGINX_IMAGE="$(read_env_var GHCR_NGINX_IMAGE "ghcr.io/bawool-dev/homelab-web-nginx:latest")"
PULL_DEPLOY_BACKUP="$(read_env_var PULL_DEPLOY_BACKUP "true")"

COMPOSE_CMD=(docker compose -f docker-compose.yml -f docker-compose.ghcr.yml)

image_id_of() {
  docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true
}

PREV_APP_ID="$(image_id_of "$APP_IMAGE")"
PREV_NGINX_ID="$(image_id_of "$NGINX_IMAGE")"

# 1) 아웃바운드 단방향 Pull로 최신 이미지 다이제스트 확인
"${COMPOSE_CMD[@]}" pull --quiet app nginx

NEW_APP_ID="$(image_id_of "$APP_IMAGE")"
NEW_NGINX_ID="$(image_id_of "$NGINX_IMAGE")"
CANDIDATE_SIGNATURE="${NEW_APP_ID}|${NEW_NGINX_ID}"

if [[ "$FORCE_DEPLOY" != "true" && -n "$PREV_APP_ID" && -n "$PREV_NGINX_ID" \
      && "$PREV_APP_ID" == "$NEW_APP_ID" && "$PREV_NGINX_ID" == "$NEW_NGINX_ID" ]]; then
  exit 0
fi

# 직전 롤백된 불량 이미지 조합은 새 이미지가 게시되거나 --force 실행 전까지 5분 Cron 무한 재시도를 방지합니다.
if [[ "$FORCE_DEPLOY" != "true" && -f "$FAILED_STATE_FILE" \
      && "$(cat "$FAILED_STATE_FILE" 2>/dev/null || true)" == "$CANDIDATE_SIGNATURE" ]]; then
  if [[ -n "$(image_id_of "$ROLLBACK_APP_TAG")" && -n "$(image_id_of "$ROLLBACK_NGINX_TAG")" ]]; then
    docker tag "$ROLLBACK_APP_TAG" "$APP_IMAGE" >/dev/null 2>&1 || true
    docker tag "$ROLLBACK_NGINX_TAG" "$NGINX_IMAGE" >/dev/null 2>&1 || true
  fi
  exit 0
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] [1/5] 새 GHCR 이미지 감지 — 배포 시작"
echo "  app  : ${PREV_APP_ID:-<none>} -> ${NEW_APP_ID}"
echo "  nginx: ${PREV_NGINX_ID:-<none>} -> ${NEW_NGINX_ID}"

# 2) 자동 롤백용 직전 정상 이미지 태그 보존
CAN_ROLLBACK="false"
if [[ -n "$PREV_APP_ID" && -n "$PREV_NGINX_ID" ]]; then
  docker tag "$PREV_APP_ID" "$ROLLBACK_APP_TAG"
  docker tag "$PREV_NGINX_ID" "$ROLLBACK_NGINX_TAG"
  CAN_ROLLBACK="true"
fi

# 3) 배포 직전 안전 백업 (Flyway 마이그레이션/스키마 변경 대비)
if [[ "$PULL_DEPLOY_BACKUP" == "true" && -x "$PROJECT_DIR/infra/scripts/backup.sh" ]]; then
  echo "[2/5] 배포 직전 안전 백업 실행 (PULL_DEPLOY_BACKUP=true)"
  "$PROJECT_DIR/infra/scripts/backup.sh"
else
  echo "[2/5] 배포 직전 백업 건너뜀 (PULL_DEPLOY_BACKUP=${PULL_DEPLOY_BACKUP})"
fi

# 4) 사전 빌드 이미지 기반 무중단 컨테이너 갱신 (로컬 빌드 없음)
echo "[3/5] 컨테이너 기동 및 갱신 (--no-build)"
"${COMPOSE_CMD[@]}" up -d --no-build --remove-orphans
"${COMPOSE_CMD[@]}" up -d --no-build --no-deps --force-recreate nginx

# 5) 헬스체크 (최대 90초 대기) — 실패 시 직전 이미지로 자동 롤백
verify_health() {
  local attempts=30
  for ((i = 1; i <= attempts; i++)); do
    if docker compose exec -T app curl -fsS http://localhost:8080/actuator/health >/dev/null 2>&1; then
      if [[ -z "${DOMAIN_NAME:-}" ]] || curl -fsSk --max-time 5 \
           --resolve "${DOMAIN_NAME}:443:127.0.0.1" \
           "https://${DOMAIN_NAME}/api/v1/ai/status" >/dev/null 2>&1; then
        return 0
      fi
    fi
    sleep 3
  done
  return 1
}

echo "[4/5] 헬스체크 대기 중 (app + Nginx 프록시 경유)..."
if ! verify_health; then
  echo "[ERROR] 새 이미지 헬스체크 실패!" >&2
  printf '%s\n' "$CANDIDATE_SIGNATURE" > "$FAILED_STATE_FILE"
  docker compose logs --tail=60 app >&2 || true
  if [[ "$CAN_ROLLBACK" == "true" ]]; then
    echo "[ROLLBACK] 직전 정상 이미지로 자동 롤백 실행 중..." >&2
    docker tag "$ROLLBACK_APP_TAG" "$APP_IMAGE"
    docker tag "$ROLLBACK_NGINX_TAG" "$NGINX_IMAGE"
    "${COMPOSE_CMD[@]}" up -d --no-build --force-recreate app nginx
    echo "[ROLLBACK] 직전 이미지 복구 완료 — 원인 로그를 확인하세요. (동일 불량 이미지 재시도는 자동 보류됩니다)" >&2
  fi
  exit 1
fi

rm -f "$FAILED_STATE_FILE"

echo "[5/5] 배포 검증 및 오래된 미사용 이미지 정리"
"${COMPOSE_CMD[@]}" ps
echo "Runtime JDK/JRE version:"
docker compose exec -T app java -version 2>&1 || true
docker image prune -f --filter "until=72h" >/dev/null 2>&1 || true
echo "[OK] GHCR 단방향 Pull 배포 완료 ($(date '+%Y-%m-%d %H:%M:%S'))"
