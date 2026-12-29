# 개인 홈랩 웹사이트 프로젝트 컨텍스트

## 1. 프로젝트 개요
- 목표: 기업 홈페이지 형태의 개인 PR, IT 포트폴리오, 홈랩 기술 문서(IT Lab) 운영 및 2차 개인 관리(다이어리·일정·TODO) 확장
- 스택: Java 17+, Spring Boot 3.x, Spring Data JPA, Spring Security, Bean Validation, MariaDB 11.4, Flyway, React
- 배포: Proxmox VE(pve01) → Ubuntu Server VM → Docker Compose, Nginx, Let's Encrypt
- 상세 기획서: 노션 '개인 홈랩 웹사이트 개발 요구사항 정의서' 참조

## 2. 현재 진행 상태 (2026-12-29 기준)
- [완료] 요구사항 정의서 작성
- [완료] M1-1 화면별 필요 항목 검토 및 4가지 설계 체크포인트 확정
- [완료] M1-2 MariaDB 11.4 ERD 확정([ERD.md](ERD.md)) 및 Flyway 마이그레이션 SQL 작성(`backend/src/main/resources/db/migration/`)
- [완료] M1-3 화면설계([SCREEN_DESIGN.md](SCREEN_DESIGN.md)) 및 REST API 상세 명세([API_SPEC.md](API_SPEC.md)) — 노션 4개 문서 동기화 완료
- [완료] M2-1 Spring Boot 3.4.5(Java 21, Gradle 8.14) 백엔드 초기 생성, Flyway `V1__init.sql` 적용, KST JPA Auditing, 공통 응답·예외·Security/CSRF 기반 구축 및 테스트 통과
- [완료] M2-2 관리자 인증·인가(`/api/v1/auth/*`, 5회 실패 10분 잠금, 초기 관리자 환경변수 부트스트랩) 구현 및 통합 테스트 통과 (9/9)
- [완료] M2-3 전체 도메인 API(`profile`, `category`, `media`, `post`, `project`, `home`, `admin/dashboard`) 구현, 통합 테스트 통과(20/20), GitHub 푸시 완료
- [완료] M3-1 React + Vite + TypeScript + Tailwind CSS 프론트엔드 초기 구축, API 클라이언트·AuthContext·MarkdownViewer·PageMeta 완료 및 프로덕션 빌드 통과
- [완료] M3-2 공개 6화면 구현 (`PublicLayout`, Home, About, IT Lab 목록·상세, Projects 목록·상세, 404) + 로컬 H2 실시간 프리뷰 태스크(`bootRunLocal`) 구성
- [완료] M3-3 관리자 7화면 구현 (`AdminLayout/Guard`, 로그인, 대시보드, 게시글+카테고리 모달·편집기, 프로젝트, 프로필, 이미지 2단계 삭제) 및 `tsc && vite build` 통과 (M3 완료, GitHub 푸시 완료)
- [완료] M4 배포·운영 코드 및 가이드 구축 (`Dockerfile` 2종, `docker-compose.yml`, Nginx HTTPS/TLS 1.2+/Rate Limit, 백업·복구·배포 스크립트, [OPERATIONS.md](OPERATIONS.md))
- [완료] M4 실서버 배포 완료(집 Proxmox Ubuntu VM 배포, 초기 콘텐츠·관리자·백업 Cron 구성, Cloudflare 도메인 및 이중 공유기 포트포워딩 연결)
- [완료] 공개 UI Cozy Desk AI Buddies 개편 및 모바일 반응형 최적화 (`c89e546`, `b1740bf`, `ee52eb7`)
- [완료] 관리자 7화면 + 공통 모달/에디터 Cozy Desk AI Buddies 톤 통일 + 푸터 상시 `Admin` 숨김 및 홈 AI Buddies 시크릿 클릭(`pip → lumo → buggy`) Admin 입구 이스터에그 구현
- [완료] 로컬 LLM(`Magnitude` / `Ollama` OpenAI 호환 API) AI Buddies 경량 MariaDB RAG · SSE 실시간 스트리밍 연동, 1-pass 오타 자동 라우팅, 정확성 우선 프롬프트(`temperature=0.35`), 생각 중 말풍선/스켈레톤 UX 및 설치 가이드([AI_LOCAL_LLM_GUIDE.md](AI_LOCAL_LLM_GUIDE.md)) 작성
- [완료] 3단 AI 호출 제한(관리자 무제한 · IP당 20/일 · 전체 300/일 · 프롬프트 인젝션 방어), Cloudflare Real-IP Nginx 복원, Flyway `V2__analytics.sql`(글/프로젝트 조회수 · `ai_query_log`) 및 관리자 대시보드(인기 글/프로젝트 Top 5 · AI 한도 · 버디 비중 · 모델별 비교 · 최근 질문) 구축 (백엔드 26/26 통과)
- [완료] 보안·안정성 코드 리뷰 반영(로그인 IP 위조 방지 `ClientIpResolver` 통일, AI 스트림 타임아웃/중단 시 업스트림 HTTP 취소 및 워커 `finally` permit 반환, `AI_BUSY` 시 일일 한도 미차감, Nginx `/uploads/`·`/assets/` 보안 헤더 보강, `backup.sh` 임시파일 원자적 교체, 중복 `docs/sql/` 제거, 회귀 테스트 추가)
- [완료] 2차 안정성·운영 코드 리뷰 11건 일괄 반영(조회 시 `updated_at` 보존, 관리자 글/프로젝트 `sessionStorage` 임시저장·복원, `deploy.sh` Nginx 강제 재기동 및 프록시 헬스체크, Spring Boot `3.4.13` 패치, `<think>` 전용 빈 AI 응답 `ERROR`·환불 처리, AI 스트림 중단 시 부분 답변 보존 + 500자 `maxLength`, 5초 SSE keepalive 슬롯 조기 회수, `index.html` `expires -1`, 미사용 `/api/v1/ai/chat` 단건 경로 제거, 프로젝트 `sortOrder=0` 버그 수정, `ai_query_log` 90일 자동 정리 및 Nginx `logrotate` 설정) — 백엔드 31/31 통과 · 프론트 빌드 통과
- [완료] M6 2차 확장(관리자 전용 개인 관리 — Flyway `V3__personal_management.sql` `diary`/`schedule`/`todo` CRUD API, Cozy Desk `/admin/diary`·`/admin/schedule`·`/admin/todos` 화면, 통합 테스트 35/35 및 프론트 빌드 통과)
- [완료] 프론트엔드 코드 스플리팅 최적화(`App.tsx` `React.lazy`+`Suspense` + `vite.config.ts` `vendor-react`/`vendor-motion`/`vendor-markdown` 분리 — `index.js` `1,003 kB` → `148 kB`, 관리자 12개 화면·마크다운 초기 로딩 0B, Vite 500kB 경고 0건)
- [완료] 메일 서비스 연동 아키텍처 검토서 작성([MAIL_ARCHITECTURE.md](MAIL_ARCHITECTURE.md) — 가정용 25포트 제약, 3안 비교, 관리자 `/admin/mail` 보안 경계 및 Phase 1~3 도입 로드맵)
- [완료] 포트폴리오 완성도 개선 #1~#4(오프라인 AI 면접관용 정선 Q&A + 실시간 DB 조회, 방문자 맞춤 추천 질문, `og-cover.png` 소셜 미리보기, 홈 실시간 서버 상태 바 `serverStatus` 연동)
- [완료] AI 품질·컨텍스트·평가 체계 #5~#7(소제목 기반 마크다운 섹션 RAG 청킹 + `profile.career` 주입 + 0점 무관 문서 링크 제외, 글·프로젝트 상세 `"이 내용에 대해 물어보기"` 컨텍스트 Q&A + DRAFT/비공개 차단, Flyway `V4__ai_feedback.sql` 답변·참고문서 기록 & 토큰 검증 👍/👎 피드백 API, 관리자 대시보드 모델별 만족도 비교표 & 질문·답변·참고문서 확장 평가 패널) — 백엔드 40/40 통과 · 프론트 빌드 통과
- [완료] 자동화·신뢰성 1번 세트(GitHub Actions CI · Dependabot, 프론트 Vitest 챗봇 질문표 회귀 테스트 22건, 동적 백엔드 `/sitemap.xml` + Nginx 프록시 + 통합 테스트, 청크 새로고침 공존 `ErrorBoundary` + Cozy Buddy 404, `backup.sh` Healthchecks.io 선택 핑 & `OPERATIONS.md` Cloudflare Access 3경로·Docker UFW 주의사항 반영) — 백엔드 41/41 · 프론트 Vitest 22/22 · 빌드 통과
- [완료] 실서버 보안 하드닝 및 로컬 AI 전용 LXC 구축(`2026-12-22`, `131c6a3` · `3210744` · `b352b30` · `5eef66f`): Cloudflare Proxy(`Full strict`) + Cloudflare Access(3경로 OTP), `DOCKER-USER` Cloudflare 전용 방화벽(`homelab-cf-firewall.service`), Nginx `logrotate`, 관리자 계정명 변경, Proxmox `CT 101(ubuntu-ai01 · 192.168.123.103 · 12코어/28GB RAM/100GB SSD)` + Magnitude `0.3.48` + `Gemma 4 26B A4B (Q4_0 + MTP, 16K)`(`TTFT ~2.1s`, `~14.1 tok/s`, UFW `192.168.123.102` 전용 허용 + Bearer 키 + `AI_REASONING_EFFORT=none`) 실서버 SSE RAG 연동 완료
- [완료] BW.lab 고도화 1~7번 & 코드 감사 일괄 반영(`2026-12-23`, `aac54a8..0a72ab8`, 총 13커밋):
  - **AI RAG & 버디 고도화:** Hero→Drawer 무재호출 핸드오프, `AbortController` 중지 버튼, 공백 응답 가드, `pip` 의도 우선순위·서브스트링 오탐 방지, RAG 소제목 근거 배지(`citations[]`), 20문항 자동 벤치마크 스크립트([ai-benchmark.mjs](../infra/scripts/ai-benchmark.mjs))
  - **#8 관리자 전용 Private Local AI 비서:** `/api/v1/admin/ai/**`(`parse-capture`, `weekly-review`, `draft-post`) 및 `/admin/assistant` 3탭(일정·TODO 추출, 주간 회고 초안, IT Lab 글 초안, 임시저장 덮어쓰기 가드, LLM 대기 중 DB 트랜잭션 점유 해제, Nginx `180s` 전용 타임아웃)
  - **성능 · UI · 포트폴리오:** 버디 이미지 17종 WebP 변환(`882 KB → 129 KB`, **85.3% 절감**), 홈 24시간 실시간 AI 응답 지표(`24h 평균 X.Xs`), 버디 바닥 그림자 물리 동기화 + `lumo` 꼬리 발광 + `prefers-reduced-motion` 정렬, 포트폴리오용 [README.md](../README.md) 작성 및 Git 이력 공개 전환 보안 스캔 완료
  - **보안 · 안정성 감사 반영:** `.env` 안전 파서(`read_env_var`, `source .env` 제거), Nginx 미등록 호스트 차단(`444`/`ssl_reject_handshake`), `@Lock(PESSIMISTIC_WRITE)` 로그인 잠금 경쟁 방지, `X-Forwarded-For` 폴백 제거, 프로토콜 상대 마크다운 링크 차단 — 백엔드 **45/45** · 프론트 Vitest **26/26** · 빌드 통과
  - **노션 `HomeLab` 5대 폴더 체계 개편:** `01. 설계 및 명세` · `02. 실서버 운영 및 인프라` · `03. 게시글 콘텐츠 기획`(7편 발행 로드맵 및 예비 글) · `04. 코드 학습` · `05. 개발 마일스톤 아카이브`
