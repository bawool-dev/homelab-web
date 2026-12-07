# 홈랩 웹사이트 REST API 상세 명세서 (1차 MVP)

- **기본 경로:** `/api/v1` (공개: `/api/v1/{resource}`, 인증: `/api/v1/auth/*`, 관리자: `/api/v1/admin/{resource}`, `NFR-008`)
- **인증 방식:** Spring Security 세션 쿠키 (`HttpOnly`, `Secure`(운영), `SameSite=Lax`, 비활동 30분 만료) + CSRF 토큰 (`XSRF-TOKEN` 쿠키 → `X-XSRF-TOKEN` 요청 헤더, `NFR-002`)
- **시간 포맷:** ISO-8601 KST (`2026-12-07T10:30:00+09:00` 또는 로컬 KST `2026-12-07T10:30:00`, 날짜는 `YYYY-MM-DD`, `NFR-011`)
- **연관 기준 문서:** [ERD.md](ERD.md), [SCREEN_DESIGN.md](SCREEN_DESIGN.md), 노션 요구사항 정의서 (`FR-001 ~ FR-030`, `NFR-001 ~ NFR-012`)
- **작성일:** 2026-12-07

---

## 1. 공통 규칙 (`NFR-008`, `NFR-009`)

### 1.1 공통 응답 포맷
- **단건 성공 (`200 OK`, `201 Created`):**
```json
{
  "data": { ... }
}
```
- **목록 성공 (`200 OK`, 페이지네이션은 `page` 1-based 기본 `1`):**
```json
{
  "data": [ ... ],
  "page": {
    "page": 1,
    "size": 10,
    "totalElements": 25,
    "totalPages": 3,
    "hasNext": true,
    "hasPrevious": false
  }
}
```
- **내용 없음 (`204 No Content`):** 삭제(`DELETE`), 로그아웃(`POST /auth/logout`) 성공 시 본문 없음.
- **오류 응답 (`400`, `401`, `403`, `404`, `409`, `423`, `429`, `500` — 스택트레이스 절대 비노출):**
```json
{
  "code": "VALIDATION_ERROR",
  "message": "입력값이 올바르지 않습니다.",
  "errors": [
    {
      "field": "slug",
      "reason": "영문 소문자, 숫자, 하이픈(-)만 입력할 수 있습니다."
    }
  ]
}
```

### 1.2 공통 오류 코드표
| HTTP 상태 | `code` | 발생 상황 |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Bean Validation 실패, 잘못된 쿼리·날짜 범위(`endDate < startDate`), 허용 외 파일 형식/5MB 초과 |
| `401` | `UNAUTHORIZED` | 미로그인 또는 세션 만료 상태에서 `/api/v1/admin/**` 또는 `/api/v1/auth/me` 접근 |
| `401` | `INVALID_CREDENTIALS` | 로그인 아이디 또는 비밀번호 불일치 (구분하지 않음) |
| `403` | `FORBIDDEN` | 권한 부족 또는 CSRF 토큰 누락·불일치 |
| `404` | `NOT_FOUND` | 존재하지 않는 리소스, 공개 API에서 초안(`DRAFT`) 게시글 또는 비공개(`visible=false`) 프로젝트 접근 |
| `409` | `DUPLICATE_RESOURCE` | 중복 `slug`, 중복 카테고리 `name`/`slug` |
| `409` | `CATEGORY_IN_USE` | 게시글이 연결된 카테고리 삭제 시도 (`FR-026`) |
| `409` | `MEDIA_IN_USE` | 대표 이미지로 사용 중인 미디어에 `force=true` 없이 삭제 시도 (`FR-030`, 참조 목록 반환) |
| `423` | `ACCOUNT_LOCKED` | 로그인 5회 연속 실패로 10분 계정 잠금 상태 (`FR-019`) |
| `429` | `TOO_MANY_REQUESTS` | Nginx Rate Limit 초과 (`NFR-019`) |
| `500` | `INTERNAL_SERVER_ERROR` | 처리되지 않은 서버 예외 |

