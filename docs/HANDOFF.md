# 다른 컴퓨터(Antigravity) 이어받기 가이드 (HANDOFF)

이 문서는 다른 PC에서 GitHub 저장소를 클론(또는 `git pull`)한 뒤 **Antigravity로 즉시 작업을 이어가기 위한 최신 인수인계 가이드**입니다.

- **최종 갱신일:** 2026-12-29
- **기준 커밋:** `93e1bec` (`main` 브랜치 · Public 저장소)
- **Live 사이트:** `https://bwlab.dev`
- **GitHub 저장소:** `https://github.com/bawool-dev/homelab-web.git`
- **노션 워크스페이스 폴더:** `HomeLab` (Page ID: `42fcfd70-ef34-813c-ad84-c81668f81561`)

---

## 1. 새 컴퓨터 초기 세팅 (5분)

### 1.1 필수 설치 도구
- **Git**
- **JDK 21 LTS** (Eclipse Temurin `21.0.13.1+2` 이상 권장 — Gradle `9.9.4`는 `backend/gradlew` 래퍼 포함)
- **Node.js 22 LTS** (`npm` 포함)

### 1.2 클론 및 Git 작성자 설정
```bash
git clone https://github.com/bawool-dev/homelab-web.git
cd homelab-web

# 기존 커밋과 동일한 작성자 정보 유지 (noreply 이메일)
git config user.name "BW"
git config user.email "361350616+bawool-dev@users.noreply.github.com"

# 프론트엔드 의존성 설치
cd frontend
npm ci        # Windows PowerShell 실행 정책 오류 시: npm.cmd ci
```

---

## 2. 로컬 동작 검증 및 화면 프리뷰 (총 111건 자동화 테스트)

MariaDB가 없는 개발 PC에서도 내장 H2(MariaDB 호환 모드)로 전체 테스트와 실시간 화면 프리뷰를 바로 실행할 수 있습니다.

### 2.1 백엔드 통합 테스트 (48건 · CI 동일 `en_US + UTC` 환경)
```bash
# Linux / macOS / Git Bash
cd backend && JAVA_TOOL_OPTIONS="-Duser.timezone=UTC -Duser.language=en -Duser.country=US" ./gradlew test --no-daemon

# Windows PowerShell
cd backend
$env:JAVA_TOOL_OPTIONS="-Duser.timezone=UTC -Duser.language=en -Duser.country=US"
.\gradlew.bat test --no-daemon
```

### 2.2 프론트엔드 타입 체크 · Vitest 회귀 테스트 (51건) · 프로덕션 빌드
```bash
cd frontend
npm run typecheck && npm test && npm run build
# Windows PowerShell: npm.cmd run typecheck; npm.cmd test; npm.cmd run build
```

### 2.3 Cloudflare Workers 엣지 폴백 테스트 (12건)
```bash
node --test infra/cloudflare/offline-fallback-worker.test.mjs
```

### 2.4 로컬 실시간 화면 프리뷰 (터미널 2개)
```bash
# 터미널 1: 백엔드 H2 프리뷰 서버 (http://localhost:8080, 샘플 데이터 자동 적재)
cd backend && ./gradlew bootRunLocal

# 터미널 2: React 개발 서버 (http://localhost:5173)
cd frontend && npm run dev
```
- **로컬 H2 프리뷰 전용 계정:** `admin` / `LocalPreview123!` *(운영 `bootJar`에는 미포함)*

---

## 3. 새 컴퓨터 Antigravity에서 바로 이어가기

1. Antigravity에서 `homelab-web` 폴더를 **워크스페이스(Open Folder)**로 엽니다. *(루트의 `AGENTS.md`가 프로젝트 규칙을 자동 로드합니다.)*
2. 노션 MCP 플러그인이 연결되어 있는지 확인합니다.
3. 새 대화창에 아래 한 줄을 입력해 시작합니다:

```text
docs/HANDOFF.md, docs/CONTEXT.md와 노션 HomeLab(42fcfd70-ef34-813c-ad84-c81668f81561) 최신 체크리스트를 보고 다음 작업을 이어가자.
```

---

## 4. 현재 프로젝트 진행 현황 (2026-12-29 기준)