- [완료] 실서버 `ubuntu-web01`에 최신 `main`(`61cb556`, 고도화 1~7번 전체) 배포 및 헬스체크·미등록 호스트 TLS 차단 검증 완료(`2026-12-23`), `CT 101` Magnitude `0.3.50` 자동 업데이트 `409 Conflict` 장애를 검증 버전 `0.3.48 (pinned)` 롤백·고정으로 해결 및 64GB RAM 증설 적용
- [완료] AI 채팅 UX · 멀티턴 RAG · 대시보드/네비게이션 엣지케이스 고도화(`2026-12-24`, `8b05f14..9fafbcf`, 8커밋):
  - **AI 라우팅 & 멀티턴 대화 품질:** 주제 전환 시 스티키 버디 고정 방지(`3721194`), 짧은 후속 질문 시 직전 버디·RAG 컨텍스트 유지 + 채팅 인라인 마크다운 렌더러([BuddyMessageText.tsx](../frontend/src/components/common/BuddyMessageText.tsx)), `[BUDDY:...]` 정규식·유저 히스토리 경계 강화(`eea7534`)
  - **채팅·관리자 AI 비서·전역 UI UX:** 대화 초기화/복사([clipboard.ts](../frontend/src/utils/clipboard.ts)), 대시보드 모델명 축약 표시, `/admin/assistant` UX 업그레이드·저장 중 재추출 차단·일정 시간 검증·리셋/중단 경쟁 방지(`26acdee`, `5a6e22c`), `ScrollToTop`·위로 스크롤 시 스마트 자동스크롤 일시정지·모바일 메뉴 자동 닫힘·목록 경쟁 가드·페이지네이션 부드러운 스크롤(`7e6eb80`, `9fafbcf`)
  - **노션 기획 확장(`2026-12-24`):** `03. 게시글 콘텐츠 기획` #8(HTTPS·TLS·SSL 실전 정리) 추가 및 신규 6번 허브 **`06. 가상화 전산실 및 통합 관제`**(OPNsense + `vmbr1` VLAN 10/20/30/40/50 망분리 · WireGuard VPN · Prometheus/Grafana/Loki/Alertmanager · Ansible · `k6` Phase 1~4 통합 설계서 및 실행 플레이북) 작성 완료