### 1.3 CSRF 토큰 처리 규칙 (Spring Security 6 SPA 패턴, `NFR-002`)
- 서버는 `CookieCsrfTokenRepository.withHttpOnlyFalse()` + `SpaCsrfTokenRequestHandler`를 사용합니다.
- React는 앱 초기화 또는 로그인 화면 마운트 시 `GET /api/v1/auth/csrf`를 호출해 `XSRF-TOKEN` 쿠키를 발급받고, 이후 모든 `POST`/`PUT`/`PATCH`/`DELETE` 요청에 `X-XSRF-TOKEN` 헤더를 전송합니다(Axios 기본 `xsrfCookieName: 'XSRF-TOKEN'`, `xsrfHeaderName: 'X-XSRF-TOKEN'` 활용).

---

## 2. 공개 API (인증 불필요, `GET`만 허용)

### 2.1 Home 집계 조회 (`FR-004 ~ FR-006`)
- **`GET /api/v1/home`**
- **응답 `200 OK`:**
```json
{
  "data": {
    "profile": {
      "name": "BW",
      "headline": "백엔드 개발과 홈랩 인프라를 직접 설계·운영하는 엔지니어",
      "coreCompetencies": [
        { "title": "Backend Engineering", "description": "Java·Spring Boot 기반 API 설계" }
      ],
      "githubUrl": "https://github.com/example"
    },
    "featuredProjects": [
      {
        "id": 1,
        "slug": "homelab-web",
        "title": "개인 홈랩 웹사이트",
        "type": "DEV",
        "summary": "Spring Boot + React 기반 개인 포트폴리오 및 홈랩 문서 플랫폼",
        "techStack": ["Java 17", "Spring Boot", "MariaDB", "React"],
        "thumbnailUrl": "/uploads/2026/12/uuid.webp",
        "startDate": "2026-12-01",
        "endDate": null
      }
    ],
    "latestPosts": [
      {
        "id": 10,
        "slug": "proxmox-vm-setup",
        "title": "Proxmox VE Ubuntu VM 초기 세팅",
        "category": { "id": 1, "name": "홈랩 구축기", "slug": "homelab" },
        "publishedAt": "2026-12-07T09:00:00"
      }
    ]
  }
}
```
- **규칙:** `featuredProjects`는 `visible=true AND featured=true`, `sort_order ASC, id DESC` 최대 3건. `latestPosts`는 `status='PUBLISHED'`, `published_at DESC, id DESC` 최대 5건.

### 2.2 프로필 조회 (`FR-007 ~ FR-009`)
- **`GET /api/v1/profile`**
- **응답 `200 OK`:**
```json
{
  "data": {
    "name": "BW",
    "headline": "백엔드 개발과 홈랩 인프라를 직접 설계·운영하는 엔지니어",
    "coreCompetencies": [
      { "title": "Backend Engineering", "description": "..." }
    ],
    "intro": "Markdown 자기소개...",
    "career": "Markdown 경력...",
    "skills": [
      { "category": "Backend", "items": ["Java 17", "Spring Boot 3"] }
    ],
    "email": "user@example.com",
    "githubUrl": "https://github.com/example",
    "updatedAt": "2026-12-07T10:00:00"
  }
}
```

### 2.3 카테고리 목록 조회 (`FR-011`)
- **`GET /api/v1/categories`**
- **응답 `200 OK`:** `sort_order ASC, id ASC` 정렬 배열 (`id`, `name`, `slug`, `sortOrder`, `publishedPostCount`).

### 2.4 IT Lab 게시글 목록 조회 (`FR-010`, `FR-011`, `FR-013`)
- **`GET /api/v1/posts?category={slug}&q={keyword}&page=1&size=10`**
- **쿼리 파라미터:**
  - `category` (선택): 카테고리 `slug` 정확 일치
  - `q` (선택): 제목(`title`) 또는 요약(`summary`) 부분 일치 (`LIKE`, 파라미터 바인딩 필수)
  - `page` (선택, 기본 `1`, 최소 `1`), `size` (선택, 기본 `10`, 최대 `50`)
- **규칙:** `status = 'PUBLISHED'`만 조회, `published_at DESC, id DESC`, `FETCH JOIN`으로 N+1 방지 (`NFR-012`).
- **응답 항목:** `id`, `slug`, `title`, `summary`, `category { id, name, slug }`, `thumbnailUrl`, `publishedAt`.

