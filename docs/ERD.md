# BW.lab DB 설계서 (ERD) — Flyway V1 ~ V4 (10 Tables)

- **대상 DBMS:** MariaDB 11.4 (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`)
- **시간대 정책:** KST (`Asia/Seoul`) 기준 `DATETIME` 저장 및 애플리케이션(JPA Auditing + `Clock`) 일관 관리 (`NFR-011`)
- **마이그레이션 단일 진실 공급원(SSOT):** `backend/src/main/resources/db/migration/` (`V1__init.sql` ~ `V4__ai_feedback.sql`, 운영 `ddl-auto: validate`)
- **인터랙티브 뷰어:** [docs/homelab-erd.html](homelab-erd.html) (브라우저에서 직접 열어 테이블별 컬럼·제약·인덱스 확인 가능)
- **최종 갱신일:** 2026-12-29

---

## 1. 마이그레이션 및 데이터 격리 개요

| 마이그레이션 | 추가/변경 테이블 | 접근 범위 · 보안 경계 |
| --- | --- | --- |
| `V1__init.sql` | `admin_user`, `profile`, `category`, `media`, `post`, `project` | `admin_user` 비공개 · `post(PUBLISHED)`/`project(visible=true)`/`profile`/`category`/`media` 공개 |
| `V2__analytics.sql` | `post.view_count`, `project.view_count`, `ai_query_log` | 공개 AI 질의·모델 성능 집계 (IP 비저장, 90일 자동 정리) |
| `V3__personal_management.sql` | `diary`, `schedule`, `todo` | **관리자 완전 비공개** (공개 API · 공개 RAG · Sitemap에서 Repository 레벨 원천 차단) |
| `V4__ai_feedback.sql` | `ai_query_log` (`answer`, `referenced_slugs`, `feedback`, `feedback_token`) | UUID 토큰 상수 시간 검증 기반 👍/👎 피드백 및 관리자 대시보드 평가 |

### 확정된 핵심 설계 결정사항
- `post` / `project` 테이블 분리 유지 (정렬·검증·인덱스 패턴 분리)
- `post` 정렬: 공개 `published_at DESC, id DESC` / 관리자 `updated_at DESC, id DESC`, 조회수 증가 시 `updated_at` 불변
- `project` 정렬: `sort_order ASC, id DESC` (기본값 `100`), Home은 `visible=true AND featured=true` 상위 3건
- `category` 삭제: `post.category_id` `ON DELETE RESTRICT` (`409 CATEGORY_IN_USE`)
- `media` 삭제: `thumbnail_id` `ON DELETE SET NULL` + 2단계 확인(`force=true`) + 트랜잭션 커밋 후 디스크 삭제
- 관리자 전용 Private AI(`루이`) 자유 대화는 공개 `ai_query_log`에 저장하지 않아 로그 계층까지 격리

---

## 2. 전체 ERD (10개 테이블)

```mermaid
erDiagram
    category ||--o{ post : "분류 (ON DELETE RESTRICT)"
    media |o--o{ post : "대표 이미지 (ON DELETE SET NULL)"
    media |o--o{ project : "대표 이미지 (ON DELETE SET NULL)"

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
        BIGINT category_id FK "RESTRICT"
        BIGINT thumbnail_id FK "SET NULL"
        VARCHAR_200 title
        VARCHAR_150 slug UK
        VARCHAR_500 summary
        MEDIUMTEXT content
        VARCHAR_20 status "DRAFT | PUBLISHED"
        DATETIME published_at
        BIGINT view_count "V2"
        DATETIME created_at
        DATETIME updated_at
    }

    project {
        BIGINT id PK
        BIGINT thumbnail_id FK "SET NULL"
        VARCHAR_200 title
        VARCHAR_150 slug UK
        VARCHAR_20 type "DEV | INFRA"
        VARCHAR_500 summary
        MEDIUMTEXT content
        LONGTEXT tech_stack "JSON"
        VARCHAR_100 role
        DATE start_date
        DATE end_date
        VARCHAR_500 github_url
        VARCHAR_500 demo_url
        BOOLEAN featured
        BOOLEAN visible
        INT sort_order
        BIGINT view_count "V2"
        DATETIME created_at
        DATETIME updated_at
    }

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
        BIGINT id PK "id = 1 고정"
        VARCHAR_100 name
        VARCHAR_255 headline
        LONGTEXT core_competencies "JSON"
        TEXT intro
        TEXT career
        LONGTEXT skills "JSON"
        VARCHAR_255 email
        VARCHAR_500 github_url
        DATETIME created_at
        DATETIME updated_at
    }

    ai_query_log {
        BIGINT id PK
        VARCHAR_20 buddy_id
        VARCHAR_120 model_name
        VARCHAR_500 question
        TEXT answer "V4"
        VARCHAR_300 referenced_slugs "V4"
        VARCHAR_30 status "SUCCESS | ERROR"
        VARCHAR_10 feedback "V4: UP | DOWN"
        VARCHAR_36 feedback_token "V4: UUID"
        INT latency_ms
        BOOLEAN admin_request
        DATETIME created_at
    }

    diary {
        BIGINT id PK
        DATE entry_date UK "1일 1건"
        VARCHAR_200 title
        MEDIUMTEXT content
        VARCHAR_30 mood
        DATETIME created_at
        DATETIME updated_at
    }

    schedule {
        BIGINT id PK
        VARCHAR_200 title
        DATETIME start_at
        DATETIME end_at "CHECK >= start_at"
        BOOLEAN all_day
        TEXT memo
        DATETIME created_at
        DATETIME updated_at
    }

    todo {
        BIGINT id PK
        VARCHAR_200 title
        DATE due_date
        VARCHAR_16 priority "HIGH | MEDIUM | LOW"
        BOOLEAN done
        DATETIME done_at
        DATETIME created_at
        DATETIME updated_at
    }
```

---

## 3. 도메인별 테이블 상세

### 3.1 인증 · 프로필 (`V1`)
- **`admin_user`:** 관리자 1인 계정. 초기 계정은 SQL에 하드코딩하지 않고 `ADMIN_USERNAME` / `ADMIN_INITIAL_PASSWORD` 환경변수로 최초 1회 부트스트랩(`NFR-004`). `@Lock(PESSIMISTIC_WRITE)`로 동시 로그인 실패 경쟁 방지, 5회 실패 시 10분 잠금(`locked_until`).
- **`profile`:** `CHECK (id = 1)` 단일 레코드. `core_competencies`/`skills`는 `LONGTEXT` JSON 직렬화, `intro`/`career` DTO `@Size(max = 20_000)`. Home · About · 공개 AI RAG 컨텍스트 공통 참조.

### 3.2 공개 CMS · 포트폴리오 (`V1 + V2`)
- **`category`:** `uk_category_name`, `uk_category_slug`, `idx_category_sort_order (sort_order ASC, id ASC)`. Seed 3종(`homelab`, `tech-docs`, `troubleshooting`).
- **`media`:** `CHECK (file_size > 0 AND file_size <= 5242880)`, `CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif'))`, `idx_media_created_at (created_at DESC, id DESC)`.
- **`post`:** `uk_post_slug`, `category_id` (`RESTRICT`), `thumbnail_id` (`SET NULL`), `content` (`MEDIUMTEXT`, DTO `@Size(max = 200_000)`), `status` (`DRAFT | PUBLISHED`), `view_count` (`V2`).
  - 인덱스: `idx_post_public_list`, `idx_post_public_category`, `idx_post_admin_updated`, `idx_post_category`, `idx_post_thumbnail`.
- **`project`:** `uk_project_slug`, `thumbnail_id` (`SET NULL`), `type` (`DEV | INFRA`), `content` (`MEDIUMTEXT`, DTO `@Size(max = 200_000)`), `CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)`, `view_count` (`V2`).
  - 인덱스: `idx_project_home_featured`, `idx_project_public_list`, `idx_project_public_type`, `idx_project_admin_updated`, `idx_project_thumbnail`.

### 3.3 공개 AI 질의 · 모델 성능 · 피드백 (`V2 + V4`)
- **`ai_query_log`:** 공개 버디(`buggy` · `lumo` · `pip`) 질의 이력, 응답 지연(`latency_ms`), 모델명(`model_name`), 답변(`answer`), 참고 문서(`referenced_slugs`), 방문자 피드백(`UP`/`DOWN`) 및 검증 토큰(`feedback_token`) 저장.
  - 인덱스: `idx_ai_query_log_created_at`, `idx_ai_query_log_model_name`, `idx_ai_query_log_buddy_id`, `idx_ai_query_log_feedback`.
  - 프라이버시/운영: 방문자 IP 비저장, `BUSY`/`RATE_LIMITED` 차단 요청 미적재, 매일 03:30 KST 90일 초과 로그 자동 삭제(`@Scheduled`), 관리자 Private AI(`루이`) 대화 미기록.

### 3.4 관리자 전용 비공개 개인 스튜디오 (`V3`)
- **`diary`:** `uk_diary_entry_date (entry_date)` 1일 1건 유니크, `mood` (`GREAT | GOOD | NEUTRAL | TIRED | BAD`).
- **`schedule`:** `idx_schedule_range (start_at ASC, end_at ASC)`, `CHECK (end_at >= start_at)`. MariaDB `DATETIME(0)` 반올림 버그 방지를 위해 반열린 구간 `[start, nextDayStart)`으로 조회.
- **`todo`:** `idx_todo_done_due (done ASC, due_date ASC, id DESC)`, `CHECK (priority IN ('HIGH', 'MEDIUM', 'LOW'))`, 완료 시각(`done_at`) 기록.

---

## 4. MariaDB 11.4 + Hibernate 6 매핑 규칙

1. **JSON 컬럼(`LONGTEXT`)과 `ddl-auto: validate`:** MariaDB 11.4의 `JSON`은 내부적으로 `LONGTEXT` 별칭이므로, H2 통합 테스트와의 검증 호환성을 위해 `LONGTEXT` + Jackson `AttributeConverter`로 매핑합니다.
2. **`ENUM` 대신 `VARCHAR + CHECK`:** 테이블 리빌드 없이 값 확장이 가능하며 Hibernate `@Enumerated(EnumType.STRING)`과 충돌하지 않습니다.
3. **KST 시간대 일관성:** MariaDB 컨테이너(`TZ=Asia/Seoul`), JDBC(`serverTimezone=Asia/Seoul`), JVM(`Asia/Seoul`), `Clock` 빈을 모두 KST로 통일합니다.
4. **N+1 방지:** 공개 게시글 목록 조회 시 `category`, `thumbnail`을 `FETCH JOIN`/`@EntityGraph`로 일괄 조회하며 통합 테스트에서 Hibernate `Statistics`로 SQL 수를 검증합니다.