- [완료] 3인방 버디 2-Pass 전용 페르소나 파이프라인 확립(`2026-12-25`, `7c8a95b` · `77cfe03`): [BuddyPersona](../backend/src/main/java/com/homelab/web/domain/ai/BuddyPersona.java) 단일 기준(역할·포맷·`AI_TEMPERATURE` 기반 버디별 상대 온도 `buggy -0.10` / `lumo +0.20` / `pip +0.00`), Pass-1 초경량 LLM 의도 분류기(`classifyBuddy`) → Pass-2 확정 버디 전용 프롬프트 스트리밍, 히어로 입력창 전송 즉시 초기화(핸드오프 보존), UI 전원 해요체 통일
- [완료] 3차 보안·안정성·성능 코드 감사(그룹 A + 보류 추천 1·2번) 일괄 반영(`2026-12-25`): `AiBuddyService` `done` 끊김 중복 로그 제거·취소 `safeComplete`·2-Pass 타임아웃 여유, 관리자 무제한 AI 쿼터 `X-XSRF-TOKEN` 검증 결합, 로그인 시 `XSRF-TOKEN` 회전·로그 개행 정제, `GlobalExceptionHandler` 400/415/409 보강·`ProfileUpdateRequest` `@Size(max=20000)`·`ViewDeduplicator.compute()` 원자화, `docker-compose.yml` `ADMIN_INITIAL_PASSWORD` 완화·`no-new-privileges:true`·컨테이너 `mem_limit`(`db 1024m`/`app 1536m`/`nginx 256m`)·`AI_BASE_URL` 빈 기본값 + 빈/비정상 URL 방어(`OpenAiCompatLlmClient`), Nginx TLS 1.2 ECDHE-only & `Content-Security-Policy` 헤더 + Pretendard CDN `sha384` SRI, `backup.sh`/`restore-rehearsal.sh`/`init-letsencrypt.sh` 스크립트 안전성 보강, 공개 방문자 `/api/v1/auth/me` 401 제거 및 `/admin` SPA 레이스 수정, `AdminAssistantPage` 종일 일정 버그 수정, `Hero.tsx` `IntersectionObserver` + `prefers-reduced-motion` + 비유휴 rAF 중지·DOM ref 직접 갱신 — 백엔드 **47/47** · 프론트 Vitest **29/29** · 빌드 통과
- [완료] 히어로 멀티턴 연속성·관리자 모바일/캘린더 UX·RAG 속도 최적화 및 콘텐츠 대량 발행(`2026-12-25`, `36ba93e..6500e0c`):
  - **히어로 & 라우팅 UX:** 인스테이지 멀티턴 대화 이어가기·버디 바통터치(`heroTurns` + `handoffTurns`), Windows `prefers-reduced-motion` 멈춤 해소(`2ac33fa`), 스포트라이트 캐릭터-카드 겹침 해소(`sm:mx-0` 제거, `bdabd03`), `useGentleWheelScroll` 휠 보폭 완화 + Chrome 121+ `.cozy-scrollbar`(`6ef104a`, `5d783c4`), 홈랩 상태 카드 `About 더 보기` 정리
  - **관리자 스튜디오 고도화:** 대시보드 AI 평가 8건 페이지네이션(`ff971e7`), 모바일 관리자 2열 그룹 드로어 메뉴(`AdminLayout` `backdrop-blur` 딤드 분리, `d2cbf7d`, `5d783c4`), 일정 캘린더 TODO 마감·다이어리 기분 통합 & 클릭 바로 조회(`AdminSchedulePage` ↔ `AdminDiaryPage` / `AdminTodoPage`)
  - **RAG 속도 최적화:** 전체 문서·소제목 스캔은 100% 유지하면서 경력·자기소개 전문 조건부 주입, 상위 섹션 압축(`520자`), 대표 프로젝트 2건 보충으로 CPU Prefill TTFT 단축(`b657f3d`, `6500e0c`) — 백엔드 **47/47** · 프론트 Vitest **30/30** · 빌드 통과
  - **실서버 배포 & 콘텐츠 발행:** `ubuntu-web01` 최신 배포 완료, IT Lab 6편 추가 발행(총 7편: 초기 배포 · VM/LXC 격리 · 로컬 AI 방어기 · 코드 감사 버그 5선 · HTTPS/TLS 실전 · 프론트 최적화 · 64GB+MoE 트레이드오프), `homelab-web` 대표 프로젝트(`og-cover.png` 썸네일 포함) 및 프로필 최신화 완료