### 2.5 IT Lab 게시글 상세 조회 (`FR-012`)
- **`GET /api/v1/posts/{slug}`**
- **규칙:** `status = 'PUBLISHED'`가 아니거나 없으면 `404 NOT_FOUND`.
- **응답 `200 OK`:**
```json
{
  "data": {
    "id": 10,
    "slug": "proxmox-vm-setup",
    "title": "Proxmox VE Ubuntu VM 초기 세팅",
    "summary": "요약...",
    "content": "# 본문 Markdown...",
    "category": { "id": 1, "name": "홈랩 구축기", "slug": "homelab" },
    "thumbnailUrl": "/uploads/2026/12/uuid.webp",
    "publishedAt": "2026-12-07T09:00:00",
    "updatedAt": "2026-12-07T10:00:00",
    "previousPost": { "slug": "prev-slug", "title": "이전 글 제목" },
    "nextPost": { "slug": "next-slug", "title": "다음 글 제목" }
  }
}
```
- **이전/다음 글 기준:** 전체 `PUBLISHED` 글 중 `(published_at, id)` 기준 직전/직후 1건 (없으면 `null`).

### 2.6 프로젝트 목록 조회 (`FR-014`)
- **`GET /api/v1/projects?type={DEV|INFRA}&page=1&size=20`**
- **규칙:** `visible = true`만 조회, `type`은 대소문자 무시(`dev`/`infra` 허용), `sort_order ASC, id DESC`.
- **응답 항목:** `id`, `slug`, `title`, `type`, `summary`, `techStack`, `startDate`, `endDate`, `thumbnailUrl`, `featured`.

### 2.7 프로젝트 상세 조회 (`FR-015`)
- **`GET /api/v1/projects/{slug}`**
- **규칙:** `visible = true`가 아니거나 없으면 `404 NOT_FOUND`.
- **응답 항목:** `id`, `slug`, `title`, `type`, `summary`, `content`, `techStack`, `role`, `startDate`, `endDate`, `githubUrl`, `demoUrl`, `thumbnailUrl`, `featured`, `createdAt`, `updatedAt`.

---

## 3. 인증 API (`/api/v1/auth/*`, `FR-016 ~ FR-019`)

| 메서드 | 경로 | 권한 | 설명 |
| --- | --- | --- | --- |
| `GET` | `/api/v1/auth/csrf` | 공개 | `XSRF-TOKEN` 쿠키 발급 (`204 No Content`) |
| `POST` | `/api/v1/auth/login` | 공개 | 관리자 로그인 (세션 발급) |
| `POST` | `/api/v1/auth/logout` | 관리자 | 세션 무효화 및 `JSESSIONID` 쿠키 삭제 (`204 No Content`) |
| `GET` | `/api/v1/auth/me` | 관리자 | 현재 로그인 상태·아이디·마지막 로그인 시각 확인 (미인증 시 `401`) |

- **`POST /api/v1/auth/login` 요청:**
  ```json
  { "username": "admin", "password": "secret" }
  ```
- **보안 동작 (`FR-016`, `FR-019`, `NFR-001`, `NFR-014`):**
  - 잠금 중(`locked_until > now`)이면 비밀번호 검증 전 `423 ACCOUNT_LOCKED` 반환.
  - 실패 시 `failed_count + 1`, 5회 도달 시 `locked_until = now + 10분` 설정, IP·시각 로그 기록(비밀번호는 절대 로깅 금지), `401 INVALID_CREDENTIALS` 반환.
  - 성공 시 `failed_count = 0`, `locked_until = null`, `last_login_at = now` 갱신 + 세션 고정 공격 방어(`changeSessionId`).

---

## 4. 관리자 API (`/api/v1/admin/**`, 관리자 세션 필수)

### 4.1 대시보드 (`FR-020`)
- **`GET /api/v1/admin/dashboard`**
- **응답 `200 OK`:**
```json
{
  "data": {
    "counts": {
      "publishedPosts": 12,
      "draftPosts": 3,
      "totalProjects": 5,
      "visibleProjects": 4
    },
    "recentUpdates": [
      {
        "contentType": "POST",
        "id": 10,
        "title": "Proxmox VE Ubuntu VM 초기 세팅",
        "status": "PUBLISHED",
        "updatedAt": "2026-12-07T10:15:00"
      }
    ]
  }
}
```
- `recentUpdates`: `post`와 `project`에서 최근 수정 5건을 합쳐 `updated_at DESC`로 반환.

