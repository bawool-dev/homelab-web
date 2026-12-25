import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeData, PageResponse, PostDetail, PostSummary, ProfileData, ProjectDetail } from '../types/api';
import { routeBuddy, streamBuddyAgent } from './buddyRouter';
import { parseChatBlocks, parseInlineTokens } from '../components/common/BuddyMessageText';
import { publicApi } from '../api/publicApi';

const MOCK_HOME: HomeData = {
  profile: {
    name: 'BW',
    headline: '백엔드와 홈랩 인프라를 직접 설계·운영하는 개발자',
    coreCompetencies: [{ title: 'Backend & Infra', description: 'Spring Boot, MariaDB, Docker Compose' }],
    githubUrl: 'https://github.com/bawool-dev',
  },
  featuredProjects: [
    {
      id: 1,
      slug: 'bw-homelab-web',
      title: 'BW.lab 개인 홈랩 웹 플랫폼',
      type: 'INFRA',
      summary: 'Proxmox VE와 Docker Compose 기반 셀프 호스팅 포트폴리오·블로그·로컬 LLM RAG',
      techStack: ['Spring Boot', 'MariaDB', 'React', 'Nginx'],
      thumbnailUrl: null,
      startDate: '2026-01',
      endDate: null,
    },
  ],
  latestPosts: [],
  serverStatus: {
    uptimeSeconds: 3600,
    deployedAt: '2026-12-22T09:00:00',
    lastBackupAt: '2026-12-22T02:00:00',
    aiEnabled: false,
    aiStatus: 'STANDBY',
    aiAvgLatencyMs24h: null,
    aiSuccessCount24h: 0,
  },
};

const MOCK_PROFILE: ProfileData = {
  name: 'BW',
  headline: '백엔드와 홈랩 인프라를 직접 설계·운영하는 개발자',
  coreCompetencies: [{ title: 'Backend', description: 'Java 21 & Spring Boot' }],
  intro: '직접 서버를 운영하며 실무 감각을 쌓고 있습니다.',
  career: '2024 ~ 현재 백엔드 개발자',
  skills: [
    { category: 'Backend', items: ['Java 21', 'Spring Boot', 'JPA', 'MariaDB'] },
    { category: 'Infra', items: ['Proxmox VE', 'Docker Compose', 'Nginx'] },
  ],
  email: 'bw@example.com',
  githubUrl: 'https://github.com/bawool-dev',
  updatedAt: '2026-12-22T09:00:00',
};

const MOCK_POST_DETAIL: PostDetail = {
  id: 10,
  slug: 'nginx-keepalive-tuning',
  title: 'Nginx Keepalive 커넥션 튜닝 기록',
  summary: '업스트림 커넥션 재사용으로 API 응답 지연을 줄인 기록입니다.',
  content: '## 1. 문제 상황\n매 요청마다 TCP 핸드셰이크가 발생했습니다.\n\n## 2. 해결 방법\nupstream keepalive를 적용했습니다.',
  category: { id: 1, name: 'Infra', slug: 'infra' },
  thumbnailUrl: null,
  thumbnailId: null,
  status: 'PUBLISHED',
  publishedAt: '2026-12-20T10:00:00',
  createdAt: '2026-12-20T10:00:00',
  updatedAt: '2026-12-20T10:00:00',
  previousPost: null,
  nextPost: null,
};

const MOCK_PROJECT_DETAIL: ProjectDetail = {
  id: 1,
  slug: 'bw-homelab-web',
  title: 'BW.lab 개인 홈랩 웹 플랫폼',
  type: 'INFRA',
  summary: '집 미니 PC에서 셀프 호스팅하는 포트폴리오와 IT Lab 플랫폼',
  content: '## 1. 아키텍처\nCloudflare → Nginx → Spring Boot → MariaDB\n\n## 2. 트러블슈팅\n세션 만료 임시저장과 스트림 취소를 보강했습니다.',
  techStack: ['Java 21', 'Spring Boot', 'React', 'MariaDB', 'Nginx'],
  role: '기획 · 백엔드 · 프론트 · 인프라 단독 구축',
  startDate: '2026-01',
  endDate: null,
  githubUrl: 'https://github.com/bawool-dev/homelab-web',
  demoUrl: null,
  thumbnailUrl: null,
  thumbnailId: null,
  featured: true,
  visible: true,
  sortOrder: 1,
  createdAt: '2026-01-01T00:00:00',
  updatedAt: '2026-12-22T09:00:00',
};

