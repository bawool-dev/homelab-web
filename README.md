# BW.lab — Self-Hosted Homelab Platform, Tech Blog & Private Local LLM

[![CI](https://github.com/bawool-dev/homelab-web/actions/workflows/ci.yml/badge.svg)](https://github.com/bawool-dev/homelab-web/actions/workflows/ci.yml)

![BW.lab Preview](frontend/public/og-cover.png)

클라우드 SaaS나 외부 LLM API에 의존하지 않고, **집 물리 서버(Proxmox VE + Docker Compose + Nginx + Cloudflare + 사설망 로컬 LLM)** 위에서 직접 설계·운영하는 풀스택 웹 플랫폼입니다.  
공개 포트폴리오·기술 블로그(IT Lab)·공개 RAG 챗봇과 **외부 유출 0건의 관리자 전용 Private Local AI 비서**를 단일 코드베이스 안에서 3계층 보안 경계로 분리 운영합니다.

- **Live Site:** [https://bwlab.dev](https://bwlab.dev)
- **운영 철학:** *"동작하는 기능 구현"*에서 멈추지 않고 **동시성 제어 · 보안 감사 · 장애 복원력 · 백업/복구 리허설 · 자동화 테스트**까지 실운영 기준으로 검증하고 기록합니다.

---

## At a Glance (30초 핵심 지표)

| 영역 | 핵심 성과 · 검증 지표 | 근거 / 구현 위치 |
| --- | --- | --- |
| **로컬 AI & 격리** | 외부 LLM API 비용 **0원** · 비공개 데이터 외부 전송 **0건** (사설망 LXC `Gemma 4 26B A4B`) | [AiBuddyService.java](backend/src/main/java/com/homelab/web/domain/ai/AiBuddyService.java), [AdminAiAssistantService.java](backend/src/main/java/com/homelab/web/domain/ai/AdminAiAssistantService.java) |
| **테스트 & CI** | 자동화 테스트 **111건 통과** (백엔드 통합 **48** + 프론트 Vitest **51** + Edge Worker **12**), GitHub Actions CI 자동 검증 | [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| **프론트 최적화** | 초기 JS 번들 **`1,003 kB → 134 kB` (86.6%↓)**, 이미지 17종 WebP **`882 KB → 129 KB` (85.3%↓)** | [vite.config.ts](frontend/vite.config.ts), [App.tsx](frontend/src/App.tsx) |
| **장애 복원력** | **3계층 에러 복구**: Cloudflare Workers 엣지 503 폴백(25 KB, 외부요청 0) + Nginx 커스텀 에러 + React ErrorBoundary | [offline-fallback-worker.js](infra/cloudflare/offline-fallback-worker.js), [default.conf.template](infra/nginx/templates/default.conf.template) |
| **보안·안정성 감사** | **5차 코드 감사** 완료 (SSE 가상 스레드 레이스, IPv6 `/64` 한도, 프롬프트 경계 인젝션, 비관적 락, 쉘 인젝션 제거) | [SecurityConfig.java](backend/src/main/java/com/homelab/web/global/config/SecurityConfig.java), [backup.sh](infra/scripts/backup.sh) |
| **DB & 백업** | MariaDB 11.4 **Flyway `V1~V4` 10개 테이블**, `umask 077` 일일 백업 + NAS 복사 + **10개 테이블 복구 리허설** | [docs/ERD.md](docs/ERD.md), [restore-rehearsal.sh](infra/scripts/restore-rehearsal.sh) |

---

## System Architecture

```mermaid
flowchart LR
    U["Visitor / Admin"] --> CF["Cloudflare Proxy & Access\n(Full Strict TLS · WAF · Admin 2FA)"]
    CF -->|Origin Offline / Maintenance| WK["Cloudflare Workers\n(Edge 503 Fallback · 25KB Inline WebP)"]
    CF -->|Normal Traffic| NG["Nginx 1.27 (VM 100 · 256MB)\n(TLS 1.2+ ECDHE · CSP · IPv6 /64 Rate Limit · SSE)"]
    NG --> APP["Spring Boot 4.2.1 · Java 21 LTS (VM 100 · 1.5GB)\nPublic RAG · CMS · Private AI Studio"]
    APP --> DB["MariaDB 11.4 (VM 100 · 1GB)\nFlyway V1~V4 (10 Tables) · Daily Backup + NAS"]
    APP -->|Private LAN Only + Bearer Key| AI["Proxmox LXC (CT 101 · 64GB Host)\nMagnitude 0.3.48 + Gemma 4 26B A4B (Q4_0)"]
```

### 인프라 및 데이터 3계층 격리 설계
1. **네트워크 계층 격리 (`VM 100` ↔ `CT 101`):**
   - 웹 스택(Nginx · Spring Boot · MariaDB)은 Docker Compose 내부 브리지(`homelab-net`, `no-new-privileges:true`, 컨테이너별 `mem_limit`)로 격리하며 `3306`/`8080`/`/actuator`는 외부 비노출.
   - 로컬 LLM(`CT 101`)은 사설 LAN에서 `VM 100` IP만 UFW 허용 + Bearer 인증으로 보호하며 외부 포트를 열지 않음.
2. **공개 vs 비공개 데이터 격리 (Repository · API · Log · Storage):**
   - **공개 AI RAG (`/api/v1/ai/chat/stream`):** `PUBLISHED` 게시글·`visible=true` 프로젝트·프로필만 스캔하며, 초안(`DRAFT`)과 개인 테이블(`diary`/`schedule`/`todo`)은 Repository 레벨에서 원천 차단.
   - **관리자 전용 Private AI (`/api/v1/admin/ai/**`):** Cloudflare Access(3경로 2FA) + Spring Security 세션 + CSRF 삼중 보호. 공개 `ai_query_log`에 기록하지 않으며, 로그아웃/401 만료 시 브라우저 `sessionStorage` 비공개 대화도 자동 삭제.
3. **3계층 장애 복원력 (Edge · Proxy · Client):**
   - **Edge:** 집 서버 전원 OFF/점검(`520~530`) 시 Cloudflare Workers가 외부 요청 0건의 25 KB Cozy Desk 휴식 페이지(`HTTP 503 + Retry-After + noindex`)를 자동 응답하고 `/api/*`는 JSON 503 규격 유지.
   - **Proxy:** Nginx `403`/`429`/`50x` 정적 에러 페이지와 `/api/*` JSON 폴백(`@api_unavailable` 등) 분리.
   - **Client:** 배포 직후 Vite 구 청크 오류(`vite:preloadError`) 자동 복구 및 React `ErrorBoundary`.

---

## Key Engineering Highlights

### 1. 2-Pass 로컬 LLM RAG & 실운영 동시성 파이프라인
- **2-Pass 하이브리드 라우팅 (`BuddyPersona`):** 명확한 도메인/형식 키워드는 0ms 규칙 확정, 복합·자유 질문은 Pass-1 초경량 LLM 분류기(`stream=false, max_tokens=12, temp=0.0`) → Pass-2 확정 페르소나별 상대 온도(`buggy -0.10` / `lumo +0.20` / `pip +0.00`)로 스트리밍.
- **CPU Prefill 최적화 RAG + 근거 배지:** 마크다운 `#~###` 소제목과 520자 청크 단위로 본문 후반부까지 검색하되, 기술 질문 시 긴 경력 전문을 조건부 생략하고 상위 섹션을 정예화해 로컬 CPU TTFT 단축. SSE `meta` 이벤트에 실제 참조 섹션 배지(`citations`) 전달.
- **동시성·리소스·레이스 방어:**
  - `Semaphore` 동시 슬롯 제어 + Java 21 Virtual Threads + 5초 주기 SSE `keepalive`로 탭 이탈 조기 감지 및 업스트림 HTTP 스트림 실제 취소(`Future.cancel(true)` + stream close).
  - `SseEmitter` 생성 직후 초기 `:open` SSE 주석을 예약해 요청 스레드에서 응답 헤더(`Content-Type` + Spring Security 헤더)를 동기 커밋함으로써 가상 스레드와 `HeaderWriterFilter` 간 `ConcurrentModificationException` 레이스 원천 제거.
  - `<think>...</think>` 분할 청크 실시간 필터링, 빈 응답/업스트림 실패 시 일일 한도 자동 환불, LLM 추론 대기 중 DB 트랜잭션 미점유.
  - 대소문자 무시·중첩 `<conversation_history>`/`<current_question>` 경계 태그 반복 제거, IPv6 `/64` 프리픽스 단위 한도 정규화, 3단 방어(Nginx Rate Limit · IP 일일 한도 · 전체 일일 상한).

### 2. 사설망 Private Local AI 비서 & 개인 스튜디오 (Zero-Leak Architecture)
- 민감한 개인 기록(다이어리·일정·TODO)을 외부 클라우드 AI로 전송하지 않고 **사설망 LXC 로컬 LLM으로만 추론**하는 Private AI 사례로 설계했습니다.
- **구조화 추출 & 생산성 기능 (`/admin/assistant`):**
  - 자연어 메모 → 일정/TODO JSON 초안 카드 추출(역전 시간 자동 보정 및 저장 경쟁 가드)
  - 최근 7~30일 비공개 기록 기반 주간 회고 초안 & 메모 기반 IT Lab 트러블슈팅 글 초안 생성
  - 선택적 비공개 컨텍스트 토글(`includePersonalContext`)을 지원하는 관리자 전용 자유 대화 SSE(`/api/v1/admin/ai/chat/stream`)
- **CMS & 미디어 보안:** 마크다운 편집기(`rehype-sanitize` XSS 및 프로토콜 상대 URL 차단), 5MB 매직 바이트 이미지 검증 + Path Traversal 차단, 참조 확인 2단계 삭제(`ON DELETE SET NULL` + 커밋 후 디스크 삭제).

### 3. 보안 하드닝 · 백업 · 복구 리허설
- **인증·세션:** BCrypt 해시, `@Lock(PESSIMISTIC_WRITE)` 기반 로그인 실패 카운트 경쟁 방지(5회 실패 시 10분 잠금), 로그인 시 `XSRF-TOKEN` 회전, 상수 시간 피드백 토큰 검증(`MessageDigest.isEqual`).
- **Nginx & 헤더:** `80`/`443` `default_server` 미매칭 호스트/IP 차단(`return 444` / `ssl_reject_handshake on;`), TLS 1.2+ ECDHE-only, 엄격 CSP + Pretendard CDN `sha384` SRI, `proxy_hide_header` 중복 보안 헤더 정리.
- **백업 & 복구 자동화:** `source .env` 쉘 인젝션을 제거한 `read_env_var` 파서, `umask 077` + 원자적 `.tmp` 덤프, `RETENTION_DAYS` 정수 검증, NAS 외부 복사, `Healthchecks.io` 핑, `trap` 기반 V1~V4 10개 테이블 복구 리허설([restore-rehearsal.sh](infra/scripts/restore-rehearsal.sh)).

---

## Intentional Trade-offs & Scale-out Path

단일 홈서버 환경에서 불필요한 오버엔지니어링을 피하면서도, 다중 인스턴스 확장 시 병목 지점을 인지하고 설계했습니다.

| 영역 | 현재 선택 (단일 홈서버 최적화) | 선택 근거 | 다중 노드(Scale-out) 확장 방안 |
| --- | --- | --- | --- |
| **AI 한도 · 동시성 · 조회수 중복** | 인메모리 `AiDailyQuotaLimiter` · `Semaphore` · `ViewDeduplicator` | 단일 JVM에서 네트워크 홉·인프라 복잡도 0, IP 비저장(프라이버시) | Redis Sliding Window Rate Limit + 분산 세마포어 + Redis TTL 중복 키 |
| **세션 관리** | Spring Security `HttpSession` (단일 관리자) | 별도 세션 스토어 없이 최소 메모리(`1.5GB` 컨테이너) 유지 | Spring Session Data Redis 도입 (애플리케이션 코드 변경 최소화) |
| **RAG 검색** | MariaDB 전량 조회 + 소제목/520자 청크 토큰 스코어링 | 수십 편 이하 기술 블로그에서 벡터 DB 없이 0ms 수준 검색·예측 가능 | 문서 수백 편 이상 확장 시 MariaDB FTS 또는 로컬 임베딩 + `pgvector`/Qdrant 하이브리드 |
| **로컬 LLM 추론** | 미니 PC 64GB RAM + CPU MoE (`Gemma 4 26B A4B Q4_0`) | GPU 대비 저전력·24시간 무소음 상시 가동 + 20~30B급 MoE 활성 파라미터 효율 | 트래픽 증가 시 추론 노드 수평 분리 + vLLM/OpenAI 호환 게이트웨이 라우팅 |

---

## Tech Stack

| Layer | Stack |
| --- | --- |
| **Backend** | Java 21 LTS (`noble`), Spring Boot 4.2.1 (Spring Framework 7 · Jackson 3), Spring Security 7, Spring Data JPA (Hibernate 7), Flyway (`V1~V4`), MariaDB 11.4, Gradle 9.9.4 |
| **Frontend** | React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, Motion, React Markdown (`rehype-sanitize`), Vitest |
| **AI / RAG** | Proxmox LXC (`CT 101`), Magnitude `0.3.48` (OpenAI-compatible), Gemma 4 26B A4B, 2-Pass Routing & Section-Chunking RAG |
| **Infra / Edge** | Proxmox VE, Docker Compose, Nginx 1.27, Cloudflare Proxy · Access · Workers, GitHub Actions CI, Dependabot |

---

## Testing & Local Verification

GitHub Actions CI([.github/workflows/ci.yml](.github/workflows/ci.yml))가 `main` 푸시·PR마다 백엔드 통합 테스트와 프론트엔드 테스트·타입체크·빌드를 자동 검증합니다.

- **Backend Integration Tests (JUnit 5 + MockMvc + H2 MariaDB Mode — 48건):**
  - 인증·비관적 락 잠금·CSRF, 게시글/프로젝트/미디어 2단계 삭제, 개인 스튜디오 & `DATETIME(0)` 반열린 구간 경계, `LIKE` 이스케이프, SSE 스트리밍·슬롯 회수·경계 태그 인젝션·IPv6 `/64` 한도·잘못된 `AI_BASE_URL` 503·Private AI 격리, 동적 `/sitemap.xml`.
- **Frontend Tests & Build (Vitest 51건 + `tsc` + `vite build`):**
  - 버디 라우팅 회귀 30건, 백그라운드 SSE 스토어·`sessionStorage` 스키마 검증 4건, CSRF·401 세션 만료·비공개 스토리지 정리 6건, 루이 SSE 스트리밍·401 동기화·취소 5건, 마크다운 XSS·프로토콜 상대 URL(`//`) 차단 6건.
- **Edge Worker Regression Tests (Node `node:test` — 12건):**
  - Cloudflare Workers 오프라인(`520~530`/연결 실패) 503 폴백, 살아있는 원본 JSON 502/503 및 Nginx 커스텀 에러 투명 통과, 수동 점검 모드 관리자 SPA 정적 에셋 우회, `HEAD` 빈 바디, XSS 이스케이프 검증.

```bash
# Backend integration tests (runs with embedded H2 MariaDB mode — no local DB required)
cd backend && ./gradlew test

# Frontend tests, type-check & production build
cd frontend && npm ci && npm test && npm run build

# Cloudflare Workers edge fallback regression tests
node --test infra/cloudflare/offline-fallback-worker.test.mjs

# Local live preview with H2 sample data (Backend :8080 + Frontend :5173)
cd backend && ./gradlew bootRunLocal
cd frontend && npm run dev

# Local LLM 20-question benchmark -> Markdown report
node infra/scripts/ai-benchmark.mjs --url http://localhost:8080/api/v1/ai/chat/stream --out benchmark.md
```

---

## Documentation Index

| 문서 | 설명 |
| --- | --- |
| [docs/ERD.md](docs/ERD.md) · [docs/homelab-erd.html](docs/homelab-erd.html) | MariaDB 11.4 Flyway `V1~V4` 전체 10개 테이블 ERD 및 인터랙티브 스키마 뷰어 |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Proxmox VM 배포, Let's Encrypt HTTPS, Cloudflare Access/방화벽, 백업·복구 리허설 가이드 |
| [docs/AI_LOCAL_LLM_GUIDE.md](docs/AI_LOCAL_LLM_GUIDE.md) | 사설망 LXC 로컬 LLM(Magnitude / Ollama) 연동 및 운영 설정 가이드 |
| [infra/cloudflare/README.md](infra/cloudflare/README.md) | Cloudflare Workers 엣지 휴식·점검 503 자동 폴백 적용 및 검증 가이드 |
| [docs/CONTEXT.md](docs/CONTEXT.md) | 마일스톤별 진행 이력 및 1~5차 코드 감사 반영 로그 |