### 4.2 게시글 관리 (`FR-021 ~ FR-023`)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/api/v1/admin/posts?status=&categoryId=&q=&page=1&size=10` | 전체 게시글 목록(초안 포함, `updated_at DESC, id DESC`) |
| `GET` | `/api/v1/admin/posts/{id}` | 수정 폼용 단건 상세 조회 |
| `POST` | `/api/v1/admin/posts` | 게시글 등록 (`201 Created`) |
| `PUT` | `/api/v1/admin/posts/{id}` | 게시글 수정 (`200 OK`) |
| `DELETE` | `/api/v1/admin/posts/{id}` | 게시글 삭제 (`204 No Content`) |

- **`POST` / `PUT` 요청 바디 및 검증:**
```json
{
  "title": "Proxmox VE Ubuntu VM 초기 세팅",
  "slug": "proxmox-vm-setup",
  "categoryId": 1,
  "summary": "Proxmox VE에서 Ubuntu Server VM을 생성하고 고정 IP를 설정합니다.",
  "content": "# 본문 Markdown...",
  "thumbnailId": 5,
  "status": "PUBLISHED"
}
```
  - 필수: `title`(`@NotBlank`, 최대 200자), `slug`(`@NotBlank`, `^[a-z0-9-]+$`, 최대 150자, 중복 시 `409`), `categoryId`(`@NotNull`, 존재하는 카테고리), `content`(`@NotBlank`), `status`(`DRAFT` | `PUBLISHED`).
  - `published_at` 규칙: `status == PUBLISHED`이고 기존 `published_at == null`일 때만 현재 KST 시각 기록. `DRAFT`로 내렸다가 재발행해도 최초 `published_at` 유지 (`FR-023`).

### 4.3 카테고리 관리 (`FR-026`)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/api/v1/admin/categories` | 전체 카테고리 목록(`sort_order ASC, id ASC`, 연결된 `postCount` 포함) |
| `POST` | `/api/v1/admin/categories` | 카테고리 생성 (`201 Created`, `name`·`slug` 중복 시 `409`) |
| `PUT` | `/api/v1/admin/categories/{id}` | 이름·slug·`sortOrder` 수정 (`200 OK`) |
| `DELETE` | `/api/v1/admin/categories/{id}` | 삭제 (`204 No Content`, 연결 게시글 존재 시 `409 CATEGORY_IN_USE`) |

- **요청 바디:** `{ "name": "네트워크", "slug": "network", "sortOrder": 40 }`

### 4.4 프로젝트 관리 (`FR-024 ~ FR-025`)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/api/v1/admin/projects?type=&page=1&size=20` | 전체 프로젝트 목록(비공개 포함, `sort_order ASC, id DESC`) |
| `GET` | `/api/v1/admin/projects/{id}` | 수정 폼용 단건 상세 조회 |
| `POST` | `/api/v1/admin/projects` | 프로젝트 등록 (`201 Created`) |
| `PUT` | `/api/v1/admin/projects/{id}` | 프로젝트 수정 (`200 OK`) |
| `DELETE` | `/api/v1/admin/projects/{id}` | 프로젝트 삭제 (`204 No Content`) |

- **`POST` / `PUT` 요청 바디 및 검증:**
```json
{
  "title": "개인 홈랩 웹사이트",
  "slug": "homelab-web",
  "type": "DEV",
  "summary": "Spring Boot + React 기반 개인 포트폴리오 및 홈랩 문서 플랫폼",
  "content": "# 프로젝트 소개...",
  "techStack": ["Java 17", "Spring Boot 3", "MariaDB 11.4", "React"],
  "role": "기획·백엔드·프론트엔드·인프라 단독 구축",
  "startDate": "2026-12-01",
  "endDate": null,
  "githubUrl": "https://github.com/example/homelab-web",
  "demoUrl": "https://example.com",
  "thumbnailId": 5,
  "featured": true,
  "visible": true,
  "sortOrder": 10
}
```
  - 검증: `title`, `slug`(`^[a-z0-9-]+$`, 중복 `409`), `type`(`DEV`|`INFRA`), `summary`, `content` 필수. `githubUrl`·`demoUrl`은 값이 있으면 `http://` 또는 `https://` URL 형식 검증. `startDate`와 `endDate` 둘 다 있으면 `endDate >= startDate` 검증.