- [완료] 히어로/채팅 세션 보존 & 관리자 전용 포메라니안 AI 비서 `루이(Louis)` 구축 및 야간 무중단 운영 테스트 개시(`2026-12-25`, `1f08161..3068d26`):
  - **세션 보존 & 안정성:** 히어로 외부 스토어([heroBuddyStore.ts](../frontend/src/services/heroBuddyStore.ts)) + `sessionStorage`로 SPA 페이지·탭 이동 중 백그라운드 스트리밍 유지, `BuddyChatDrawer` 세션 보존, 스키마 검증·피드백 레이스 가드 및 Vitest 회귀 테스트 추가 (프론트 **34/34**)
  - **관리자 전용 포메라니안 `루이(Louis)` 캐릭터 & 노트북 이스터에그:** 시안 C 기반 투명 전신 스프라이트(`admin_pom_main.webp`, 20 KB) + 라벤더 원형 아바타(`admin_pom_avatar.webp`, 12 KB) 제작, 히어로·푸터 `Studio Admin` 칩 완전 제거 → `pip → lumo → buggy` 클릭 시에만 히어로 책상 노트북 화면이 켜지며 루이가 움직이는 이스터에그 구현(새로고침 시 화면 꺼짐 유지, `<a href="/admin/login">` 풀 이동으로 Cloudflare Access 호환)
  - **대시보드·비서실 애니메이션 & 반말 페르소나:** 대시보드 인터랙티브 컴패니언([LouisCompanionBanner.tsx](../frontend/src/components/admin/LouisCompanionBanner.tsx) — 오늘 일정/할 일/다이어리 기반 실시간 멘트·쓰다듬기·간식 주기·파티클), 로그인·사이드바·비서실 애니메이션 및 친근한 반말·애교·간식 페르소나 적용
  - **루이 일반 AI 자유 대화 SSE 스트리밍(`POST /api/v1/admin/ai/chat/stream`):** 공개 3버디(RAG 전용)와 달리 코딩·인프라·번역·일상 질문까지 자유 답변 지원, 선택적 비공개 기록 참고(`includePersonalContext`), `LouisHistoryTurn`(1,500자) 및 `주인님`/`루이` 화자·줄바꿈 보존, 공개 `ai_query_log` 완전 격리, Nginx `/api/v1/admin/ai/` 스트리밍 버퍼링 해제, 4차 감사 5건 일괄 보완 — 백엔드 **47/47** · 프론트 Vitest **34/34** · 빌드 통과
  - **실서버 배포 & 24h 야간 안정성 검증 개시(`2026-12-25 22:34 KST`):** `ubuntu-web01` 최신 `3068d26` 반영 완료(`homelab-nginx`/`homelab-app`/`homelab-db`/`uptime-kuma` 전 컨테이너 `healthy`, 메모리 `1.3Gi / 3.8Gi`, `Swap 268Ki`)
