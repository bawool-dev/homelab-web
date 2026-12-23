# BW.lab — Self-Hosted Homelab Portfolio, Tech Blog & Local LLM Platform

[![CI](https://github.com/bawool-dev/homelab-web/actions/workflows/ci.yml/badge.svg)](https://github.com/bawool-dev/homelab-web/actions/workflows/ci.yml)

집에서 직접 구축·운영 중인 홈서버(**Proxmox VE + Docker Compose + Nginx + Cloudflare + 로컬 LLM**) 위에서 돌아가는 개인 포트폴리오 · 기술 블로그(IT Lab) · 비공개 개인 스튜디오 · **AI Buddies(로컬 RAG 챗봇)** 풀스택 웹 플랫폼입니다.

- **Live Site**: [https://bwlab.dev](https://bwlab.dev)
- **핵심 목표**: 클라우드 SaaS에 의존하지 않고 **네트워크·보안·백업·복구·로컬 AI 추론·CI**까지 엔드투엔드로 직접 설계·운영하며 실무 수준의 트러블슈팅을 기록하고 증명합니다.

---

## Architecture

```mermaid
flowchart LR
    U["Visitor / Admin"] --> CF["Cloudflare Proxy & Access\n(TLS · WAF · Admin 2FA)"]
    CF --> NG["Nginx 1.27\n(VM 100 · Rate Limit · SSE · Security Headers)"]
    NG --> APP["Spring Boot 3.4 (Java 21)\nPublic RAG · CMS · Private Studio"]
    APP --> DB["MariaDB 11.4\n(Flyway V1~V4 · Daily Backup + NAS)"]
    APP --> AI["Proxmox LXC (CT 101)\nMagnitude + Gemma 4 26B A4B (Private LAN)"]
```

### 인프라 격리 설계
- **웹 서비스 VM (`VM 100`)**: Nginx + Spring Boot + MariaDB를 Docker Compose로 격리 운영.
- **로컬 AI 전용 LXC (`CT 101`)**: 내부 사설망에서만 접근 가능한 OpenAI 호환 로컬 추론 서버(`Magnitude + Gemma 4 26B A4B`). 외부 포트 개방 없이 API 비용 0원, 데이터 외부 유출 0건으로 운영.
- **공개 vs 비공개 데이터 완전 분리**:
  - 공개 AI RAG(`/api/v1/ai/chat/stream`)는 `PUBLISHED` 게시글·`visible=true` 프로젝트·프로필만 참조하며, 초안(`DRAFT`)과 비공개 개인 데이터(다이어리·일정·TODO)는 코드 레벨에서 원천 차단.
  - 관리자 전용 Private AI 비서(`/api/v1/admin/ai/**`)는 세션 인증 + CSRF + Cloudflare Access 이중 보호 아래 집 서버 로컬 LLM으로만 추론.

---

## Key Features & Engineering Highlights

### 1. Cozy Desk AI Buddies — 로컬 LLM RAG & SSE 스트리밍
- **3 페르소나 자동 라우팅 (`buggy` · `lumo` · `pip`)**: 영문 단어 경계 매칭 + 의도 가중치 + 0점/동점 시 1-pass LLM 자체 선택(`[BUDDY:...]`).
- **소제목·청크 단위 RAG + 근거 섹션 배지**: 마크다운 `#`~`###` 소제목과 750자 청크 단위로 긴 본문 후반부까지 검색·주입하고, SSE `meta` 이벤트에 **실제 참조한 문서·섹션 배지(`citations`)**를 함께 전달.
- **실운영 동시성 & 리소스 보호**:
  - `Semaphore` 동시 슬롯 제어 + 5초 주기 SSE `keepalive` 주석으로 탭 이탈 조기 감지 및 업스트림 HTTP 스트림 실제 취소(`Future.cancel(true)` + stream close).
  - `<think>...</think>` 분할 청크 실시간 필터링, 공백/추론 전용 빈 응답 시 자동 실패 처리 및 일일 한도 환불.
  - 3단 방어(Nginx 경로별 Rate Limit · 방문자 IP 일일 한도 · 전체 일일 상한) + `AbortController` 기반 응답 중지 버튼.
- **모델 비교 벤치마크 & 피드백 평가**:
  - 토큰 검증 기반 👍/👎 피드백(`V4__ai_feedback.sql`)과 관리자 대시보드 모델별 평균 응답 속도·만족도 비교.
  - 20문항 자동 평가 스크립트([infra/scripts/ai-benchmark.mjs](infra/scripts/ai-benchmark.mjs))로 `Gemma 4` vs `Qwen3` TTFT·속도·라우팅 정확도 정량 비교.

### 2. 관리자 CMS · 비공개 개인 스튜디오 · Private AI 비서
- **CMS**: 게시글/프로젝트 마크다운 편집기(`rehype-sanitize` XSS 방어), `sessionStorage` 임시 저장 복원, 5MB 이미지 업로드 및 참조 확인 2단계 삭제.
- **비공개 개인 스튜디오 (`/admin/diary`, `/admin/schedule`, `/admin/todos`)**: 날짜별 다이어리, 캘린더 일정, 우선순위·마감일 기반 할 일 관리.
- **Private Local AI 비서 (`/admin/assistant`)**: 자연어 메모 → 일정/TODO 초안 카드 추출, 최근 7~30일 비공개 기록 기반 주간 회고 초안 생성, 메모 기반 IT Lab 트러블슈팅 글 초안 생성.

### 3. 보안 · 신뢰성 · 운영 자동화
- **인증·세션 보안**: BCrypt 해시, `@Lock(PESSIMISTIC_WRITE)` 기반 로그인 실패 카운트 경쟁 조건 방지 및 5회 실패 시 10분 계정 잠금, `JSESSIONID`/`XSRF-TOKEN` `SameSite=Lax`·`Secure` 일관화, Cloudflare Access 3경로 보호.
- **Nginx & 프록시 방어**: 80/443 `default_server` 차단(`return 444` / `ssl_reject_handshake on;`), 고정 도메인 301 리다이렉트, 정적 경로(`/uploads`, `/assets`) 보안 헤더 재명시, `index.html` `expires -1` + Vite 청크 오류 자동 복구(`ErrorBoundary`).
- **백업 & 복구 리허설**: `source .env` 명령어 주입을 제거한 안전한 `read_env_var` 파서, 원자적 `.tmp` 덤프, NAS 외부 복사, `Healthchecks.io` 성공 핑, `trap` 기반 V1~V4 10개 테이블 복구 리허설([infra/scripts/restore-rehearsal.sh](infra/scripts/restore-rehearsal.sh)).
- **성능 최적화**: 라우트 단위 코드 스플리팅(관리자·마크다운 번들 분리), WebP 이미지 경량화(882 KB → 129 KB, **85.3% 절감**), 홈 화면 실시간 서버 가동 시간·백업 시각·24시간 AI 평균 응답 속도 노출.

---

## Tech Stack

| Layer | Stack |
| --- | --- |
| **Backend** | Java 21, Spring Boot 3.4.13, Spring Security 6, Spring Data JPA, Flyway, MariaDB 11.4 |
| **Frontend** | React 19, TypeScript, Vite 8 (Rolldown), Tailwind CSS v4, Motion, React Markdown (`rehype-sanitize`), Vitest |
| **AI / RAG** | Proxmox LXC, Magnitude (OpenAI-compatible API), Gemma 4 26B A4B, Custom Section-Chunking RAG & SSE |
| **Infra / Ops** | Proxmox VE, Docker Compose, Nginx 1.27, Cloudflare Proxy & Access, GitHub Actions CI, Dependabot |

---

## Testing & Verification

GitHub Actions CI([.github/workflows/ci.yml](.github/workflows/ci.yml))가 `main` 푸시·PR마다 아래 검사를 자동 실행합니다.

- **Backend Integration Tests (JUnit 5 + MockMvc + H2)**: 인증·잠금, 게시글/프로젝트/미디어, 개인 스튜디오, MariaDB `DATETIME(0)` 반열린 구간 경계, `LIKE` 와일드카드 이스케이프, SSE 스트리밍·슬롯 회수·RAG 섹션 인용·Private AI 격리, 동적 `/sitemap.xml` 검증.
- **Frontend Tests & Build**: Vitest 챗봇 라우팅·오프라인 Q&A·SSE 스트림 테스트 + `tsc` 타입 체크 + `vite build`.

```bash
# Backend tests
cd backend && ./gradlew test

# Frontend tests & production build
cd frontend && npm ci && npm test && npm run build

# Local LLM benchmark (20 questions -> Markdown report)
node infra/scripts/ai-benchmark.mjs --url http://localhost:8080/api/v1/ai/chat/stream --out benchmark.md
```

---

## Local Development

```bash
# 1) 환경 변수 템플릿 복사
cp .env.example .env

# 2) 백엔드 실행 (로컬 MariaDB 또는 테스트 프로필)
cd backend && ./gradlew bootRun

# 3) 프론트엔드 개발 서버 실행 (http://localhost:5173)
cd frontend && npm install && npm run dev
```

운영 배포, SSL 인증서 발급, 백업·복구 리허설, Cloudflare Access·방화벽 가이드는 [docs/OPERATIONS.md](docs/OPERATIONS.md)에 정리되어 있습니다.
