# BW >_ lab UI 리디자인 확정안 (프론트엔드 개편 설계서)

> 작성일: 2026-12-17  
> 대상: `frontend/` 공개 화면(Home, About, IT Lab, Projects) + 브랜드 로고·파비콘 통일 (백엔드·DB 스키마 무변경)

---

## 1. 리디자인 목표 및 방향성

- **레퍼런스 톤**: `D.TRIBE`의 화이트 ↔ 딥블랙 대비·Sticky 50:50 스크롤 리듬 + `Telemyr`의 정제된 1px 헤어라인·미니멀 엔지니어링 감성
- **브랜드 아이덴티티**:
  - 로고 마크: **`BW >_ lab`** (`BW` 볼드 + 코발트 블루 `#0055FF` `>_` 프롬프트 + 이탤릭 `lab`)
  - 파비콘: 다크 스퀘어(`#07090F`) 위 코발트 `>` + 화이트 `_` SVG 파비콘 (`frontend/public/favicon.svg`)
  - 컬러 팔레트:
    - 라이트 표면 `#FFFFFF` / 보조 `#FAFCFF`
    - 다크 밴드 `#07090F` / 푸터 `#05070B`
    - 단일 포인트 컬러: Electric Cobalt `#0055FF` (보조 스카이 `#38BDF8`)
- **핵심 원칙**:
  1. **백엔드·DB 변경 없음**: 실서버에서 운영 중인 API(`/api/v1/home`, `/api/v1/profile`, `/api/v1/projects`, `/api/v1/posts`) 및 기존 콘텐츠와 100% 호환
  2. **서버 영향 0%**: 모든 인터랙션은 클라이언트 정적 JS/CSS로만 동작, 추가 API 폴링·대용량 GIF/영상·무거운 WebGL 라이브러리(`three.js` 등) 금지
  3. **홈은 간결·추상, 상세는 실용·고가독성**: 홈 첫 화면은 글자를 줄이고 추상 모션으로 인상을 남기며, 프로젝트/문서 상세 페이지는 Canvas 0개의 실용 인터랙션으로 읽기 경험 극대화

---

## 2. 화면별 확정 구성

### 2.1 공통 레이아웃 (`PublicLayout` · `AdminLayout`)
- **공개 헤더**: 미니멀 화이트 반투명(`backdrop-blur`), 좌측 `BW >_ lab` 로고, 메뉴(`Home`, `About`, `IT Lab`, `Projects`), 우측 액션 버튼
- **Sticky 호환 규칙**: `PublicLayout` 최상위 컨테이너에 `overflow-hidden` 대신 **`overflow-x-clip`** 사용 (`position: sticky` 정상 동작 보장)
- **공개 푸터**: 딥블랙(`#05070B`) 배경 + CSS `translate3d` 기반 키네틱 `BW >_ LAB` 마퀴 + 저작권·GitHub·Admin 링크
- **관리자 화면(`/admin`)**: 기존 CRUD 폼·레이아웃을 그대로 유지하되, 로고와 파비콘만 `BW >_ lab`으로 통일

### 2.2 Home 메인 (`/`) — 확정
1. **Hero (추상·저텍스트·고가독성)**
   - 짧은 핵심 카피 + 2개 CTA(`프로젝트 보기`, `IT Lab 문서`), 한글 헤드라인은 깔끔한 산세리프 유지(한글 세리프 이탤릭 금지)
   - 우측 추상 인터랙티브 `>_` 글래스 코어 + 오비탈 링 Canvas (마우스 미세 반응, 30fps 제한)
   - 배경 대형 마퀴는 데스크톱 하단 경계에만 매우 은은하게 배치(모바일 숨김으로 본문 간섭 차단)
   - 하단 픽셀 화살표 `Scroll` 큐
2. **Core Capabilities (D.TRIBE 스타일 50:50 Sticky 스크롤)**
   - **좌측 50% (Sticky 고정, `#040508`)**:
     - `Core Capabilities` 짧은 3줄 헤드라인 + 좌상단 고대비 다크 마스크(`WCAG` 시인성 확보)
     - 우측 스크롤 항목 인덱스(`idx % 3`)에 따라 형태가 부드럽게 전환되는 굵은 메탈릭 곡선/레이어/링 3종 모션 (밝은 하이라이트는 우하단 집중)
   - **중앙 구분선 (Sticky 1px 레일)**: 스크롤 진행도에 맞춰 이동하는 코발트 세로 진행 바 (`height = 100 / count %`로 `profile.coreCompetencies` 개수 변동에 자동 대응)
   - **우측 50% (화이트 스크롤 영역)**:
     - 각 역량 카드 높이를 **`54vh` 내외로 압축**해 스크롤 피로도 절감
     - 번호(`01`)·제목·설명 한 덩어리로 세로 중앙 정렬, 비활성 항목은 `opacity-80` 이상 유지해 본문 가독성 확보