### 4.5 프로필 관리 (`FR-027`)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/api/v1/admin/profile` | 관리자 수정 폼용 프로필 조회 (`id = 1`) |
| `PUT` | `/api/v1/admin/profile` | 프로필 수정 (`200 OK`) |

- **검증:** `name`, `headline`, `intro`, `career` 필수. `coreCompetencies` 1~5개(`title`·`description` 필수). `skills` 각 그룹의 `category`와 `items` 필수. `email`은 비어 있지 않으면 `@Email` 검증, `githubUrl`은 비어 있지 않으면 `http(s)://` URL 검증.

### 4.6 이미지(미디어) 관리 (`FR-028 ~ FR-030`)
| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/api/v1/admin/media?page=1&size=20` | 업로드 이미지 목록 (`created_at DESC, id DESC`, `usedAsThumbnail`·`usageCount` 포함) |
| `POST` | `/api/v1/admin/media` | 이미지 업로드 (`multipart/form-data`, 필드명 `file`, `201 Created`) |
| `DELETE` | `/api/v1/admin/media/{id}?force=false` | 이미지 삭제 (`204 No Content`, 대표 이미지 사용 중이며 `force=false`이면 `409 MEDIA_IN_USE`) |

- **`POST /api/v1/admin/media` 응답 `201 Created`:**
```json
{
  "data": {
    "id": 5,
    "originalName": "architecture.png",
    "url": "/uploads/2026/12/8a1f3c...-uuid.png",
    "contentType": "image/png",
    "fileSize": 248310,
    "createdAt": "2026-12-07T10:20:00"
  }
}
```
- **업로드 보안 검증 (`FR-028`):**
  1. 크기 `<= 5MB` (`5,242,880 bytes`) — Spring `max-file-size` + Nginx `client_max_body_size 6m` 병행.
  2. 확장자 화이트리스트 (`jpg`, `jpeg`, `png`, `webp`, `gif`) 검증.
  3. **실제 파일 바이트(Magic Bytes / Apache Tika 또는 ImageIO) 검사**로 위조 확장자(`shell.php` → `fake.png`) `400` 차단.
  4. 원본 파일명에서 경로 구분자(`/`, `\`, `..`) 제거, 디스크에는 `YYYY/MM/{UUID}.{ext}`로만 저장.
- **2단계 삭제 동작 (`FR-030`):**
  - `DELETE /api/v1/admin/media/5` 호출 시 `post.thumbnail_id = 5` 또는 `project.thumbnail_id = 5`가 존재하면 `409 MEDIA_IN_USE`와 함께 참조 중인 항목 목록(`errors` 또는 `references`) 반환.
  - 관리자 모달 확인 후 `DELETE /api/v1/admin/media/5?force=true` 호출 시 DB 레코드 삭제(`ON DELETE SET NULL`로 썸네일 참조 자동 해제) → **트랜잭션 커밋 완료 후(`afterCommit`)** 디스크 파일 삭제.

---

## 5. 백엔드 구현 시 API 검증 체크리스트 (M2 검증용 `curl` 예시)

M2 백엔드 기동 후 아래 순서로 인증·인가·CSRF·검증·404 규칙을 점검합니다.

```bash
# 1) 비로그인 관리자 API 차단 확인 (기대: 401)
curl -i http://localhost:8080/api/v1/admin/dashboard

# 2) CSRF 쿠키 발급 후 로그인 (기대: 200 + JSESSIONID 쿠키)
curl -i -c cookies.txt http://localhost:8080/api/v1/auth/csrf
XSRF=$(grep XSRF-TOKEN cookies.txt | awk '{print $7}')
curl -i -b cookies.txt -c cookies.txt \
  -H "Content-Type: application/json" \
  -H "X-XSRF-TOKEN: $XSRF" \
  -d '{"username":"admin","password":"<INITIAL_PW>"}' \
  http://localhost:8080/api/v1/auth/login

# 3) CSRF 헤더 누락 시 상태 변경 차단 확인 (기대: 403)
curl -i -b cookies.txt -X POST http://localhost:8080/api/v1/admin/categories \
  -H "Content-Type: application/json" \
  -d '{"name":"테스트","slug":"test","sortOrder":50}'

# 4) 초안 글 공개 API 비노출 확인 (기대: 404)
curl -i http://localhost:8080/api/v1/posts/draft-post-slug
```
