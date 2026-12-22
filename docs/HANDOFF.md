# 다른 컴퓨터(Antigravity) 이어받기 가이드 (HANDOFF)

이 문서는 다른 PC에서 GitHub 저장소를 클론한 뒤 **Antigravity로 즉시 작업을 이어가기 위한 인수인계 가이드**입니다.

- **작성일:** 2026-12-07
- **GitHub 저장소:** `https://github.com/bawool-dev/homelab-web.git` (`main` 브랜치)
- **노션 워크스페이스 폴더:** `HomeLab` (Page ID: `42fcfd70-ef34-813c-ad84-c81668f81561`)

---

## 1. 새 컴퓨터 초기 세팅 (5분)

### 1.1 필수 설치 도구
- **Git**
- **JDK 21 LTS** (Eclipse Temurin 21 등) — Gradle은 `backend/gradlew` 래퍼 포함으로 별도 설치 불필요
- **Node.js 20+** (`npm` 포함)

### 1.2 클론 및 Git 작성자 설정
```bash
git clone https://github.com/bawool-dev/homelab-web.git
cd homelab-web

# 기존 커밋과 동일한 작성자 정보 유지 (noreply 이메일)
git config user.name "BW"
git config user.email "361350616+bawool-dev@users.noreply.github.com"

# 프론트엔드 의존성 설치
cd frontend
npm install        # Windows PowerShell 실행 정책 오류 시: npm.cmd install
```

---

## 2. 로컬 동작 검증 및 화면 프리뷰

MariaDB가 없는 개발 PC에서도 내장 H2(MariaDB 호환 모드)로 전체 테스트와 실시간 화면 프리뷰를 바로 실행할 수 있습니다.

### 2.1 백엔드 전체 통합 테스트 (20건)
```bash
cd backend
./gradlew test          # Windows: .\gradlew.bat test
```

### 2.2 프론트엔드 타입 체크 및 프로덕션 빌드
```bash
cd frontend
npm run build           # Windows PowerShell: npm.cmd run build
```

### 2.3 로컬 실시간 화면 프리뷰 (터미널 2개)
```bash
# 터미널 1: 백엔드 H2 프리뷰 서버 (http://localhost:8080, 샘플 글 3건·프로젝트 2건 자동 적재)
cd backend
./gradlew bootRunLocal  # Windows: .\gradlew.bat bootRunLocal

# 터미널 2: React 개발 서버 (http://localhost:5173)
cd frontend
npm run dev             # Windows PowerShell: npm.cmd run dev
```
- **공개 화면:** `http://localhost:5173` (`/`, `/about`, `/lab`, `/projects`)
- **관리자 로그인:** `http://localhost:5173/admin/login`
- **로컬 H2 프리뷰 전용 계정:** `admin` / `LocalPreview123!` *(운영 `bootJar`에는 미포함)*

---

## 3. 새 컴퓨터 Antigravity에서 바로 이어가기

1. Antigravity에서 클론한 `homelab-web` 폴더를 **워크스페이스(Open Folder)**로 엽니다.
2. 노션 MCP 플러그인이 연결되어 있는지 확인합니다 (`BW의 Notion`).
3. 새 대화창에 아래 프롬프트를 그대로 붙여 넣어 시작합니다:

```text
워크스페이스의 docs/CONTEXT.md, docs/HANDOFF.md, docs/OPERATIONS.md를 먼저 읽고 현재 상태를 파악해 줘.
노션 HomeLab 폴더(42fcfd70-ef34-813c-ad84-c81668f81561)와 연동해서 협업 규칙대로(각 업무 완료 시 노션 자동 정리 포함) 다음 작업을 이어가고 싶어.
```

---

## 4. 현재 프로젝트 진행 현황 (2026-12-07 기준)

