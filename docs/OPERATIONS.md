# 홈랩 웹사이트 배포·운영 및 장애 대응 가이드 (M4)

- **대상 환경:** Proxmox VE(`pve01`) → Ubuntu Server VM → Docker Compose (`nginx` + `app` + `db`)
- **관련 요구사항:** `NFR-004 ~ NFR-006`, `NFR-012 ~ NFR-020`
- **작성일:** 2026-12-07

---

## 1. Ubuntu Server VM 초기 배포 절차

### 1.1 방화벽 및 포트 정책 (`NFR-020`)
외부 인터넷에는 **Nginx 80/443만 공개**하되, Cloudflare Proxy 뒤에 운영할 때는 원본 집 IP로 직접 접속해 Cloudflare WAF·Access를 우회하지 못하도록 **Cloudflare 공식 IP 대역만 80/443을 허용**하거나 **Cloudflare Tunnel**을 사용하는 것을 권장합니다. MariaDB(`3306`), Spring Boot(`8080`), Proxmox UI(`8006`), SSH(`22`)는 내부망/VPN에서만 접근합니다.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
# SSH는 내부망 대역(예: 192.168.10.0/24)만 허용
sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp
sudo ufw enable
sudo ufw status verbose
```

> **주의 (Docker + UFW 우회):** Docker가 `ports: ["80:80", "443:443"]`로 발행한 포트는 호스트 `iptables`의 `DOCKER`/`PREROUTING` 체인을 직접 타기 때문에 기본 `ufw` 규칙을 우회할 수 있습니다. Proxmox VM 방화벽(또는 공유기 ACL / `DOCKER-USER` 체인)에서 Cloudflare 공식 IP 대역(`infra/nginx/nginx.conf` 참고)만 허용하거나 Cloudflare Tunnel을 적용한 뒤, **반드시 외부망(모바일 데이터 등)에서 `https://<집_공인_IP>`로 직접 접속해 차단되는지 확인**하세요.

### 1.2 코드 클론 및 `.env` 설정 (`NFR-004`)
```bash
sudo mkdir -p /opt/homelab-web && sudo chown "$USER:$USER" /opt/homelab-web
git clone https://github.com/bawool-dev/homelab-web.git /opt/homelab-web
cd /opt/homelab-web

cp .env.example .env
chmod 600 .env
nano .env   # DOMAIN_NAME, CERTBOT_EMAIL, DB_PASSWORD, DB_ROOT_PASSWORD, ADMIN_INITIAL_PASSWORD 입력
chmod +x infra/scripts/*.sh
```

> **주의:** Windows에서 커밋된 `.sh` 파일에 CRLF가 섞여 있을 경우 최초 1회 `sed -i 's/\r$//' infra/scripts/*.sh`를 실행하세요.

### 1.3 최초 HTTPS 인증서 발급 및 기동 (`NFR-005`)
```bash
./infra/scripts/init-letsencrypt.sh
```
이후 코드 업데이트 배포는 아래 명령어 한 줄로 진행합니다.
```bash
git pull origin main
./infra/scripts/deploy.sh
```

---

## 2. 정기 작업 등록 (인증서 갱신 · DB/파일 백업 · VM 백업)

### 2.1 Cron 등록 (`NFR-006`, `NFR-016`, `NFR-017`)
```bash
crontab -e
```
아래 2줄을 추가합니다:
```cron
# 매일 새벽 02:00 MariaDB + 업로드 이미지 백업 (7일 보관 + 외부 저장소 복사)
0 2 * * * /opt/homelab-web/infra/scripts/backup.sh >> /var/log/homelab-backup.log 2>&1

# 매일 새벽 03:30 Let's Encrypt 인증서 갱신 체크 및 Nginx 무중단 reload
30 3 * * * /opt/homelab-web/infra/scripts/renew-cert.sh >> /var/log/homelab-certbot.log 2>&1
```

### 2.2 Proxmox VE 주간 VM 백업 (`NFR-018`)
- Proxmox 웹 UI (`Datacenter → Backup → Add`)에서 설정:
  - **Node:** `pve01`, **VM:** Ubuntu Server 웹 VM 선택
  - **Schedule:** 매주 일요일 `04:00`
  - **Mode:** `Snapshot`, **Compression:** `ZSTD`
  - **Retention:** `Keep Last = 4` (최근 4주분 보관)
  - **Storage:** 운영 VM 디스크와 분리된 백업 스토리지/NAS

### 2.3 Nginx 호스트 로그 로테이션 등록 (`logrotate`)
```bash
sudo cp /opt/homelab-web/infra/logrotate/homelab-nginx /etc/logrotate.d/homelab-nginx
sudo logrotate -d /etc/logrotate.d/homelab-nginx
```

