# 개인 홈랩 웹사이트 프로젝트 컨텍스트

## 1. 프로젝트 개요
- 목표: 기업 홈페이지 형태의 개인 PR, IT 포트폴리오, 홈랩 기술 문서(IT Lab) 운영 및 2차 개인 관리(다이어리·일정·TODO) 확장
- 스택: Java 17+, Spring Boot 3.x, Spring Data JPA, Spring Security, Bean Validation, MariaDB 11.4, Flyway, React
- 배포: Proxmox VE(pve01) → Ubuntu Server VM → Docker Compose, Nginx, Let's Encrypt
- 상세 기획서: 노션 '개인 홈랩 웹사이트 개발 요구사항 정의서' 참조

## 2. 현재 진행 상태 (2026-12-22 기준)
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
- [진행 예정] 집 미니 PC(FIREBAT F2 · 64GB RAM) Proxmox에 Magnitude + Gemma/Qwen 설치 후 `.env` 연결 및 실서버 운영 점검
- [미착수] 후속 과제(#8 관리자 전용 AI 비서, Spring Boot 4.1 마이그레이션, 메일 Phase 1~3 실제 연동)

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