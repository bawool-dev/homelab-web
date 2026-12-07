#!/usr/bin/env bash
# 수동 배포 스크립트 (1차 MVP: CI/CD 자동화 대신 안전한 검증 포함 수동 배포)
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

if [[ ! -f .env ]]; then
  echo "[ERROR] .env 파일이 없습니다. .env.example을 복사해 설정하세요." >&2
  exit 1
fi

echo "[1/4] 최신 코드 반영 확인 (git status)"
git status --short

echo "[2/4] 컨테이너 이미지 빌드 (backend + frontend)"
docker compose build --pull

echo "[3/4] 컨테이너 기동 및 갱신"
docker compose up -d --remove-orphans

echo "[4/4] 헬스체크 및 서비스 상태 확인"
docker compose ps
docker compose exec -T app curl -fsS http://localhost:8080/actuator/health
echo ""
echo "[OK] 배포 완료"
