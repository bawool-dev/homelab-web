#!/usr/bin/env bash
# 수동 배포 스크립트 (1차 MVP: CI/CD 자동화 대신 안전한 검증 포함 수동 배포)
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

if [[ ! -f .env ]]; then
  echo "[ERROR] .env 파일이 없습니다. .env.example을 복사해 설정하세요." >&2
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

# source .env 대신 헬스체크에 필요한 DOMAIN_NAME만 안전하게 추출 (비밀번호 이스케이프 왜곡 및 Compose env 덮어쓰기 방지)
DOMAIN_NAME="$(read_env_var DOMAIN_NAME "")"

echo "[1/5] 최신 코드 반영 확인 (git status)"
git status --short

echo "[2/5] 컨테이너 이미지 빌드 (backend + frontend)"
docker compose build --pull

echo "[3/5] 컨테이너 기동 및 갱신"
docker compose up -d --remove-orphans

echo "[4/5] Nginx 강제 재기동 (마운트 설정 반영 및 app 컨테이너 IP 캐시 갱신)"
docker compose up -d --no-deps --force-recreate nginx

echo "[5/5] 헬스체크 및 서비스 상태 확인 (app + Nginx 프록시 경유)"
docker compose ps
echo "Runtime JDK/JRE version (CVE-2026-114938 패치 확인: 21.0.13.1+2 이상 권장):"
docker compose exec -T app java -version 2>&1 || true
docker compose exec -T app curl -fsS http://localhost:8080/actuator/health
echo ""
if [[ -n "${DOMAIN_NAME:-}" ]]; then
  curl -fsSk --retry 10 --retry-delay 1 --retry-all-errors \
    --resolve "${DOMAIN_NAME}:443:127.0.0.1" \
    "https://${DOMAIN_NAME}/api/v1/ai/status" >/dev/null
  echo "[OK] Nginx -> app 프록시 경유 헬스체크 통과 (Host/SNI: ${DOMAIN_NAME})"
fi
echo "[OK] 배포 완료"