- [완료] Cloudflare Workers 서버 휴식·점검 자동 안내 페이지 및 커스텀 캐릭터 에러 페이지 일괄 구축·감사 보완·실서버 적용(`2026-12-27`, `9625c0c` · `3e65f04`):
  - **Cloudflare Workers 자동 폴백([offline-fallback-worker.js](../infra/cloudflare/offline-fallback-worker.js), [README.md](../infra/cloudflare/README.md)):** 집 서버 OFF/절전(`520~530`/연결 실패/비-JSON `502~504`) 시 `desk_scene.webp` Base64 내장(25 KB, 외부 요청 0) Cozy Desk 휴식 화면(`HTTP 503 + Retry-After + Cache-Control: no-store + X-Robots-Tag: noindex`) 자동 응답, `/api/*`는 JSON `503`(`HEAD` 빈 바디 포함) 유지, 살아있는 원본 JSON `502/503`(Spring Boot `AI_UNAVAILABLE`/`AI_DISABLED` · Nginx `@api_unavailable`) 투명 통과, 수동 점검 모드(`ALLOW_ADMIN_DURING_MAINTENANCE=true`) 시 `/admin` SPA 정적 에셋(`/assets/*`, `/uploads/*`, `/favicon.*`, `/manifest.webmanifest`) 허용, `*.workers.dev` 미리보기 지원 — Node 회귀 테스트 **12/12 통과**
  - **Nginx 커스텀 캐릭터 에러 페이지([default.conf.template](../infra/nginx/templates/default.conf.template), `frontend/public/errors/`):** `50x.html`(`buggy` 점검) · `403.html`(`buggy` 보안 구역) · `429.html`(`pip` 속도 제한) 정적 에러 페이지(인라인 JS 0 · 엄격 CSP · `X-Robots-Tag: noindex` · `X-BWLab-Error-Page: 1`), `/api/*` 블록은 `@api_unavailable`(`X-BWLab-Error-Page: 1` 포함)/`@api_rate_limited`/`@api_forbidden` JSON 폴백으로 분리
  - **React 에러 화면 캐릭터화([StateViews.tsx](../frontend/src/components/common/StateViews.tsx), [ErrorBoundary.tsx](../frontend/src/components/common/ErrorBoundary.tsx)):** `NotFoundPage` 3버디(`lumo · buggy · pip`) 협업 404 씬 + `버디에게 길 묻기`, `ErrorView` `pip` 복구 카드, `ErrorBoundary` `lumo` 배포 복구 로딩 및 `buggy + pip` 오류 화면 통일 — 프론트 Vitest **34/34** · 빌드 통과
  - **실서버 & Cloudflare Edge 최종 적용 완료:** `ubuntu-web01` 무중단 배포(`3e65f04`, `/actuator` 403 커스텀 에러 및 AI 상태 정상 확인) + Cloudflare 대시보드 Worker(`bwlab-offline-fallback`) 및 `*bwlab.dev/*` Route(`Fail open`) 연결 완료 + Git 이력 공개 전환 사전 보안 스캔 통과