### 2.4 외부 감시(UptimeRobot · Healthchecks.io) 및 Cloudflare Access 관리자 보호
1. **외부 가용성 감시 (UptimeRobot 등)**
   - 집 서버가 꺼지면 내부 모니터링도 함께 중단되므로, 외부 서비스에서 `https://<DOMAIN>/`을 5분 간격으로 점검하고 장애 시 휴대폰/이메일 알림을 받습니다.
2. **백업 성공 감시 (Healthchecks.io)**
   - Healthchecks.io에서 일일 체크(예: Period 1 day, Grace 2 hours)를 생성해 `.env`의 `HEALTHCHECKS_PING_URL`에 등록합니다.
   - `backup.sh`는 DB·업로드 백업, 보관 정리, 외부 NAS 복사까지 모두 끝난 뒤에만 핑을 보내며, 핑 전송이 실패해도 백업 본작업은 정상 성공으로 종료됩니다.
3. **Cloudflare Access로 관리자 2중 보호 (외부 접속 허용 + 계정 잠금 공격 차단)**
   - `/admin` 화면만 보호하면 공격자가 `/api/v1/auth/login`에 직접 POST를 보내 5회 실패 잠금을 유발할 수 있습니다.
   - 반드시 아래 **3개 경로를 함께** Cloudflare Access Application 정책(본인 이메일 OTP 허용)으로 보호하세요:
     - `/admin*`
     - `/api/v1/admin/*`
     - `/api/v1/auth/login`
   - 위 1.1항의 원본 집 IP 직접 접속 차단과 함께 적용해야 Cloudflare 우회를 완전히 막을 수 있습니다.

---

## 3. 장애 대응 체크리스트 (`NFR-015`)

서비스 접속 불가 시 아래 **5단계 순서**로 점검합니다.

### Step 1. Proxmox VM 상태 확인
- Proxmox UI 또는 호스트에서 VM 실행 상태·CPU/메모리·디스크 사용률(`df -h`) 확인.

### Step 2. Docker 컨테이너 상태 및 헬스체크
```bash
cd /opt/homelab-web
docker compose ps
```
- `homelab-db`, `homelab-app`, `homelab-nginx` 모두 `Up (healthy)` 또는 `Up`인지 확인.
- 중지된 컨테이너가 있으면 즉시 기동:
  ```bash
  docker compose up -d
  ```

### Step 3. Nginx 설정 및 로그 확인
```bash
docker compose exec nginx nginx -t
docker compose logs --tail=100 nginx
```
- 502 Bad Gateway → `app` 컨테이너 기동 여부 확인.
- 429 Too Many Requests → `login_limit`/`admin_limit` Rate Limit 동작 확인.

### Step 4. Spring Boot 애플리케이션 로그 및 내부 헬스체크
```bash
docker compose exec -T app curl -fsS http://localhost:8080/actuator/health
docker compose logs --tail=200 app
tail -n 200 data/logs/app/homelab-web.log
```

### Step 5. MariaDB 상태 및 연결 확인
```bash
docker compose logs --tail=100 db
docker compose exec -T db healthcheck.sh --connect --innodb_initialized
```
- 복구 불가능한 DB 손상 시 최신 백업으로 복원 후 원인·조치 내용을 IT Lab 트러블슈팅 글로 기록합니다.

---

## 4. M4 인수·보안 검증 명령어 모음

| 검증 항목 | 명령어 | 기대 결과 |
| --- | --- | --- |
| **HTTP → HTTPS 301 (`NFR-005`)** | `curl -I http://<DOMAIN>` | `301 Moved Permanently` → `https://<DOMAIN>/` |
| **TLS 1.0/1.1 차단 (`NFR-005`)** | `curl --tls-max 1.1 https://<DOMAIN>` | TLS 핸드셰이크 실패 |
| **Actuator 외부 차단 (`NFR-013`)** | `curl -i https://<DOMAIN>/actuator/health` | `403 Forbidden` |
| **Rate Limit 확인 (`NFR-019`)** | 짧은 시간 내 `/api/v1/auth/login` 10회 연속 요청 | `429 Too Many Requests` |
| **포트 외부 비노출 (`NFR-020`)** | 외부망에서 `nmap -p 22,80,443,3306,8006,8080 <PUBLIC_IP>` | `80`, `443`만 `open` |
| **인증서 갱신 드라이런 (`NFR-006`)** | `docker compose --profile certbot run --rm certbot renew --dry-run` | `Congratulations, all simulated renewals succeeded` |
| **컨테이너 자동 복구 (`NFR-013`)** | `docker kill homelab-app && sleep 5 && docker compose ps` | 자동 재시작 후 `Up (healthy)` 복구 |
| **백업·복구 리허설 (`NFR-017`)** | `./infra/scripts/backup.sh && ./infra/scripts/restore-rehearsal.sh /var/backups/homelab-web/db-<DATE>.sql.gz /var/backups/homelab-web/uploads-<DATE>.tar.gz` | 6개 테이블 행 수 확인 + 업로드 파일 복원 성공 |
