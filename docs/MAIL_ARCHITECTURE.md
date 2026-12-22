# 홈랩 웹사이트 메일 서비스 연동 아키텍처 설계 (검토서)

- **작성일:** 2026-12-22
- **상태:** 설계·타당성 검토 완료 (코드 미변경 · 추후 도입 시 착수)
- **전제 조건:**
  - 개인 도메인 1개 (Cloudflare DNS 사용 중)
  - 계정 규모: **본인 전용 1~2개** (`admin@<도메인>`, `contact@<도메인>`)
  - 인프라: 가정용 회선(이중 공유기 + 유동 IP) 위 Proxmox VE Ubuntu VM
  - 요구사항: 관리자 로그인 이후(`/admin` 보호 영역)에서만 메일 기능 사용 가능, 공개 영역·AI RAG 완전 격리

---

## 1. 가정용 홈랩에서 직접 메일 서버(25포트)를 띄우기 어려운 이유

홈랩에서 `Postfix` / `Dovecot`만으로 외부와 직접 메일을 주고받으려 할 때 아래 4가지 현실 제약에 부딪힙니다.

1. **가정용 ISP TCP 25 포트 차단:** 국내 가정용 인터넷(KT·SKB·LG U+)은 스팸 방지를 위해 아웃바운드/인바운드 `25/tcp`를 기본적으로 차단합니다.
2. **유동 IP 및 rDNS(PTR) 미지원:** 수신 측(Gmail, Naver, Kakao)은 발신 IP의 역방향 DNS(PTR)와 평판을 검사합니다. 가정용 IP 대역은 대부분 블랙리스트(PBL)에 포함되어 스팸함 직행 또는 수신 거부됩니다.
3. **SPF · DKIM · DMARC · TLS(MTA-STS) 운영 부담:** 1~2개 개인 계정을 위해 스팸 필터·보안 패치·평판 모니터링을 상시 유지하는 비용이 큽니다.
4. **가정용 회선/전원 장애 시 반송 위험:** 집 미니 PC 재부팅이나 인터넷 단절이 길어지면 중요 메일(채용·인증 메일 등)이 반송될 수 있습니다.

> **결론:** 개인 계정 1~2개 규모라면 **집 IP로 직접 25포트 발송하지 않고**, Cloudflare Email Routing 또는 외부 릴레이/경량 메일 호스팅과 결합하는 것이 안정성·도달률·보안 모두에서 압도적으로 유리합니다.

---

## 2. 아키텍처 3안 비교 (계정 1~2개 기준)

| 구분 | 안 A (추천 · 무료/최소 운영) | 안 B (독립 메일함 + `/admin/mail` 통합) | 안 C (셀프호스팅 학습용) |
| --- | --- | --- | --- |
| **구성** | **Cloudflare Email Routing**(수신) + **Resend / Gmail SMTP**(발신) | **경량 도메인 메일 호스팅**(Zoho Mail Lite / Migadu) + `BW.lab` IMAP/SMTP 연동 | Proxmox 별도 VM(`Stalwart` 또는 `docker-mailserver` + Roundcube) + **외부 SMTP Relay**(587) + VPS/터널 |
| **예상 비용** | **무료** (Resend 월 3,000통 무료) | 무료(웹메일 전용) ~ 연 \$12~19 (IMAP 포함) | VPS + Relay 비용 (월 \$3~5 내외) |
| **수신 안정성** | 매우 높음 (Cloudflare 엣지 수신) | 매우 높음 (전문 메일 서버) | 보통 (집 서버·터널 가용성에 의존) |
| **발신 도달률** | 높음 (SPF/DKIM 자동) | 매우 높음 | 높음 (외부 Relay 사용 시) |
| **관리자 화면 통합** | 발신·알림 자동화 중심 (수신은 기존 Gmail/Naver) | **완전 통합 가능** (`/admin/mail` 수신함·읽기·발송) | 별도 웹메일(Roundcube) 링크 또는 역프록시 통합 |
| **추천 상황** | 도메인 메일 주소만 빠르게 쓰고, 서버 알림까지 무료로 붙이고 싶을 때 | `BW.lab` 관리자 안에서 내 도메인 메일함을 직접 열어 보고 싶을 때 | 메일 프로토콜(SMTP/IMAP/DKIM/DMARC) 인프라 구축을 직접 학습하고 싶을 때 |