- [완료] CI 백엔드 SSE 레이스 수정 & 5차 보안·안정성 감사(8개 항목) 반영 및 GitHub Public 전환(`2026-12-28`):
  - **CI SSE 동시성 레이스 근본 해결:** `AiBuddyService`·`AdminAiAssistantService`에서 `SseEmitter` 생성 직후 초기 `:open` SSE 주석을 동기 예약해 요청 스레드에서 응답 헤더(`Content-Type` + `HeaderWriterFilter`)를 커밋하도록 개선(가상 스레드 `sendMeta()`와 `MockHttpServletResponse` 헤더 동시 수정 `ConcurrentModificationException` 원천 차단), `submit()` 전 `onTimeout`/`onError`/`onCompletion` 등록 및 `AiBuddyService` `sendMeta`/`sendDelta` 취소 가드 통일, `AiBuddyIntegrationTest`(`getAsyncResult(5000)`)·`AuthIntegrationTest`(`Clock` 주입) 보강
  - **AI 보안·한도·예외 방어 심화:** `OpenAiCompatLlmClient` 대소문자 무시·중첩 경계 태그(`<conversation_history>`, `<current_question>`) 반복 제거(`history` + `userMessage`) 및 잘못된 `AI_BASE_URL` 500→503(`AI_UNAVAILABLE`) 변환, `AiDailyQuotaLimiter` 및 `infra/nginx/nginx.conf` IPv6 `/64` 프리픽스 정규화
  - **프론트엔드 프라이버시·세션·스키마 보강:** 로그아웃 및 401 세션 만료 시 `sessionStorage`의 관리자 루이 비공개 대화(`bwlab:louis-chat:v1`) 자동 삭제(`AuthContext`, `AdminLayout`), `adminApi.streamLouisChat` 401 시 `notifyUnauthorized()` 인증 상태 동기화, `heroBuddyStore`·`BuddyChatDrawer` 복원 시 `links`/`citations` 원소 타입 및 내부 경로(`/`) 검증 추가
  - **인프라·DTO 하드닝:** `PostSaveRequest`·`ProjectSaveRequest` 본문 `@Size(max = 200_000)` 추가, Nginx `proxy_hide_header` 중복 보안 헤더 정리 및 `@api_*` 폴백 블록 `Referrer-Policy`/`Permissions-Policy` 일관화, `backup.sh` `umask 077` 선적용 및 `RETENTION_DAYS` 양의 정수 검증, `docker-compose.yml` `nginx` 헬스체크(`nginx.pid` + `nginx -t`) 및 `certbot` `no-new-privileges:true` 추가 — 백엔드 **48/48** (`en_US + UTC`) · 프론트 Vitest **34/34** · 빌드 통과 *(실서버 반영은 집 PC에서 `git pull && ./infra/scripts/deploy.sh` 예정)*
