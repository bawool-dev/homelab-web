import { publicApi } from '../api/publicApi';
import type { BuddyId } from '../content/buddies';

export interface BuddyRouteResult {
  buddyId: BuddyId;
  reason: string;
  matchedKeywords: string[];
  confidence: 'high' | 'medium' | 'default';
}

export interface BuddyLinkSuggestion {
  label: string;
  to: string;
  meta?: string;
}

export interface BuddyAgentResponse {
  buddyId: BuddyId;
  route: BuddyRouteResult;
  leadLine: string;
  answer: string;
  links?: BuddyLinkSuggestion[];
  model?: string;
  source: 'mock-router' | 'rag-api';
}

export interface BuddyHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface BuddyStreamCallbacks {
  onMeta?: (meta: {
    buddyId: BuddyId;
    leadLine: string;
    links?: BuddyLinkSuggestion[];
    model?: string;
    source: 'mock-router' | 'rag-api';
  }) => void;
  onDelta?: (delta: string, accumulated: string) => void;
}

const ROUTE_RULES: Record<
  BuddyId,
  {
    keywords: string[];
    reason: string;
    leadLines: string[];
  }
> = {
  buggy: {
    keywords: [
      '코드', '에러', '오류', '버그', '디버깅', '트러블슈팅', '예외', 'exception', '컴파일', '빌드',
      '테스트', '리팩토링', 'api', 'rest', 'jpa', 'sql', '쿼리', 'db', '데이터베이스', 'spring',
      '스프링', 'java', '자바', 'react', '리액트', 'typescript', 'gradle', 'npm', 'vite', 'git',
      '깃', 'github', '깃허브', 'sse', '스트리밍', '캐시',
      '홈랩', '서버', '미니pc', 'proxmox', '프록스목스', 'docker', '도커', '컨테이너', 'compose',
      'nginx', '엔진엑스', 'linux', '리눅스', 'ubuntu', '우분투', 'mariadb', '마리아', 'sqlite',
      '네트워크', '공유기', '포트', '포트포워딩', '방화벽', 'ufw', 'cloudflare', '클라우드플레어',
      '도메인', 'dns', 'ssl', 'tls', 'https', '인증서', '보안', 'csrf', '쿠키', '세션', '백업',
      '복구', 'cron', '로그', '모니터링',
      'ai', 'llm', 'rag', '벡터', '임베딩', 'ollama', '올라마', 'magnitude', 'gemma', '젬마',
      'qwen', '큐웬', '모델', '프롬프트', '아키텍처', '구조', '원리', '개념', '비교', '차이',
      '분석', '성능', '최적화', '부하', '메모리', 'ram', 'cpu', '문서', '가이드', '원인', '해결',
      '어떻게', '방법', '왜',
    ],
    reason: '기술 분석 · 디버깅 · 홈랩 인프라 질문',
    leadLines: [
      '오, 이건 원리를 파보면 재밌겠는데?',
      '잠깐만요, 돋보기로 핵심부터 짚어볼게요!',
      '아하! 이 구조는 차근차근 비교해 보면 깔끔해요.',
    ],
  },
  lumo: {
    keywords: [
      '글쓰기', '글', '초안', '브레인스토밍', '아이디어', '기획', '구조화', '정리', '방향',
      '컨셉', '콘셉트', '디자인', 'ui', 'ux', '색상', '컬러', '폰트', '레이아웃', '시안',
      '스토리', '주제', '제목', '문구', '슬로건', '카피', '블로그', '포스팅', '회고', '에세이', '메모',
      '소개', 'about', '프로필', '이력', '경력', '누구', '이름', '별명', '고민', '생각', '영감',
      '느낌', '분위기', '어때', '추천', '조언', '진로', '커리어', '공부', '취미', '커피',
      '인사', '안녕', '반가워', '뭐해', '심심', '피곤', '힘들', '위로',
    ],
    reason: '아이디어 · 글쓰기 · 디자인 · 고민 대화',
    leadLines: [
      '좋은 생각이야, 이렇게 묶어보면 어떨까?',
      '따뜻하게 흐름부터 정리해 볼게 ✨',
      '반짝이는 포인트가 보이는데, 같이 다듬어 보자!',
    ],
  },
  pip: {
    keywords: [
      '할 일', '할일', 'todo', '투두', '체크', '체크리스트', '일정', '스케줄', '계획', '플랜',
      '3줄', '요약', '핵심', '간단히', '짧게', '빨리', '바로', '지금', '오늘', '내일', '이번주',
      '우선순위', '단계', '순서', '액션', '실행', '시작', '완료', '마감', '진행',
      '프로젝트', '포트폴리오', '포폴', '작업물', '작품', '사이드', 'mvp', '로드맵',
      '배포', '오픈', '릴리즈', '런칭', '운영', '점검',
      '응원', '화이팅', '파이팅', '힘내', '가즈아', '해치우자',
    ],
    reason: '할 일 정리 · 빠른 요약 · 실행/프로젝트 질문',
    leadLines: [
      '좋아! 지금 바로 해치우자!',
      '오케이! 핵심만 딱 짚고 바로 움직이자!',
      '체크리스트 준비 끝! 지금 바로 시작해 볼까?',
    ],
  },
};