3. **Selected Works (다크 밴드 `#07090F`)**
   - 대표 프로젝트(`featuredProjects`, 0개면 섹션 숨김) 카드 그리드
   - 등록된 `thumbnailUrl`이 있으면 호버 미세 줌(`scale-104`)으로 표시, 없으면 다크 타이포 커버 표시
   - **`cursor-none` 미사용**: 기본 `cursor-pointer` 유지 + 우상단 원형 `↗` 배지가 호버 시 코발트 블루로 점등
4. **Latest IT Lab (화이트 1px 헤어라인 리스트)**
   - 카테고리 배지 · 제목 · 발행일만 노출해 한눈에 스캔 가능

### 2.3 Projects 상세 (`/projects/:slug`) & IT Lab 상세 (`/lab/:slug`) — 확정
- **Canvas 0개**의 초저부하·고가독성 케이스스터디 레이아웃 적용 (복잡한 네트워크 캔버스 다이어그램 제외)
- **상단 다크 케이스스터디 헤더 (`#07090F`)**:
  - 프로젝트 타입(`DEV`/`INFRA`), 기간, 제목, 요약, 역할, 기술 스택 배지, `GitHub ↗` / `Live Demo ↗` 버튼
- **초저부하 실용 인터랙션 4종**:
  1. **상단 `2px` 코발트 읽기 진행 바**: 패시브 스크롤 이벤트 기반
  2. **우측 Sticky Scroll-Spy 자동 목차(TOC)**: 본문 마크다운 `h2`/`h3` 자동 추출, 현재 섹션 하이라이트 및 부드러운 이동 (`lg` 이상)
  3. **코드 블록 원클릭 복사**: `복사` → `복사됨 ✓` 피드백 (`MarkdownViewer` 공통 적용)
  4. **이미지 클릭 라이트박스 확대**: 썸네일 및 본문 이미지 클릭 확대 + `ESC`/배경 클릭 닫기
  5. *(선택)* 복잡한 다이어그램 대신 필요 시 간단한 **4단계 클릭 스텝 카드** 활용 가능 (추후 적용 시 `/projects` 상단 배치 여부만 최종 결정)

### 2.4 Projects 목록 · About · IT Lab 목록
- 홈·상세와 동일한 화이트/딥블랙/코발트 블루(`#0055FF`) + 1px 헤어라인 디자인 시스템으로 톤 통일

---

## 3. 서버·브라우저 저부하 기술 가드레일

| 항목 | 적용 규칙 | 기대 효과 |
| :--- | :--- | :--- |
| **홈서버 CPU/RAM 영향** | 추가 API 호출·백엔드 변경 없음, 외부 대형 에셋 없음 | Proxmox 서버 부하 0%, 가정용 업로드 대역폭 절감 |
| **Canvas 프레임 제한** | `requestAnimationFrame` 30fps 쓰로틀링 | 60fps 대비 브라우저 GPU/CPU 사용량 약 50% 절감 |
| **뷰포트 절전** | `IntersectionObserver`로 화면에 보이는 Canvas만 렌더링 | 스크롤 이탈 시 비활성 Canvas CPU 0% |
| **백그라운드 탭 절전** | `document.visibilitychange` 감지 시 애니메이션 일시정지 | 비활성 탭 리소스 점유 차단 |
| **렌더링 비용 최적화** | `devicePixelRatio` 최대 `1.5` 제한, 루프 내 `shadowBlur` 금지 | 고해상도(Retina) 픽셀 fill 부하 대폭 감소 |
| **접근성(모션 축소)** | `prefers-reduced-motion: reduce` 시 정적 프레임 1회 렌더 | 모션 민감 사용자 및 저전력 환경 대응 |
| **보안(XSS 방어 유지)** | `MarkdownViewer` 내 `rehype-sanitize` 유지, `dangerouslySetInnerHTML` 금지 | `NFR-003` 보안 기준 유지 |

---

## 4. 다음 작업 체크리스트 (`frontend/` 실제 코드 반영)

1. `frontend/public/favicon.svg` 생성 및 `frontend/index.html` 파비콘·타이틀(`BW >_ lab`) 업데이트
2. `frontend/src/index.css`에 키네틱 마퀴(`translate3d`), `prefers-reduced-motion`, 읽기 진행/스크롤 보조 스타일 추가
3. 저부하 인터랙티브 컴포넌트 구현 (`HeroAbstractCanvas.tsx`, `CapabilitiesMotionCanvas.tsx`, `ReadingProgressBar.tsx`, `MarkdownViewer.tsx` 코드 복사·이미지 라이트박스·헤딩 ID/TOC 추출)
4. `PublicLayout.tsx`, `HomePage.tsx`, `ProjectListPage.tsx`, `ProjectDetailPage.tsx`, `LabListPage.tsx`, `LabDetailPage.tsx`, `AboutPage.tsx`, `AdminLayout.tsx`(로고 통일) 순차 반영
5. `npm.cmd run build` (`tsc && vite build`) 통과 및 반응형(`360px / 768px / 1280px`) 검증
6. GitHub 푸시 후 집 서버에서 `git pull origin main && ./infra/scripts/deploy.sh` 실행으로 무중단 UI 반영
