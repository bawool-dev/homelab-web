#!/usr/bin/env bash
# Let's Encrypt 인증서 자동 갱신 + Nginx 무중단 reload 스크립트 (NFR-006)
# cron 예시 (매일 새벽 03:30): 30 3 * * * /opt/homelab-web/infra/scripts/renew-cert.sh >> /var/log/homelab-certbot.log 2>&1
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$PROJECT_DIR"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] certbot renew 시작"
docker compose --profile certbot run --rm certbot renew --quiet
docker compose exec -T nginx nginx -s reload
echo "[$(date '+%Y-%m-%d %H:%M:%S')] certbot renew 및 Nginx reload 완료"