function pickOne<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

/**
 * Keyword-based Mock Router (synchronous, also usable for live preview while typing).
 * Future AI RAG upgrade: replace with lightweight intent classifier or LLM router.
 */
export function routeBuddy(query: string): BuddyRouteResult {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return {
      buddyId: 'buggy',
      reason: '기본 탐험가 대기 중',
      matchedKeywords: [],
      confidence: 'default',
    };
  }

  const scores: Record<BuddyId, { score: number; matches: string[] }> = {
    buggy: { score: 0, matches: [] },
    lumo: { score: 0, matches: [] },
    pip: { score: 0, matches: [] },
  };

  (['buggy', 'lumo', 'pip'] as BuddyId[]).forEach((id) => {
    for (const kw of ROUTE_RULES[id].keywords) {
      if (normalized.includes(kw)) {
        scores[id].score += kw.length >= 3 ? 2 : 1;
        scores[id].matches.push(kw);
      }
    }
  });

  // Deterministic tie-breaking priority: pip -> lumo -> buggy when scores tie (>0)
  const ordered: BuddyId[] = ['pip', 'lumo', 'buggy'];
  let bestId: BuddyId = 'buggy';
  let bestScore = 0;

  for (const id of ordered) {
    if (scores[id].score > bestScore) {
      bestScore = scores[id].score;
      bestId = id;
    }
  }

  if (bestScore === 0) {
    // Soft heuristic fallback based on punctuation/question style
    if (normalized.includes('?') || normalized.includes('왜') || normalized.includes('뭐')) {
      bestId = 'buggy';
    } else if (normalized.includes('!') || normalized.length <= 12) {
      bestId = 'pip';
    } else {
      bestId = 'lumo';
    }
    return {
      buddyId: bestId,
      reason: ROUTE_RULES[bestId].reason,
      matchedKeywords: [],
      confidence: 'default',
    };
  }

  return {
    buddyId: bestId,
    reason: ROUTE_RULES[bestId].reason,
    matchedKeywords: scores[bestId].matches.slice(0, 4),
    confidence: bestScore >= 2 ? 'high' : 'medium',
  };
}

/**
 * Local LLM (Magnitude / Ollama OpenAI-compatible) SSE streaming agent with automatic mock fallback.
 */