### 완료된 핵심 마일스톤
- **[완료] 실운영 웹 플랫폼 & 로컬 LLM 구축:** Proxmox `VM 100`(Nginx · Spring Boot · MariaDB 11.4) + 사설 LAN `CT 101`(Magnitude `0.3.48` · `Gemma 4 26B A4B`), Cloudflare Proxy(`Full strict`) · Access 2FA · Workers 503 엣지 폴백, `DOCKER-USER` Cloudflare 전용 방화벽
- **[완료] 5차 보안·안정성 코드 감사 & CI SSE 레이스 해결 (`f7dbfbe`):** `SseEmitter` 초기 `:open` 동기 커밋, 경계 태그 프롬프트 인젝션 차단, IPv6 `/64` 한도 정규화, 로그아웃/401 비공개 `sessionStorage` 정리, `backup.sh` `umask 077`, `nginx` 헬스체크
- **[완료] Spring Boot `4.2.1` · Jackson 3 · Hibernate 7 · Gradle `9.9.4` · Java 21 `noble` (`33ab08b`):** 3.4/3.5 OSS EOL 및 `CVE-2026-114938`("Java4Shell") 대응, 10개 `@Entity` 사전 감사 완료 *(안전 롤백 지점: `27a5687`)*
- **[완료] 자동화 테스트 111건 + GHCR 단방향 Pull CD (`b6f29ba`, `93e1bec`):** GitHub Actions 4잡(`Backend 48` + `Frontend 51` + `Edge Worker 12` + `Publish GHCR Images`) 전원 통과, `docker-compose.ghcr.yml` + `infra/scripts/pull-deploy.sh`(선행 백업 + 90초 헬스체크 + 자동 롤백) 구축 완료
- **[완료] 포트폴리오·문서·면접 준비:** `README.md` 리뉴얼, 10테이블 ERD([ERD.md](ERD.md) · [homelab-erd.html](homelab-erd.html)) 동기화, 루이 표기(`루이`) 및 호칭(`형/형아`) 통일(`7a0fdca`, `7633203`), 노션 IT Lab 등록 예정 글 2편 및 이직 면접 Q&A 44선 작성 완료

### 남은 작업 (집 서버 `ubuntu-web01`에서 이어갈 순서)
상세 실행 명령어는 노션 **`집 서버(ubuntu-web01) 적용 체크리스트 — 2026-12-29 작업분 일괄 반영`**(`445cfd70-ef34-8131-b606-e8e7df6bb055`)에 정리되어 있습니다:

1. **GitHub Packages 공개 전환 (1분):** `homelab-web-app`, `homelab-web-nginx` Public 설정 *(또는 `read:packages` 전용 토큰 로그인)*
2. **집 서버 최초 GHCR 배포 & Hibernate 7 검증:** `git pull --ff-only origin main && ./infra/scripts/pull-deploy.sh --force` → `docker compose logs --tail=80 app`에서 Flyway · `ddl-auto: validate` · `java -version (21.0.13.1+)` 확인 *(비상 롤백: `git checkout 27a5687 && ./infra/scripts/deploy.sh`)*
3. **5분 자동 배포 Cron 등록:** `*/5 * * * * /opt/homelab-web/infra/scripts/pull-deploy.sh >> /var/log/homelab-pull-deploy.log 2>&1`
4. **잔여 실운영 인프라 & 고도화:** Cloudflare DDNS(§2.2), 이중 공유기 외부 점검(§2.3/§2.6), `certbot --dry-run` · `restore-rehearsal.sh` · `vzdump`(§2.4), `UptimeRobot` + `Healthchecks.io`(§2.9), `CT 101` 20문항 벤치마크 & `k6` 부하 테스트(§2.10), `06. 가상화 전산실 및 통합 관제` Phase 1~4

---

## 5. 노션 `HomeLab` 문서 인덱스 (7대 폴더 체계)

| 구분 / 문서명 | 페이지 ID |
| --- | --- |
| **HomeLab (최상위 허브)** | `42fcfd70-ef34-813c-ad84-c81668f81561` |
| `01. 설계 및 명세` | `43fcfd70-ef34-81ba-97ff-c2c054934650` |
| `02. 실서버 운영 및 인프라` | `436cfd70-ef34-8199-b77d-ef6a95a56724` |
| └ 실운영 보안·안정성 점검 체크리스트 | `436cfd70-ef34-8119-aa1b-d6b45e738955` |
| └ 집 서버(ubuntu-web01) 적용 체크리스트 (2026-12-29) | `445cfd70-ef34-8131-b606-e8e7df6bb055` |
| └ 홈랩 로컬 서버 GitHub CI/CD 도입 검토 (GHCR 가이드) | `444cfd70-ef34-81e8-872e-e03db3361d06` |
| `03. 게시글 콘텐츠 기획` (발행 로드맵 · 등록 예정 글 포함) | `43fcfd70-ef34-819a-bfbc-fd6b3717166f` |
| `04. 코드 학습` | `430cfd70-ef34-8110-a12c-f52190faa71b` |
| `05. 개발 마일스톤 아카이브` | `43fcfd70-ef34-814d-ae9c-f9ff1045f304` |
| `06. 가상화 전산실 및 통합 관제` | `440cfd70-ef34-8115-b76a-d229c54bdf84` |
| `07. 이직 · 면접 준비` (포트폴리오 요약 & 면접 Q&A 44선) | `445cfd70-ef34-8144-88f7-c8a852d66ae5` |

---

## 6. 보안 주의사항 (`NFR-004`)
- `.env` 및 `application-local.yml`은 Git에 포함되지 않습니다. 실서버나 MariaDB 연동 시 `.env.example`을 복사해 `.env`를 생성(`chmod 600 .env`)하고 절대 커밋하지 마세요.
- 쉘 스크립트에서 `source .env`를 사용하지 말고 `read_env_var` 파서를 유지하세요.