function mockAiDisabledFetch() {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ code: 'AI_DISABLED', message: '로컬 AI 엔진이 비활성화 상태입니다.' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

describe('buddyRouter 20-question chatbot regression suite', () => {
  beforeEach(() => {
    mockAiDisabledFetch();
    vi.spyOn(publicApi, 'getHome').mockResolvedValue(MOCK_HOME);
    vi.spyOn(publicApi, 'getProfile').mockResolvedValue(MOCK_PROFILE);
    vi.spyOn(publicApi, 'getPostBySlug').mockResolvedValue(MOCK_POST_DETAIL);
    vi.spyOn(publicApi, 'getProjectBySlug').mockResolvedValue(MOCK_PROJECT_DETAIL);
    vi.spyOn(publicApi, 'getPosts').mockImplementation(async (params) => {
      const q = (params?.q ?? '').toLowerCase();
      const matched: PostSummary[] = q.includes('zfs')
        ? [
            {
              id: 21,
              slug: 'proxmox-zfs-arc-tuning',
              title: 'Proxmox ZFS ARC 메모리 튜닝',
              summary: 'ZFS 메모리 제한 설정',
              category: { id: 1, name: 'Homelab', slug: 'homelab' },
              thumbnailUrl: null,
              status: 'PUBLISHED',
              publishedAt: '2026-12-21T09:00:00',
              updatedAt: '2026-12-21T09:00:00',
            },
          ]
        : [];
      const page: PageResponse<PostSummary> = {
        data: matched,
        page: {
          page: 1,
          size: 3,
          totalElements: matched.length,
          totalPages: matched.length > 0 ? 1 : 0,
          hasNext: false,
          hasPrevious: false,
        },
      };
      return page;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // === 리뷰에서 발견된 핵심 오답 3건 회귀 차단 ===
  it('Q1. "프로젝트에서 장애를 해결한 경험은?" -> 대표 프로젝트가 아니라 장애/트러블슈팅 답변 반환', async () => {
    const res = await streamBuddyAgent('프로젝트에서 장애를 해결한 경험은?');
    expect(res.answer).toContain('트러블슈팅');
    expect(res.answer).not.toContain('대표 프로젝트인');
  });

  it('Q2. "로그인은 어떻게 만든 거야?" -> 대표 프로젝트가 아니라 보안·로그인 답변 반환', async () => {
    const res = await streamBuddyAgent('로그인은 어떻게 만든 거야?');
    expect(res.answer).toContain('Spring Security');
    expect(res.answer).toContain('CSRF');
    expect(res.answer).not.toContain('대표 프로젝트인');
  });

  it('Q3. "이직하려는 이유가 뭔가요?" -> 홈랩 구축 계기로 오답 매칭되지 않고 일반 안내 반환', async () => {
    const res = await streamBuddyAgent('이직하려는 이유가 뭔가요?');
    expect(res.answer).not.toContain('이중 공유기');
    expect(res.answer).not.toContain('홈랩을 구축했습니다');
    expect(res.answer).toContain('대기 상태');
  });

  // === 핵심 면접관·방문자 Q&A 매트릭스 ===
  const offlineFaqCases: Array<{
    name: string;
    query: string;
    expectedSnippets: string[];
    forbiddenSnippets?: string[];
  }> = [
    {
      name: 'Q4. 대표 프로젝트 하나만 소개해 줘',
      query: '대표 프로젝트 하나만 소개해 줘',
      expectedSnippets: ['BW.lab 개인 홈랩 웹 플랫폼', 'Spring Boot'],
    },
    {
      name: 'Q5. 포트폴리오 작업물 보여줘',
      query: '포트폴리오 알려줘',
      expectedSnippets: ['BW.lab 개인 홈랩 웹 플랫폼'],
    },
    {
      name: 'Q6. 이 사이트는 어떻게 돌아가?',
      query: '이 사이트는 어떻게 돌아가?',
      expectedSnippets: ['Proxmox VE', 'Docker Compose', 'Cloudflare'],
    },
    {
      name: 'Q7. 왜 직접 서버를 운영하나요?',
      query: '왜 직접 서버를 운영하나요?',
      expectedSnippets: ['홈랩을 구축했습니다', '자동 DB·파일 백업'],
      forbiddenSnippets: ['복구 리허설'],
    },
    {
      name: 'Q8. 홈랩 계기가 궁금해요',
      query: '홈랩 계기가 궁금해요',
      expectedSnippets: ['홈랩을 구축했습니다'],
    },
    {
      name: 'Q9. 보안과 배포 자동화는 어떻게 구성했어?',
      query: '보안과 배포 자동화는 어떻게 구성했어?',
      expectedSnippets: ['HttpOnly', 'deploy.sh', 'backup.sh'],
    },
    {
      name: 'Q10. 로컬 AI는 어떤 구조로 연동했어?',
      query: '로컬 AI는 어떤 구조로 연동했어?',
      expectedSnippets: ['RAG', 'SSE', 'Semaphore'],
    },
    {
      name: 'Q11. 프론트 성능 최적화는 어떻게 했어?',
      query: '프론트 번들 최적화는 어떻게 했어?',
      expectedSnippets: ['React.lazy', '148 kB'],
    },
    {
      name: 'Q12. 테스트와 품질 검증 방식은?',
      query: '테스트 검증은 어떻게 하고 있어?',
      expectedSnippets: ['백엔드 통합 테스트', 'TypeScript 프로덕션 빌드'],
      forbiddenSnippets: ['36개'],
    },
    {
      name: 'Q13. 어떤 개발자인지 핵심만 알려줘',
      query: '어떤 개발자인지 핵심만 알려줘',
      expectedSnippets: ['BW', '백엔드와 홈랩 인프라'],
    },
    {
      name: 'Q14. 주로 사용하는 기술 스택은 뭐야?',
      query: '주로 사용하는 기술 스택은 뭐야?',
      expectedSnippets: ['Java 21', 'Spring Boot', 'Proxmox VE'],
    },
    {
      name: 'Q15. 연락처와 깃허브 주소 알려줘',
      query: '이메일이나 깃허브 주소 알려줘',
      expectedSnippets: ['bw@example.com', 'https://github.com/bawool-dev'],
    },
    {
      name: 'Q16. 등록된 IT Lab 게시글 키워드 실시간 검색',
      query: 'ZFS 설정',
      expectedSnippets: ['IT Lab에서', 'Proxmox ZFS ARC 메모리 튜닝'],
    },
  ];

  for (const tc of offlineFaqCases) {
    it(tc.name, async () => {
      const res = await streamBuddyAgent(tc.query);
      expect(res.source).toBe('mock-router');
      for (const snippet of tc.expectedSnippets) {
        const matchesAnswerOrLink =
          res.answer.includes(snippet) || (res.links ?? []).some((l) => l.label.includes(snippet));
        expect(matchesAnswerOrLink, `Expected "${snippet}" in answer/links for "${tc.query}"`).toBe(true);
      }
      for (const forbidden of tc.forbiddenSnippets ?? []) {
        expect(res.answer).not.toContain(forbidden);
      }
    });
  }

  // === 상세 페이지 컨텍스트 Q&A 동작 검증 (#3) ===
  it('Q17. 글 상세에서 요약 요청 시 미완성 문구 없이 글 요약과 목차를 반환한다', async () => {
    const res = await streamBuddyAgent('이 글 핵심만 요약해 줘', {
      context: { type: 'POST', slug: 'nginx-keepalive-tuning', title: 'Nginx Keepalive 커넥션 튜닝 기록' },
    });
    expect(res.answer).toContain('Nginx Keepalive 커넥션 튜닝 기록');
    expect(res.answer).toContain('주요 목차');
    expect(res.answer).not.toContain('로컬 AI 엔진이 활성화되면');
  });

  it('Q18. 글 상세 컨텍스트가 켜져 있어도 "대표 프로젝트 소개해 줘"는 글 요약이 아니라 일반 Q&A로 넘긴다', async () => {
    const res = await streamBuddyAgent('대표 프로젝트 하나만 소개해 줘', {
      context: { type: 'POST', slug: 'nginx-keepalive-tuning', title: 'Nginx Keepalive 커넥션 튜닝 기록' },
    });
    expect(res.answer).toContain('대표 프로젝트인');
    expect(res.answer).not.toContain('Nginx Keepalive 커넥션 튜닝 기록');
  });

  it('Q18-2. 글 상세 컨텍스트가 켜져 있어도 "어떤 개발자인지 핵심만 알려줘"는 글 요약이 아니라 개발자 소개를 반환한다', async () => {
    const res = await streamBuddyAgent('어떤 개발자인지 핵심만 알려줘', {
      context: { type: 'POST', slug: 'nginx-keepalive-tuning', title: 'Nginx Keepalive 커넥션 튜닝 기록' },
    });
    expect(res.answer).toContain('BW');
    expect(res.answer).toContain('백엔드와 홈랩 인프라');
    expect(res.answer).not.toContain('Nginx Keepalive 커넥션 튜닝 기록');
  });

  it('Q19. 프로젝트 상세에서 요약 요청 시 프로젝트 요약·역할·스택을 반환한다', async () => {
    const res = await streamBuddyAgent('이 프로젝트 핵심만 요약해 줘', {
      context: { type: 'PROJECT', slug: 'bw-homelab-web', title: 'BW.lab 개인 홈랩 웹 플랫폼' },
    });
    expect(res.answer).toContain('BW.lab 개인 홈랩 웹 플랫폼');
    expect(res.answer).toContain('단독 구축');
    expect(res.answer).not.toContain('로컬 AI 엔진이 활성화되면');
  });

  // === 실시간 API 오류·스트리밍 파싱 회귀 검증 ===
  it('Q20. 400 VALIDATION_ERROR 시 서버 errors[0].reason 메시지를 표시한다', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 'VALIDATION_ERROR',
          message: '입력값이 올바르지 않습니다.',
          errors: [{ field: 'message', reason: '질문은 500자 이하로 입력해 주세요.' }],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const res = await streamBuddyAgent('너무 긴 질문 테스트');
    expect(res.source).toBe('rag-api');
    expect(res.answer).toBe('질문은 500자 이하로 입력해 주세요.');
  });

  it('Q21. SSE 스트리밍 정상 응답 시 meta, delta, done(queryLogId, feedbackToken)을 정확히 파싱한다', async () => {
    const encoder = new TextEncoder();
    const ssePayload = [
      'event:meta',
      'data:{"buddyId":"buggy","leadLine":"원리부터 정리해 볼게요!","links":[],"model":"qwen3-30b-a3b"}',
      '',
      'event:delta',
      'data:{"text":"Proxmox와 Docker로 "}',
      '',
      'event:delta',
      'data:{"text":"운영 중입니다."}',
      '',
      'event:done',
      'data:{"done":true,"queryLogId":42,"feedbackToken":"tok-abc-123"}',
      '',
    ].join('\n');

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(ssePayload));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    );

    const res = await streamBuddyAgent('Proxmox 구조 알려줘');
    expect(res.source).toBe('rag-api');
    expect(res.answer).toBe('Proxmox와 Docker로 운영 중입니다.');
    expect(res.queryLogId).toBe(42);
    expect(res.feedbackToken).toBe('tok-abc-123');
    expect(res.model).toBe('qwen3-30b-a3b');
  });

  it('Q22. routeBuddy는 키워드 기반으로 담당 버디를 정확히 분배한다', () => {
    expect(routeBuddy('Docker 컨테이너 네트워크 에러 분석').buddyId).toBe('buggy');
    expect(routeBuddy('개발자 대표 개발 기술은 뭐야?').buddyId).toBe('buggy');
    expect(routeBuddy('개발자에 대해 설명해줘').buddyId).toBe('lumo');
    expect(routeBuddy('BW.lab에서 AWS EKS 쿠버네티스 클러스터 운영한 기록 알려줘').buddyId).toBe('buggy');
    expect(routeBuddy('이 사이트는 어떻게 돌아가?').buddyId).toBe('buggy');
    expect(routeBuddy('블로그 글쓰기 아이디어랑 디자인 고민').buddyId).toBe('lumo');
    expect(routeBuddy('홈랩 포트폴리오를 면접관에게 어필할 때 강조하면 좋은 포인트 정리해줘').buddyId).toBe('lumo');
    expect(routeBuddy('어떤 개발자인지 소개해 줘').buddyId).toBe('lumo');
    expect(routeBuddy('오늘 할 일 체크리스트 3줄 요약').buddyId).toBe('pip');
    expect(routeBuddy('BW.lab 프로젝트랑 IT Lab 핵심 내용만 딱 3줄로 요약해줘!').buddyId).toBe('pip');
    expect(routeBuddy('대표 프로젝트 3줄로 요약해 줘').buddyId).toBe('pip');
  });

  it('Q23. 자유롭게 작성한 일반 질문에서 부분 문자열·회화 단어 오매칭 없이 자연스럽게 분배한다', () => {
    // "email" 안의 "ai"가 buggy를 오매칭하지 않아야 함
    expect(routeBuddy('email 주소 알려줘').buddyId).toBe('lumo');
    // "구글" 안의 "글"이 lumo를 오매칭하지 않아야 함
    expect(routeBuddy('구글 클라우드 써봤어?').buddyId).toBe('buggy');
    // "지금", "시작", "오늘", "간단히" 같은 일상 단어가 pip을 오매칭하지 않아야 함
    expect(routeBuddy('지금까지 해온 작업 중 제일 기억에 남는 건?').buddyId).toBe('lumo');
    expect(routeBuddy('개발을 처음 시작한 계기가 뭐야?').buddyId).toBe('lumo');
    expect(routeBuddy('자기소개 간단히 해줘').buddyId).toBe('lumo');
    expect(routeBuddy('오늘 좀 우울하네').buddyId).toBe('lumo');
    expect(routeBuddy('이력서 어떻게 정리하면 좋을까?').buddyId).toBe('lumo');
    // 추가 자유 질문 시나리오 (기술 / 캐릭터·협업 / 명시적 요약·체크리스트)
    expect(routeBuddy('번들 크기 어떻게 줄였어?').buddyId).toBe('buggy');
    expect(routeBuddy('캐릭터 3마리 아이디어 어디서 얻었어?').buddyId).toBe('lumo');
    expect(routeBuddy('협업 스타일이 어때?').buddyId).toBe('lumo');
    expect(routeBuddy('도커 트러블슈팅 핵심만 3줄 요약해 줘').buddyId).toBe('pip');
    expect(routeBuddy('배포 전 체크리스트 알려줘').buddyId).toBe('pip');
    expect(routeBuddy('이 글 핵심만 3줄로 정리해 줘').buddyId).toBe('pip');
    expect(routeBuddy('홈랩 만든 이유가 뭐야?').buddyId).toBe('lumo');
  });

  it('Q26. 서버 SSE meta에서 다른 버디로 전환되면 route.reason과 matchedKeywords도 전환된 버디 기준으로 동기화된다', async () => {
    const encoder = new TextEncoder();
    const ssePayload = [
      'event:meta',
      'data:{"buddyId":"lumo","leadLine":"따뜻하게 흐름부터 정리해 볼게요 ✨","links":[]}',
      '',
      'event:delta',
      'data:{"text":"홈랩을 직접 운영하며 경험을 쌓고 싶었어요."}',
      '',
      'event:done',
      'data:{"done":true,"queryLogId":101,"feedbackToken":"tok-switch-101"}',
      '',
    ].join('\n');

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(ssePayload));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    );

    // 프론트 사전 라우팅은 buggy이지만 서버 LLM이 lumo로 전환한 경우
    const res = await streamBuddyAgent('홈랩 서버 이야기가 궁금해');
    expect(res.buddyId).toBe('lumo');
    expect(res.route.buddyId).toBe('lumo');
    expect(res.route.reason).toContain('아이디어');
    expect(res.route.matchedKeywords).toEqual([]);
  });

  it('Q27. 자동 모드에서 lastBuddyId를 요청 본문에 포함하고, 인라인 마크다운 강조(**텍스트**)와 코드(`code`)를 안전하게 토큰화한다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ code: 'AI_DISABLED', message: '비활성화' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const res = await streamBuddyAgent('조금 더 자세히 설명해 줘', { lastBuddyId: 'lumo' });
    const reqInit = fetchSpy.mock.calls[0]?.[1];
    const reqBody = JSON.parse(String(reqInit?.body ?? '{}')) as { lastBuddyId?: string | null };
    expect(reqBody.lastBuddyId).toBe('lumo');
    // 오프라인 폴백에서도 키워드 미매칭 꼬리 질문은 lastBuddyId를 유지
    expect(res.buddyId).toBe('lumo');

    expect(parseInlineTokens('핵심은 **Proxmox VE**와 `docker compose`입니다.')).toEqual([
      { type: 'text', value: '핵심은 ' },
      { type: 'bold', value: 'Proxmox VE' },
      { type: 'text', value: '와 ' },
      { type: 'code', value: 'docker compose' },
      { type: 'text', value: '입니다.' },
    ]);
    // 파일명/식별자의 __언더스코어__는 볼드로 오인하지 않고 원문 보존
    expect(parseInlineTokens('V1__init.sql과 V2__analytics.sql의 __init__')).toEqual([
      { type: 'text', value: 'V1__init.sql과 V2__analytics.sql의 __init__' },
    ]);
    // 스트리밍 도중 닫히지 않은 **는 깨지지 않고 일반 텍스트로 안전 유지
    expect(parseInlineTokens('스트리밍 중 **아직 닫히지 않음')).toEqual([
      { type: 'text', value: '스트리밍 중 **아직 닫히지 않음' },
    ]);
    // 코드 펜스 내부의 # 주석은 마크다운 제목이 아니라 codeblock 원문으로 유지
    expect(parseChatBlocks('### 배포\n```bash\n# nginx 재기동\ndocker compose up -d\n```')).toEqual([
      { type: 'heading', content: '배포' },
      { type: 'codeblock', content: '# nginx 재기동\ndocker compose up -d' },
    ]);
  });

  it('Q28. 오프라인 폴백(askBuddyAgentMock) 대기 도중 abort되면 onMeta/onDelta 호출 없이 aborted: true를 반환한다', async () => {
    const controller = new AbortController();
    vi.spyOn(publicApi, 'getProfile').mockImplementationOnce(async () => {
      controller.abort();
      return MOCK_PROFILE;
    });

    const onMeta = vi.fn();
    const onDelta = vi.fn();
    const res = await streamBuddyAgent('어떤 개발자인지 소개해 줘', {
      signal: controller.signal,
      callbacks: { onMeta, onDelta },
    });

    expect(res.aborted).toBe(true);
    expect(res.answer).toBe('');
    expect(onMeta).not.toHaveBeenCalled();
    expect(onDelta).not.toHaveBeenCalled();
  });

  it('Q24. 사용자가 응답 중지(AbortController)를 누르면 오프라인 폴백 없이 즉시 aborted: true로 종료한다', async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => {
      controller.abort();
      throw new DOMException('Aborted', 'AbortError');
    });

    const onMeta = vi.fn();
    const res = await streamBuddyAgent('홈랩 구조 알려줘', {
      signal: controller.signal,
      callbacks: { onMeta },
    });

    expect(res.aborted).toBe(true);
    expect(res.source).toBe('rag-api');
    expect(res.answer).toBe('');
    expect(onMeta).not.toHaveBeenCalled();
  });

  it('Q25. 마지막 SSE done 이벤트 뒤에 개행이 없어도 버퍼 플러시로 queryLogId와 feedbackToken을 파싱한다', async () => {
    const encoder = new TextEncoder();
    const sseNoTrailingNewline = [
      'event:meta',
      'data:{"buddyId":"buggy","leadLine":"확인해 볼게요!","links":[]}',
      '',
      'event:delta',
      'data:{"text":"정상 응답입니다."}',
      '',
      'event:done',
      'data:{"done":true,"queryLogId":99,"feedbackToken":"tok-tail-99"}',
    ].join('\n'); // intentionally no trailing newline

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(sseNoTrailingNewline));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    );

    const res = await streamBuddyAgent('테스트');
    expect(res.answer).toBe('정상 응답입니다.');
    expect(res.queryLogId).toBe(99);
    expect(res.feedbackToken).toBe('tok-tail-99');
  });

  it('Q29. 사이트 운영 방식 질문은 buggy, 직접 운영 계기는 lumo, 한눈에 정리는 pip으로 일관 라우팅된다', () => {
    expect(routeBuddy('이 사이트가 어떻게 운영되는 거야?').buddyId).toBe('buggy');
    expect(routeBuddy('이 홈랩 사이트를 왜 직접 운영하게 됐어?').buddyId).toBe('lumo');
    expect(routeBuddy('이 사이트 운영 방식 한눈에 정리해줘').buddyId).toBe('pip');
  });
});