export async function streamBuddyAgent(
  rawQuery: string,
  options?: {
    forcedBuddyId?: BuddyId;
    history?: BuddyHistoryTurn[];
    callbacks?: BuddyStreamCallbacks;
    signal?: AbortSignal;
  },
): Promise<BuddyAgentResponse> {
  const query = rawQuery.trim();
  const forcedBuddyId = options?.forcedBuddyId;
  const callbacks = options?.callbacks;
  const baseRoute = forcedBuddyId
    ? {
        buddyId: forcedBuddyId,
        reason: `${forcedBuddyId} 직접 지정`,
        matchedKeywords: [],
        confidence: 'high' as const,
      }
    : routeBuddy(query);

  let partialReply: {
    buddyId: BuddyId;
    leadLine: string;
    links: BuddyLinkSuggestion[];
    model?: string;
    answer: string;
  } | null = null;

  try {
    const res = await fetch('/api/v1/ai/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        message: query,
        buddyId: forcedBuddyId ?? null,
        history: options?.history?.slice(-4) ?? [],
      }),
      signal: options?.signal,
    });

    if (res.status === 400) {
      let validationMessage = '질문은 1자 이상 500자 이하로 입력해 주세요.';
      try {
        const errJson = (await res.json()) as {
          message?: string;
          errors?: Array<{ field?: string; reason?: string }>;
        };
        if (errJson.errors && errJson.errors.length > 0 && errJson.errors[0].reason) {
          validationMessage = errJson.errors[0].reason;
        } else if (errJson.message) {
          validationMessage = errJson.message;
        }
      } catch {
        // fallback to default message
      }
      const validationReply: BuddyAgentResponse = {
        buddyId: baseRoute.buddyId,
        route: baseRoute,
        leadLine: '질문 길이를 확인해 주세요!',
        answer: validationMessage,
        source: 'rag-api',
      };
      callbacks?.onMeta?.({
        buddyId: validationReply.buddyId,
        leadLine: validationReply.leadLine,
        source: 'rag-api',
      });
      callbacks?.onDelta?.(validationReply.answer, validationReply.answer);
      return validationReply;
    }

    if (res.status === 429) {
      let limitMessage =
        '지금 다른 질문에 답변하는 중이에요. 몇 초 뒤에 다시 물어봐 주시면 바로 도와드릴게요!';
      let limitLead = '잠깐만 기다려 주세요!';
      try {
        const errJson = (await res.json()) as { code?: string; message?: string };
        if (errJson.message) {
          limitMessage = errJson.message;
        }
        if (errJson.code === 'AI_RATE_LIMITED') {
          limitLead = '오늘 질문 한도에 도달했어요!';
        }
      } catch {
        // fallback to default message
      }
      const busyReply: BuddyAgentResponse = {
        buddyId: baseRoute.buddyId,
        route: baseRoute,
        leadLine: limitLead,
        answer: limitMessage,
        source: 'rag-api',
      };
      callbacks?.onMeta?.({
        buddyId: busyReply.buddyId,
        leadLine: busyReply.leadLine,
        source: 'rag-api',
      });
      callbacks?.onDelta?.(busyReply.answer, busyReply.answer);
      return busyReply;
    }

    if (res.ok && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let currentEvent = 'message';
      let buddyId: BuddyId = baseRoute.buddyId;
      let leadLine = pickOne(ROUTE_RULES[buddyId].leadLines, query.length);
      let links: BuddyLinkSuggestion[] = [];
      let model: string | undefined;
      let answer = '';
      let streamError = false;

      const handleEvent = (eventName: string, dataLine: string) => {
        if (!dataLine) return;
        try {
          const parsed = JSON.parse(dataLine) as Record<string, unknown>;
          if (eventName === 'meta') {
            const rawBuddy = parsed.buddyId;
            if (rawBuddy === 'buggy' || rawBuddy === 'lumo' || rawBuddy === 'pip') {
              buddyId = rawBuddy;
            }
            if (typeof parsed.leadLine === 'string' && parsed.leadLine) {
              leadLine = parsed.leadLine;
            }
            if (Array.isArray(parsed.links)) {
              links = parsed.links as BuddyLinkSuggestion[];
            }
            if (typeof parsed.model === 'string') {
              model = parsed.model;
            }
            callbacks?.onMeta?.({ buddyId, leadLine, links, model, source: 'rag-api' });
          } else if (eventName === 'delta') {
            const chunk = typeof parsed.text === 'string' ? parsed.text : '';
            if (chunk) {
              answer += chunk;
              callbacks?.onDelta?.(chunk, answer);
            }
          } else if (eventName === 'error') {
            streamError = true;
          }
        } catch {
          // ignore malformed SSE JSON chunk
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            handleEvent(currentEvent, line.slice(5).trim());
          } else if (line === '') {
            currentEvent = 'message';
          }
        }
        if (answer.trim().length > 0) {
          partialReply = { buddyId, leadLine, links, model, answer };
        }
      }

      if (!streamError && answer.trim().length > 0) {
        return {
          buddyId,
          route: { ...baseRoute, buddyId },
          leadLine,
          answer: answer.trim(),
          links,
          model,
          source: 'rag-api',
        };
      }

      if (streamError && answer.trim().length > 0) {
        const interruptedAnswer = `${answer.trim()}\n\n(답변 생성이 잠시 중단되었어요. 다시 질문해 주시면 이어서 도와드릴게요!)`;
        callbacks?.onDelta?.('', interruptedAnswer);
        return {
          buddyId,
          route: { ...baseRoute, buddyId },
          leadLine,
          answer: interruptedAnswer,
          links,
          model,
          source: 'rag-api',
        };
      }
    }
  } catch {
    if (partialReply && partialReply.answer.trim().length > 0) {
      const interruptedAnswer = `${partialReply.answer.trim()}\n\n(답변 생성이 잠시 중단되었어요. 다시 질문해 주시면 이어서 도와드릴게요!)`;
      callbacks?.onDelta?.('', interruptedAnswer);
      return {
        buddyId: partialReply.buddyId,
        route: { ...baseRoute, buddyId: partialReply.buddyId },
        leadLine: partialReply.leadLine,
        answer: interruptedAnswer,
        links: partialReply.links,
        model: partialReply.model,
        source: 'rag-api',
      };
    }
    // AI_DISABLED(503) or local LLM offline before any tokens -> gracefully fall back to mock-router below
  }

  const fallback = await askBuddyAgentMock(query, forcedBuddyId);
  callbacks?.onMeta?.({
    buddyId: fallback.buddyId,
    leadLine: fallback.leadLine,
    links: fallback.links,
    source: 'mock-router',
  });
  callbacks?.onDelta?.(fallback.answer, fallback.answer);
  return fallback;
}

