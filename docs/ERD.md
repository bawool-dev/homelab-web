# 홈랩 웹사이트 DB 설계서 (ERD) — 1차 MVP

- **대상 DBMS:** MariaDB 11.4 (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`)
- **시간대 정책:** KST (`Asia/Seoul`) 기준 `DATETIME` 저장 및 애플리케이션(JPA Auditing) 일관 관리 (`NFR-011`)
- **마이그레이션 관리:** Flyway (`backend/src/main/resources/db/migration/V1__init.sql`, `V2__analytics.sql` 단일 진실 공급원, 운영 환경 `ddl-auto: validate`, `NFR-010`)
- **작성일:** 2026-12-07
- **연관 기준 문서:** 노션 「홈랩 웹사이트 개발 | 요구사항 정의서」 (`FR-001 ~ FR-030`, `NFR-001 ~ NFR-020`)

---

## 1. 확정된 핵심 설계 결정사항

| 항목 | 확정 내용 | 근거 |
| --- | --- | --- |
| `post` / `project` 테이블 | **분리 유지** (도메인·API·화면 분리) | 속성·검증·정렬·인덱스 패턴이 다르고 변경 영향 범위 최소화 |
| 정렬 기준 | `post`: 공개 `published_at DESC, id DESC` / 관리자 `updated_at DESC, id DESC`<br>`project`: `sort_order ASC, id DESC` (기본값 `100`) | 최신 글 흐름 유지 + 포트폴리오 대표작 상단 고정 제어 (`FR-005`, `FR-006`, `FR-010`, `FR-014`) |
| 카테고리 관리 | `category` 테이블 + Flyway 초기 데이터(Seed) + `/admin/posts` 경량 모달 | 1차 MVP 핵심 흐름 즉시 검증 + `FR-026` 충족, `post.category_id`는 `ON DELETE RESTRICT` |
| Home 핵심 역량 | `profile.core_competencies` JSON 컬럼 연동 (`{ title, description }[]`) | `FR-004`, `FR-027` 관리자 프로필 수정 시 Home 즉시 반영 |
| `media` 삭제 시 FK | `thumbnail_id`는 **`ON DELETE SET NULL`** + 삭제 API 2단계 확인(`force=true`) | `FR-030` 경고 모달 확인 후 즉시 삭제 지원, 깨진 썸네일 참조 방지 |
| Slug 정책 | 영문 소문자·숫자·하이픈(`^[a-z0-9-]+$`), 테이블 내 `UNIQUE` | URL 인코딩 깨짐 방지, 중복 시 `409 Conflict` (`FR-021`, `NFR-009`) |
| About 프로필 확장 | 1차는 `email`, `github_url`만 포함 (`extra_links`, `avatar_media_id`는 추후 확장) | 1차 MVP 단순성 유지 |
| 2차 개인 관리 테이블 | `diary`, `schedule`, `todo`는 1차 `V1__init.sql` 제외 (M6에서 `V2` 마이그레이션) | 미사용 테이블 방지 및 단계별 관리 |

---

## 2. ERD (1차 MVP — 6개 테이블)

```mermaid
erDiagram
    admin_user {
        BIGINT id PK
        VARCHAR_50 username UK
        VARCHAR_255 password_hash
        INT failed_count
        DATETIME locked_until
        DATETIME last_login_at
        DATETIME created_at
        DATETIME updated_at
    }

    profile {
        BIGINT id PK "단일 행 (id = 1)"
        VARCHAR_100 name
        VARCHAR_255 headline
        JSON core_competencies
        TEXT intro
        TEXT career
        JSON skills
        VARCHAR_255 email
        VARCHAR_500 github_url
        DATETIME created_at
        DATETIME updated_at
    }

    category {
        BIGINT id PK
        VARCHAR_50 name UK
        VARCHAR_80 slug UK
        INT sort_order
        DATETIME created_at
        DATETIME updated_at
    }

    media {
        BIGINT id PK
        VARCHAR_255 original_name
        VARCHAR_255 stored_name UK
        VARCHAR_500 file_path UK
        VARCHAR_100 content_type
        BIGINT file_size
        DATETIME created_at
    }

    post {
        BIGINT id PK
        BIGINT category_id FK "ON DELETE RESTRICT"
        BIGINT thumbnail_id FK "ON DELETE SET NULL"
        VARCHAR_200 title
        VARCHAR_150 slug UK
        VARCHAR_500 summary
        MEDIUMTEXT content
        VARCHAR_20 status "DRAFT | PUBLISHED"
        DATETIME published_at
        DATETIME created_at
        DATETIME updated_at
    }

    project {
        BIGINT id PK
        BIGINT thumbnail_id FK "ON DELETE SET NULL"
        VARCHAR_200 title
        VARCHAR_150 slug UK
        VARCHAR_20 type "DEV | INFRA"
        VARCHAR_500 summary
        MEDIUMTEXT content
        JSON tech_stack
        VARCHAR_100 role
        DATE start_date
        DATE end_date
        VARCHAR_500 github_url
        VARCHAR_500 demo_url
        TINYINT_1 featured
        TINYINT_1 visible
        INT sort_order
        DATETIME created_at
        DATETIME updated_at
    }

    category ||--o{ post : "분류 (RESTRICT)"
    media |o--o{ post : "대표 이미지 (SET NULL)"
    media |o--o{ project : "대표 이미지 (SET NULL)"
```

---

## 3. 테이블별 상세 정의

### 3.1 `admin_user` (관리자 계정 — `FR-016 ~ FR-019`, `NFR-001`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | AUTO_INCREMENT | PK |
| `username` | `VARCHAR(50)` | N | - | UK (`uk_admin_user_username`), 로그인 아이디 |
| `password_hash` | `VARCHAR(255)` | N | - | BCrypt 해시 (`$2a$`/`$2b$`), 평문 저장·로깅 금지 |
| `failed_count` | `INT` | N | `0` | 연속 로그인 실패 횟수 (`CHECK >= 0`), 5회 시 잠금 |
| `locked_until` | `DATETIME` | Y | `NULL` | 계정 잠금 해제 시각 (10분 잠금) |
| `last_login_at` | `DATETIME` | Y | `NULL` | 마지막 로그인 성공 시각 |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 생성 시각 |
| `updated_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 수정 시각 |

- **보안 주의:** 초기 관리자 계정은 `V1__init.sql`에 하드코딩하지 않습니다(`NFR-004`). 백엔드 기동 시 환경변수(`ADMIN_USERNAME`, `ADMIN_INITIAL_PASSWORD`)로 `admin_user`가 비어 있을 때만 1회 생성합니다.

---

### 3.2 `profile` (개인 프로필 — `FR-004`, `FR-007 ~ FR-009`, `FR-027`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | - | PK, `CHECK (id = 1)` 단일 레코드 강제 |
| `name` | `VARCHAR(100)` | N | - | 이름 (Home·About·푸터) |
| `headline` | `VARCHAR(255)` | N | - | 한 줄 소개 (Home 상단) |
| `core_competencies` | `JSON` | N | `'[]'` | Home 핵심 역량 3~5개 (`[{"title":"...","description":"..."}]`) |
| `intro` | `TEXT` | N | - | About 자기소개 (Markdown) |
| `career` | `TEXT` | N | - | About 경력 (Markdown) |
| `skills` | `JSON` | N | `'[]'` | About 분야별 기술 스택 (`[{"category":"Backend","items":["Java","Spring Boot"]}]`) |
| `email` | `VARCHAR(255)` | Y | `NULL` | 연락처 이메일 (비어 있으면 미노출) |
| `github_url` | `VARCHAR(500)` | Y | `NULL` | GitHub URL (비어 있으면 미노출) |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 생성 시각 |
| `updated_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 수정 시각 |

- **초기 데이터:** `V1__init.sql`에서 `id = 1` 기본 행 1건을 삽입하여 첫 배포 시 Home/About 404를 방지하고 `/admin/profile`은 항상 `UPDATE`로 처리합니다.

---

### 3.3 `category` (IT Lab 카테고리 — `FR-011`, `FR-026`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | AUTO_INCREMENT | PK |
| `name` | `VARCHAR(50)` | N | - | UK (`uk_category_name`), 표시명 |
| `slug` | `VARCHAR(80)` | N | - | UK (`uk_category_slug`), URL 쿼리용 (`?category=homelab`) |
| `sort_order` | `INT` | N | `100` | 탭 표시 순서 (오름차순) |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 생성 시각 |
| `updated_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 수정 시각 |

- **인덱스:** `idx_category_sort_order (sort_order ASC, id ASC)`
- **초기 데이터(Seed):** `홈랩 구축기(homelab, 10)`, `기술 문서(tech-docs, 20)`, `트러블슈팅(troubleshooting, 30)`

---

### 3.4 `media` (업로드 이미지 — `FR-028 ~ FR-030`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | AUTO_INCREMENT | PK |
| `original_name` | `VARCHAR(255)` | N | - | 사용자가 업로드한 원본 파일명 (표시용, 경로 문자 제거) |
| `stored_name` | `VARCHAR(255)` | N | - | UK (`uk_media_stored_name`), UUID 기반 저장 파일명 |
| `file_path` | `VARCHAR(500)` | N | - | UK (`uk_media_file_path`), 업로드 루트 기준 상대 경로 (예: `2026/12/uuid.webp`) |
| `content_type` | `VARCHAR(100)` | N | - | MIME 타입 (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) |
| `file_size` | `BIGINT` | N | - | 바이트 크기 (`CHECK (file_size > 0 AND file_size <= 5242880)`, 최대 5MB) |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 업로드 시각 |

- **인덱스:** `idx_media_created_at (created_at DESC, id DESC)`
- **구현 주의:** Nginx는 `/uploads/{file_path}`로 정적 서빙합니다. 삭제 시 DB 트랜잭션 커밋 이후(`TransactionSynchronization.afterCommit`)에 디스크 파일을 삭제해야 롤백 시 파일 유실을 막을 수 있습니다.

---

### 3.5 `post` (IT Lab 게시글 — `FR-006`, `FR-010 ~ FR-013`, `FR-020 ~ FR-023`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | AUTO_INCREMENT | PK |
| `category_id` | `BIGINT` | N | - | FK → `category(id)` (`ON DELETE RESTRICT`) |
| `thumbnail_id` | `BIGINT` | Y | `NULL` | FK → `media(id)` (`ON DELETE SET NULL`) |
| `title` | `VARCHAR(200)` | N | - | 제목 |
| `slug` | `VARCHAR(150)` | N | - | UK (`uk_post_slug`), `^[a-z0-9-]+$` |
| `summary` | `VARCHAR(500)` | Y | `NULL` | 요약 (목록 카드·검색·SEO description) |
| `content` | `MEDIUMTEXT` | N | - | Markdown 본문 |
| `status` | `VARCHAR(20)` | N | `'DRAFT'` | `CHECK (status IN ('DRAFT', 'PUBLISHED'))` |
| `published_at` | `DATETIME` | Y | `NULL` | 최초 발행 시각 (초안 전환 후 재발행 시 유지) |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 생성 시각 |
| `updated_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 수정 시각 |

- **인덱스 설계 이유:**
  - `idx_post_public_list (status, published_at DESC, id DESC)` — Home 최신 글 5건, `/lab` 공개 목록, 이전/다음 글 조회
  - `idx_post_public_category (status, category_id, published_at DESC, id DESC)` — `/lab?category=...` 카테고리 필터 조회
  - `idx_post_admin_updated (updated_at DESC, id DESC)` — 관리자 게시글 목록 및 대시보드 최근 수정 5건
  - `idx_post_category (category_id)` — 카테고리 삭제 시 연결 게시글 존재 확인
  - `idx_post_thumbnail (thumbnail_id)` — 이미지 삭제 시 대표 이미지 참조 확인

---

### 3.6 `project` (포트폴리오 프로젝트 — `FR-005`, `FR-014 ~ FR-015`, `FR-024 ~ FR-025`)
| 컬럼명 | 타입 | Null | 기본값 | 제약 / 설명 |
| --- | --- | --- | --- | --- |
| `id` | `BIGINT` | N | AUTO_INCREMENT | PK |
| `thumbnail_id` | `BIGINT` | Y | `NULL` | FK → `media(id)` (`ON DELETE SET NULL`) |
| `title` | `VARCHAR(200)` | N | - | 프로젝트명 |
| `slug` | `VARCHAR(150)` | N | - | UK (`uk_project_slug`), `^[a-z0-9-]+$` |
| `type` | `VARCHAR(20)` | N | - | `CHECK (type IN ('DEV', 'INFRA'))` |
| `summary` | `VARCHAR(500)` | N | - | 한 줄/카드 요약 |
| `content` | `MEDIUMTEXT` | N | - | Markdown 상세 본문 |
| `tech_stack` | `JSON` | N | `'[]'` | 기술 스택 배열 (`["Java 17", "Spring Boot", "MariaDB"]`) |
| `role` | `VARCHAR(100)` | Y | `NULL` | 담당 역할 |
| `start_date` | `DATE` | Y | `NULL` | 시작일 |
| `end_date` | `DATE` | Y | `NULL` | 종료일 (`NULL`이면 진행 중, `CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)`) |
| `github_url` | `VARCHAR(500)` | Y | `NULL` | GitHub 링크 |
| `demo_url` | `VARCHAR(500)` | Y | `NULL` | 데모/서비스 링크 |
| `featured` | `TINYINT(1)` | N | `0` | Home 대표 프로젝트 지정 여부 (`0`/`1`) |
| `visible` | `TINYINT(1)` | N | `0` | 공개 여부 (작성 중 실수 노출 방지를 위해 기본값 비공개 `0`) |
| `sort_order` | `INT` | N | `100` | 노출 순서 (오름차순, 동률 시 `id DESC`) |
| `created_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 생성 시각 |
| `updated_at` | `DATETIME` | N | `CURRENT_TIMESTAMP` | 수정 시각 |

- **인덱스 설계 이유:**
  - `idx_project_home_featured (visible, featured, sort_order ASC, id DESC)` — Home 대표 프로젝트 최대 3건
  - `idx_project_public_list (visible, sort_order ASC, id DESC)` — `/projects` 전체 공개 목록
  - `idx_project_public_type (visible, type, sort_order ASC, id DESC)` — `/projects?type=dev|infra` 필터 목록
  - `idx_project_admin_updated (updated_at DESC, id DESC)` — 대시보드 최근 수정 5건
  - `idx_project_thumbnail (thumbnail_id)` — 이미지 삭제 시 대표 이미지 참조 확인

---

## 4. MariaDB 11.4 + Spring Data JPA (Hibernate 6) 매핑 주의사항

1. **JSON 문자열 컬럼 (`LONGTEXT`)과 `ddl-auto: validate`:**
   - MariaDB 11.4에서 `JSON`은 내부적으로 `LONGTEXT` 별칭으로 저장되며, H2 테스트 환경과 `ddl-auto: validate` 일관성을 위해 `core_competencies`, `skills`, `tech_stack`을 `LONGTEXT` + Jackson `AttributeConverter`(`AbstractJsonListConverter`)로 매핑했습니다.
   - `project.featured` / `visible`은 MariaDB(`TINYINT(1)` 동치)와 H2 양쪽 호환을 위해 `BOOLEAN NOT NULL DEFAULT FALSE`를 사용합니다.
2. **DB `ENUM` 대신 `VARCHAR + CHECK` 사용 이유:**
   - Hibernate 6 `@Enumerated(EnumType.STRING)`과 충돌 없이 동작하며, 추후 상태/유형 값 추가 시 테이블 리빌드 없이 안전하게 변경할 수 있습니다.
3. **KST 시간대 일관성 (`NFR-011`):**
   - MariaDB 컨테이너(`TZ=Asia/Seoul`), JDBC URL(`serverTimezone=Asia/Seoul`), JVM(`-Duser.timezone=Asia/Seoul`) 3곳을 모두 KST로 통일합니다.
4. **N+1 방지 (`NFR-012`):**
   - `post` 목록 조회 시 `category`, `thumbnail`을 `FETCH JOIN` 또는 `@EntityGraph`로 한 번에 조회합니다.

---

## 5. 2차 확장 스키마 (`V3__personal_management.sql`, M6 반영 완료)

M6 단계에서 아래 3개 관리자 전용 테이블을 `backend/src/main/resources/db/migration/V3__personal_management.sql`로 추가했습니다(공개 API 및 AI RAG 컨텍스트에서 완전 제외).
- `diary`: `id, entry_date(UK), title, content(MEDIUMTEXT), mood, created_at, updated_at` (`FR-031 ~ FR-032`)
- `schedule`: `id, title, start_at, end_at(CHECK end_at >= start_at), all_day, memo, created_at, updated_at` (`FR-033 ~ FR-034`)
- `todo`: `id, title, due_date, priority(HIGH|MEDIUM|LOW), done, done_at, created_at, updated_at` (`FR-035 ~ FR-036`)