- [완료] 포트폴리오 쇼케이스 정비 · 최신 10테이블 ERD 동기화 · Dependabot PR 일괄 정리(`2026-12-29`):
  - **채용 담당자 관점 [README.md](../README.md) 전면 리뉴얼:** 상단 30초 핵심 지표표(`At a Glance`), `og-cover.png` 배너, 3계층 격리 아키텍처, Private Local AI(루이) Zero-Leak 리프레이밍, 단일 노드 선택 이유 및 다중 노드 스케일아웃 확장 전략(`Intentional Trade-offs & Scale-out Path`) 추가
  - **최신 ERD 문서 동기화:** [ERD.md](ERD.md) · [homelab-erd.html](homelab-erd.html)을 Flyway `V1~V4` 전체 10개 테이블(`ai_query_log` 피드백 + `diary`/`schedule`/`todo` 비공개 스튜디오) 기준으로 최신화(로컬 브라우저 라이트/다크 CSS 변수 폴백 포함)
  - **Dependabot PR & CI 정비:** `.github/workflows/ci.yml` Actions 메이저 업그레이드(`checkout@v7`·`setup-java@v6`·`setup-node@v7`·`gradle/actions@v6`), 프론트 의존성 5건 마이너/패치 업데이트(`vite 8.4.6`·`typescript 7.1.2`·`lucide-react 1.94.0`·`highlight.js 11.13.0`·`@types/react 19.3.4`, Vitest 34/34 · 빌드 `index.js 133.74 kB` · `npm audit` 취약점 0건), `.github/dependabot.yml` 백엔드 메이저(`org.springframework.boot`·`gradle-wrapper`) 분리 규칙 추가
  - **Spring Boot 3.5.16 · Gradle 8.14.9 업그레이드 & Edge Worker CI 편입:** Spring Boot `3.4.13 → 3.5.16`(3.4 OSS 종료 대응) 및 Gradle Wrapper `8.14 → 8.14.9` 업그레이드(열린 Dependabot PR 0건 달성), [offline-fallback-worker.test.mjs](../infra/cloudflare/offline-fallback-worker.test.mjs) 12건 Node 회귀 테스트 추가 및 `.github/workflows/ci.yml` `edge-worker` 잡 편입 (전체 자동화 테스트 **94건**: 백엔드 48 + 프론트 34 + Worker 12)
  - **Spring Boot 4.2.1 · Jackson 3 · Gradle 9.9.4 메이저 마이그레이션 & Java 21 LTS(`CVE-2026-114938`) 대응:** 3.5 OSS 지원 종료(2026-06-30) 대응을 위해 Spring Boot `4.2.1`(Spring Framework 7 · Spring Security 7 · Hibernate 7 · `spring-boot-starter-webmvc` · `spring-boot-starter-flyway` · `spring-boot-starter-webmvc-test`), Jackson 3(`tools.jackson.*` / `JsonMapper` 12개 파일), Gradle `9.9.4`로 마이그레이션 완료 및 `.github/dependabot.yml` 메이저 보류 규칙 해제. `CVE-2026-114938`("Java4Shell") 대응을 위해 `backend/Dockerfile`을 `eclipse-temurin:21-jdk/jre-noble`(Ubuntu 24.04 LTS)로 전환하고 `deploy.sh`에 런타임 `java -version` 검증 로그 추가 — `bootJar` 및 백엔드 통합 테스트 **48/48** (`en_US + UTC`) 통과
  - **프론트엔드 보안·인증 핵심 회귀 테스트 보강(+17건 → 총 111건):** `client.test.ts`(6건: CSRF 헤더·`/admin/*` 401 만료 시 비공개 스토리지 정리·`extractApiError`), `adminApi.test.ts`(5건: 루이 SSE `401` `notifyUnauthorized()` 연동·청크 조합·부분 오류·`AbortSignal`), `MarkdownViewer.test.tsx`(6건: `javascript:`/`data:`/`vbscript:`·프로토콜 상대 `//` 차단·원시 HTML XSS 정제·외부 링크 `noopener noreferrer`) 추가 및 `AuthContext` 언마운트 핸들러 해제 보강 — 전체 자동화 테스트 **111건 (백엔드 48 + 프론트 51 + Edge Worker 12)** 통과