async function askBuddyAgentMock(
  rawQuery: string,
  forcedBuddyId?: BuddyId,
): Promise<BuddyAgentResponse> {
  const query = rawQuery.trim();
  const route = forcedBuddyId
    ? {
        buddyId: forcedBuddyId,
        reason: `${forcedBuddyId} 직접 지정`,
        matchedKeywords: [],
        confidence: 'high' as const,
      }
    : routeBuddy(query);

  const buddyId = route.buddyId;
  const q = query.toLowerCase();
  const seed = query.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const leadLine = pickOne(ROUTE_RULES[buddyId].leadLines, seed);

  // Try matching real IT Lab posts from the backend when available
  let livePostLinks: BuddyLinkSuggestion[] = [];
  try {
    const cleanKeyword = query
      .replace(/[?!.,]/g, '')
      .replace(/(알려줘|궁금해|궁금해요|보여줘|찾아줘|어떻게|무엇인가요|인가요|있나요|해줘|정리해줘)/g, '')
      .trim();

    if (cleanKeyword.length >= 2) {
      const postRes = await publicApi.getPosts({ q: cleanKeyword, page: 1, size: 3 });
      livePostLinks = postRes.data.map((p) => ({
        label: p.title,
        to: `/lab/${p.slug}`,
        meta: p.category.name,
      }));
    }
  } catch {
    // Graceful offline preview fallback
  }

  if (livePostLinks.length > 0) {
    return {
      buddyId,
      route,
      leadLine,
      answer:
        buddyId === 'buggy'
          ? `IT Lab에서 관련 기록 ${livePostLinks.length}건을 찾았어요! 원인과 해결 흐름을 바로 읽어보실 수 있어요.`
          : buddyId === 'lumo'
            ? `관련된 기록 ${livePostLinks.length}건을 모아봤어. 이걸 바탕으로 아이디어를 이어가면 좋겠다 ✨`
            : `딱 맞는 기록 ${livePostLinks.length}건 바로 찾았어! 아래에서 빠르게 확인하고 적용해 보자!`,
      links: livePostLinks,
      source: 'mock-router',
    };
  }

  // Domain-specific helpful mock answers by routed buddy
  if (buddyId === 'buggy') {
    if (q.includes('rag') || q.includes('ai')) {
      return {
        buddyId,
        route,
        leadLine,
        answer:
          '앞으로 홈랩 서버에 마크다운 청킹 → 임베딩 → 벡터 검색 기반 RAG 파이프라인을 붙여, IT Lab의 모든 문서를 근거로 정확하게 답할 수 있게 업그레이드할 예정이에요.',
        links: [
          { label: 'IT Lab 문서 아카이브', to: '/lab', meta: 'RAG 지식 소스' },
          { label: '홈랩 환경 & About', to: '/about', meta: 'Infra Spec' },
        ],
        source: 'mock-router',
      };
    }

    if (q.includes('홈랩') || q.includes('서버') || q.includes('proxmox') || q.includes('docker')) {
      return {
        buddyId,
        route,
        leadLine,
        answer:
          'BW.lab은 Proxmox VE 9.3 위의 Ubuntu 24.04 VM에서 Docker Compose(Spring Boot 3.4 · React 19 · MariaDB 11.4 · Nginx)로 직접 셀프 호스팅 중이며, TLS 1.3과 systemd 자동 백업까지 운영하고 있어요.',
        links: [
          { label: 'IT Lab 인프라 기록 보기', to: '/lab', meta: 'Homelab' },
          { label: 'About · 서버 구성 보기', to: '/about', meta: 'Architecture' },
        ],
        source: 'mock-router',
      };
    }

    return {
      buddyId,
      route,
      leadLine,
      answer: `“${query}” 주제는 원인 → 구조 → 대안 비교 순서로 파고들면 명확해져요. 추후 실제 AI RAG API가 연결되면 BW.lab 문서와 코드를 직접 근거로 분석해 드릴게요!`,
      links: [{ label: 'IT Lab 기술 기록 탐색', to: '/lab', meta: 'buggy 추천' }],
      source: 'mock-router',
    };
  }

  if (buddyId === 'lumo') {
    return {
      buddyId,
      route,
      leadLine,
      answer: `“${query}”는 ① 핵심 문제 한 줄 정의 ② 꼭 전하고 싶은 포인트 3가지 ③ 독자가 바로 얻을 가치 순서로 묶어보면 훨씬 선명해질 거야. 같이 조금씩 다듬어 볼까?`,
      links: [
        { label: 'About · BW의 이야기', to: '/about', meta: 'lumo 추천' },
        { label: 'IT Lab 글감 둘러보기', to: '/lab', meta: 'Notes' },
      ],
      source: 'mock-router',
    };
  }

  // pip (Action / Todo / 3-line summary / Projects)
  if (q.includes('프로젝트') || q.includes('포트폴리오') || q.includes('배포')) {
    try {
      const home = await publicApi.getHome();
      if (home.featuredProjects.length > 0) {
        return {
          buddyId,
          route,
          leadLine,
          answer: '직접 만들고 실서버에 올린 대표 프로젝트들이야! 바로 클릭해서 아키텍처와 회고를 확인해 봐!',
          links: home.featuredProjects.slice(0, 3).map((p) => ({
            label: p.title,
            to: `/projects/${p.slug}`,
            meta: p.type,
          })),
          source: 'mock-router',
        };
      }
    } catch {
      // ignore offline
    }
  }

  return {
    buddyId,
    route,
    leadLine,
    answer: `“${query}” 바로 실행 플랜 3줄 요약!\n1) 가장 작은 목표 하나만 먼저 확정하기\n2) 15분 안에 첫 결과물 띄워보기\n3) 체크리스트 완료 표시하고 다음 단계로 넘어가기!`,
    links: [{ label: 'Projects 아카이브 바로가기', to: '/projects', meta: 'pip 추천' }],
    source: 'mock-router',
  };
}