### 완료된 마일스톤
- **[완료] M1 설계 문서:** [ERD.md](ERD.md), Flyway SQL(`backend/src/main/resources/db/migration/`), [SCREEN_DESIGN.md](SCREEN_DESIGN.md), [API_SPEC.md](API_SPEC.md)
- **[완료] M2 백엔드 MVP:** Spring Boot 3.4.5, Java 21, Flyway `V1__init.sql`, Spring Security 세션·CSRF·5회 실패 10분 잠금, 6개 도메인 API(`profile`, `category`, `media`, `post`, `project`, `home`/`dashboard`), 통합 테스트 20/20 통과
- **[완료] M3 프론트엔드 MVP:** React 19 + Vite 8 + TypeScript + Tailwind CSS v4, 공개 6화면 + 관리자 7화면(카테고리 모달, Markdown 이미지 삽입, 이미지 2단계 삭제 모달)
- **[완료] M4 배포·운영 코드:** `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, Nginx HTTPS(TLS 1.2+)·Rate Limit·`/actuator` 차단, 백업·복구·배포 스크립트, [OPERATIONS.md](OPERATIONS.md)

### 남은 작업 (앞으로 이어갈 순서)
1. **M4 실서버 배포 (Proxmox Ubuntu Server VM):** [OPERATIONS.md](OPERATIONS.md) 절차에 따라 UFW 방화벽 → `.env` 작성 → `./infra/scripts/init-letsencrypt.sh` → Cron(백업/갱신) → Proxmox `vzdump` → 복구 리허설 1회 수행
2. **M5 1차 MVP 오픈:** 실제 프로필·프로젝트·IT Lab 첫 글 등록 후 요구사항 정의서 §8 인수 조건 점검
3. **M6 2차 확장 (완료):** 관리자 전용 개인 관리(`diary`, `schedule`, `todo` — Flyway `V3__personal_management.sql` 및 `/admin/diary`, `/admin/schedule`, `/admin/todos`)

---

## 5. 노션 `HomeLab` 문서 인덱스

| 문서명 | 페이지 ID |
| --- | --- |
| HomeLab (상위 폴더) | `42fcfd70-ef34-813c-ad84-c81668f81561` |
| 홈랩 웹사이트 개발 \| 요구사항 정의서 | `42fcfd70-ef34-81a0-b4b0-edbde4ab3c87` |
| 홈랩 웹사이트 개발 \| DB 설계 | `42fcfd70-ef34-8175-958e-dfde1e1a64e7` |
| 홈랩 웹사이트 개발 \| 화면 설계서 | `42fcfd70-ef34-81a0-b79e-d246d16880d0` |
| 홈랩 웹사이트 개발 \| API 명세서 | `42fcfd70-ef34-81df-b5a9-ff8fa989818c` |
| 홈랩 웹사이트 개발 \| M2-1 백엔드 초기 구축 | `42fcfd70-ef34-81ff-9fb4-dbcf8efd02cb` |
| 홈랩 웹사이트 개발 \| M2-2 관리자 인증·인가 | `42fcfd70-ef34-812b-beeb-c05a4c96e8ff` |
| 홈랩 웹사이트 개발 \| M2-3 도메인 API 구현 및 통합 검증 | `42fcfd70-ef34-8163-8c3a-e468aaca2b2b` |
| 홈랩 웹사이트 개발 \| M3-1 프론트엔드 초기 구축 | `42fcfd70-ef34-8195-8a3b-c1f82c29419c` |
| 홈랩 웹사이트 개발 \| M3-2 공개 화면(6종) 구현 | `42fcfd70-ef34-8137-ba99-ccedebd13663` |
| 홈랩 웹사이트 개발 \| M3-3 관리자 화면(7종) 구현 | `42fcfd70-ef34-818b-8c50-d9ea8d6d6e3c` |
| 홈랩 웹사이트 개발 \| M4 배포·운영 구축 | `42fcfd70-ef34-81e1-a222-fbe19bc0a6e2` |

---

## 6. 보안 주의사항 (`NFR-004`)
- `.env` 및 `application-local.yml`은 Git에 포함되지 않습니다. 실서버나 MariaDB 연동 시 `.env.example`을 복사해 `.env`를 새로 생성(`chmod 600 .env`)하고 절대 커밋하지 마세요.
- 추후 메일 서비스 등을 확장할 경우 비공개 첨부파일은 공개 이미지용 `media`(`/uploads/`)와 분리 관리합니다.