- [진행 예정] `CT 101` 64GB 환경 리소스 조정 및 `ai-benchmark.mjs` 실측 비교, **`06. 가상화 전산실 및 통합 관제` Phase 1~4 구축**
- [미착수] 후속 과제(64GB 환경 Q4 vs Q6/Q8·대형 MoE 모델 비교, VLAN 50 CORP 확장, Java 25 LTS 검토)

## 2.1 확정된 설계 결정사항
- `post` / `project` 테이블·도메인·API·화면 분리 유지
- 정렬: `post`(공개 `published_at DESC, id DESC` / 관리자 `updated_at DESC, id DESC`), `project`(`sort_order ASC, id DESC`, 기본값 `100`)
- 카테고리 관리: `category` 테이블 + Flyway 초기 데이터(3종) + `/admin/posts` 경량 모달 (`post.category_id`는 `ON DELETE RESTRICT`)
- Home 핵심 역량: `profile.core_competencies` JSON 컬럼(`{ title, description }[]`) 연동
- `media` 삭제 시 `thumbnail_id`: `ON DELETE SET NULL` + 경고 모달 확인 후 즉시 삭제(`force=true` 2단계 확인)
- Slug 규칙: 영문 소문자·숫자·하이픈(`^[a-z0-9-]+$`)
- About 확장(`extra_links`, `avatar_media_id`): 1차 제외, 추후 필요 시 확장

## 3. 핵심 원칙
- 1차 MVP는 디자인보다 관리자 등록 → 공개 조회 흐름 완성을 우선함
- URL 숨김이 아닌 Spring Security 기반 인증·인가(`/api/v1/admin/**` 보호) 적용
- 태그·댓글·소셜 로그인·S3·K8s·CI/CD 자동화는 1차 범위에서 제외
- Proxmox/내부 관리 화면은 외부 직접 공개 금지, 가정용 네트워크와 분리 운영

## 4. 협업 방식
- 완료된 항목과 예정 항목을 명확히 구분할 것
- 각 단계마다 명령어, 설정 이유, 보안 주의사항, 검증 방법을 함께 제시할 것
- 각 단계/업무 완료 시 별도 요청이 없어도 노션 `HomeLab` 폴더(`42fcfd70-ef34-813c-ad84-c81668f81561`)에 해당 작업 정리 페이지를 자동 작성할 것