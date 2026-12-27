# Cloudflare Workers — 홈랩 휴식·점검 자동 안내 페이지

집 서버(`ubuntu-web01`) 전원이 꺼져 있거나 전기 절약·장기 점검 중일 때, Cloudflare 기본 `521 / 522 / 523` 오류 대신 **BW.lab Cozy Desk 전용 휴식 안내 페이지**를 Cloudflare 엣지(전 세계 무료 티어)에서 자동으로 응답합니다.

## 주요 특징

- **완전 무료 · 완전 자동:** Cloudflare Workers 무료 티어(일 10만 요청)로 동작합니다. 서버를 끄면 자동 전환되고, 다시 켜면 별도 조작 없이 자동 복구됩니다.
- **외부 의존성 0:** `desk_scene.webp`가 Base64로 인라인 내장(전체 약 24 KB)되어 있어 집 서버가 완전히 꺼져 있어도 캐릭터 이미지가 깨지지 않습니다.
- **SSE · 관리자 무영향:** 평상시에는 원본 응답을 그대로 통과시키며, Cloudflare 원본 장애(`520~530`)·연결 실패 또는 비-JSON `502~504` 시에만 개입합니다. 살아있는 원본(Spring Boot `502 AI_UNAVAILABLE` / `503 AI_DISABLED`, Nginx `@api_unavailable`)의 JSON 응답은 그대로 통과시키고, 서버 완전 오프라인 시 `/api/*`에는 깔끔한 JSON `503`을 내려줍니다.
- **SEO 안전장치:** `HTTP 503 Service Unavailable` + `Retry-After` + `Cache-Control: no-store` + `X-Robots-Tag: noindex, nofollow`를 반환해 검색엔진 인덱스를 보호하고, 서버 복구 즉시 새 화면이 보이도록 합니다.

---

## Cloudflare 대시보드 3분 적용 방법

### 1) Worker 생성 및 코드 붙여넣기
1. Cloudflare 대시보드 → 좌측 메뉴 **Compute (Workers) → Workers & Pages → Create**
2. **Start with Hello World!** 선택 → 이름을 예: `bwlab-offline-fallback`으로 생성 → **Deploy**
3. **Edit code** 클릭 → 기본 코드를 모두 지우고 [`offline-fallback-worker.js`](offline-fallback-worker.js) 전체를 붙여넣은 뒤 **Deploy**
   - 우측 상단 Preview(`*.workers.dev`)에서 휴식 안내 페이지 화면을 즉시 미리 확인할 수 있습니다 (`?mode=maintenance`를 붙이면 수동 점검 문구도 미리보기 가능).

### 2) 도메인 Route 연결 (`bwlab.dev/*`)
1. Cloudflare 대시보드 → `bwlab.dev` 도메인 선택 → 좌측 메뉴 **Workers Routes** → **Add route**
2. 아래처럼 등록합니다:
   - **Route:** `bwlab.dev/*` *(만약 `www.bwlab.dev`도 Cloudflare 프록시를 사용한다면 `*bwlab.dev/*`로 등록하거나 `www.bwlab.dev/*` Route를 함께 추가하세요)*
   - **Worker:** `bwlab-offline-fallback`
   - **Failure mode:** **Fail open (proceed)** 권장 (무료 일일 한도 초과 시에도 사이트가 막히지 않고 원본으로 통과)
3. *(선택)* API 요청이 Worker 호출 횟수를 쓰지 않게 하려면 Route를 1개 더 추가할 수 있습니다:
   - **Route:** `bwlab.dev/api/*` → **Worker:** `None` (단, 이 경우 오프라인 시 `/api/*`는 Cloudflare 기본 에러가 반환됩니다. 개인 홈랩 트래픽 규모에서는 굳이 제외하지 않아도 일 10만 요청 무료 한도가 넉넉합니다.)

---

## 수동 점검 모드 스위치 (선택)

서버를 켜둔 상태에서 의도적으로 점검 화면만 먼저 띄우고 싶을 때는 Worker → **Settings → Variables and Secrets**에서 아래 환경변수를 설정하면 됩니다.

| 변수명 | 기본값 | 설명 |
| :--- | :--- | :--- |
| `MAINTENANCE_MODE` | `false` | `true`로 설정 시 즉시 점검 화면 표시 |
| `ALLOW_ADMIN_DURING_MAINTENANCE` | `true` | `true`면 점검 중에도 `/admin*`·`/api/v1/admin/*` 및 관리자 SPA 구동용 정적 에셋(`/assets/*`, `/uploads/*`, `/favicon.*`) 접근 허용 |
| `MAINTENANCE_TITLE` | *(기본 문구)* | 점검 화면 제목 커스텀 |
| `MAINTENANCE_MESSAGE` | *(기본 문구)* | 점검 안내 본문 커스텀 |
| `MAINTENANCE_ETA` | *(비움)* | 예: `오늘 밤 11:00 KST` (입력 시 녹색 복구 예정 배지 표시) |
| `RETRY_AFTER_SECONDS` | `3600` | HTTP `Retry-After` 헤더 초 단위(60~86400) |

---

## 적용 후 검증 방법

1. **평상시 확인:** `https://bwlab.dev/` 접속 → 메인 사이트, 히어로 AI 스트리밍, `/admin` 정상 동작 확인
2. **오프라인 전환 테스트:**
   - **방법 A(무중단):** Worker 환경변수 `MAINTENANCE_MODE=true` 설정 후 시크릿 창에서 `https://bwlab.dev/` 접속 → Cozy Desk 점검 화면 + HTTP `503` 확인 → 다시 `false` 복구
   - **방법 B(실전):** `ubuntu-web01` 종료 후 `curl -I https://bwlab.dev/` 실행 → `HTTP/2 503`, `retry-after: 3600`, `cache-control: no-store` 확인