---

## 3. `BW.lab` 관리자 로그인 연동 설계 (추후 구현 기준)

현재 `BW.lab` 구조는 코드 변경 없이도 메일 기능을 안전하게 붙일 수 있는 경계가 이미 갖춰져 있습니다.

### 3.1 인증·인가 및 경로 분리
- **백엔드 API:** `/api/v1/admin/mail/**` 하위에 배치 → 기존 `SecurityConfig`의 `/api/v1/admin/**` 규칙에 따라 **관리자 세션 + CSRF 토큰(`X-XSRF-TOKEN`)**이 자동 강제됩니다.
- **프론트엔드 라우트:** `/admin/mail`을 `AdminLayout` 보호 영역 + `React.lazy` 코드 스플리팅으로 분리 → 공개 방문자 초기 번들 증가 0B.
- **AI RAG 완전 격리:** `HomelabRagContextBuilder`는 공개 `post`/`project`/`profile`만 읽으므로 비공개 메일 데이터가 AI 버디에 유출될 수 없습니다.

### 3.2 메일 기능 구현 시 필수 보안 체크리스트
1. **수신 HTML 메일 XSS 차단 (최우선):**
   - 메일 본문 HTML은 절대 `dangerouslySetInnerHTML`로 그대로 렌더링하지 않습니다.
   - `text/plain` 우선 표시, HTML 보기 시 서버(OWASP HTML Sanitizer) + 프론트(`DOMPurify`) 이중 정제 후 **`<iframe sandbox="" srcDoc={...} />`** 격리 + 외부 트래킹 이미지 기본 차단.
2. **자격증명 환경변수 관리 (`NFR-004`):**
   - `MAIL_IMAP_HOST`, `MAIL_IMAP_USER`, `MAIL_IMAP_PASSWORD`, `MAIL_SMTP_HOST`, `RESEND_API_KEY` 등은 `.env`에만 저장하고 DB·Git에 저장하지 않습니다.
3. **DNS 인증 레코드 3종 필수 설정:**
   - **SPF (`TXT`)**: 허용된 발신 서버만 명시 (`v=spf1 include:... ~all`)
   - **DKIM (`TXT`/`CNAME`)**: 발신자 서명 키 등록
   - **DMARC (`TXT` at `_dmarc.<도메인>`)**: `v=DMARC1; p=quarantine; rua=mailto:admin@<도메인>`
4. **발송 Rate Limit & 첨부파일 제한:**
   - 관리자 발송 API에도 오발송/루프 방지용 분당 발송 상한 적용, 첨부파일은 기존 `MediaService`와 동일한 크기/MIME 검증 적용.

---

## 4. 추천 단계별 도입 로드맵

### Phase 1 — 도메인 메일 즉시 개통 (코드 수정 0줄 · 10분)
1. Cloudflare 대시보드 → **Email → Email Routing** 활성화 (MX/SPF 레코드 자동 등록).
2. `contact@<도메인>`, `admin@<도메인>` → 본인 개인 Gmail/Naver로 포워딩 규칙 생성.
3. (선택) Gmail 설정 → *계정 및 가져오기 → 다른 주소에서 메일 보내기*에 도메인 주소 연결(발신까지 무료).

### Phase 2 — `BW.lab` 운영 알림 자동 발송 (Resend / SMTP · 소규모 코드 추가)
- Spring Boot `MailNotificationService` 추가(비동기 발송, `MAIL_ENABLED=false` 기본값):
  - 관리자 로그인 5회 실패 계정 잠금 시 경고 메일 발송
  - 일일 백업(`backup.sh`) 실패 시 알림 발송
  - (선택) 공개 사이트 문의 폼 추가 시 본인 메일로 즉시 전달

### Phase 3 — 관리자 전용 메일함 `/admin/mail` (필요 시 선택)
- **안 B(Migadu/Zoho Mail Lite IMAP+SMTP)** 또는 **안 C(Proxmox 별도 VM `Stalwart` + Relay)** 구축 후,
- Spring Boot `jakarta.mail`(IMAPS 993 / SMTPS 465) 연동 + `/admin/mail` 수신함·열람(`sandbox` iframe)·발송 UI 추가.
