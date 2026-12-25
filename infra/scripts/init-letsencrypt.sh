#!/usr/bin/env bash
# 최초 Let's Encrypt 인증서 발급 스크립트 (NFR-005)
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

DOMAIN_NAME="$(read_env_var DOMAIN_NAME "")"
CERTBOT_EMAIL="$(read_env_var CERTBOT_EMAIL "")"
HOST_CERTBOT_CONF="$(read_env_var HOST_CERTBOT_CONF "./data/certbot/conf")"
HOST_CERTBOT_WWW="$(read_env_var HOST_CERTBOT_WWW "./data/certbot/www")"

: "${DOMAIN_NAME:?DOMAIN_NAME을 .env에 설정하세요.}"
: "${CERTBOT_EMAIL:?CERTBOT_EMAIL을 .env에 설정하세요.}"

mkdir -p "${HOST_CERTBOT_CONF}" "${HOST_CERTBOT_WWW}"

echo "[1/4] 임시 HTTP(80) 설정으로 Nginx 기동 (Git 추적 템플릿 미변경)"
TMP_BOOTSTRAP_DIR="$(mktemp -d /tmp/homelab-nginx-bootstrap.XXXXXX)"
TMP_OVERRIDE_FILE="${TMP_BOOTSTRAP_DIR}/compose.bootstrap.yml"
mkdir -p "${TMP_BOOTSTRAP_DIR}/templates"
cp infra/nginx/http-bootstrap.conf.template "${TMP_BOOTSTRAP_DIR}/templates/default.conf.template"

cat > "${TMP_OVERRIDE_FILE}" <<EOF
services:
  nginx:
    volumes:
      - ${TMP_BOOTSTRAP_DIR}/templates:/etc/nginx/templates:ro
EOF

BOOTSTRAP_COMPLETED=false
cleanup() {
  if [[ "${BOOTSTRAP_COMPLETED}" != "true" ]]; then
    echo "[WARN] 인증서 발급 미완료 — 임시 부트스트랩 Nginx 컨테이너를 정리합니다." >&2
    docker compose rm -sf nginx >/dev/null 2>&1 || true
  fi
  rm -rf "${TMP_BOOTSTRAP_DIR}"
}
trap cleanup EXIT

docker compose up -d db app
docker compose -f docker-compose.yml -f "${TMP_OVERRIDE_FILE}" up -d --no-deps --force-recreate nginx

echo "[2/4] Let's Encrypt 인증서 발급 요청 ($DOMAIN_NAME)"
docker compose --profile certbot run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  --email "$CERTBOT_EMAIL" \
  --agree-tos --no-eff-email \
  -d "$DOMAIN_NAME"

echo "[3/4] Nginx 재시작 (운영 HTTPS 템플릿 활성화)"
docker compose up -d --no-deps --force-recreate nginx
BOOTSTRAP_COMPLETED=true

echo "[4/4] 임시 부트스트랩 리소스 정리"
cleanup
trap - EXIT
echo "[OK] HTTPS 인증서 발급 및 적용 완료: https://${DOMAIN_NAME}"
