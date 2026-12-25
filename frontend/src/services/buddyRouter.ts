import { publicApi } from '../api/publicApi';
import type { BuddyChatContext, BuddyId } from '../content/buddies';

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

export interface BuddyCitation {
  title: string;
  section: string;
  to: string;
  type: 'POST' | 'PROJECT' | string;
}

export interface BuddyAgentResponse {
  buddyId: BuddyId;
  route: BuddyRouteResult;
  leadLine: string;
  answer: string;
  links?: BuddyLinkSuggestion[];
  citations?: BuddyCitation[];
  model?: string;
  source: 'mock-router' | 'rag-api';
  queryLogId?: number;
  feedbackToken?: string;
  aborted?: boolean;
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
    citations?: BuddyCitation[];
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
      '코드', '에러', '오류', '버그', '디버깅', '트러블슈팅', '트러블', '예외', 'exception', '컴파일', '빌드',
      '테스트', '리팩토링', 'api', 'rest', 'jpa', 'sql', '쿼리', 'db', '데이터베이스', '인덱스', '트랜잭션',
      'spring', '스프링', 'java', '자바', 'react', '리액트', 'typescript', 'gradle', 'npm', 'vite', '번들',
      '프론트', '프론트엔드', '백엔드', '인프라', '스택', '기술', '기술 스택', '기술스택',
      '개발 기술', '개발기술', '대표 기술', '대표기술', '주력 기술', '주력기술', '프로그래밍', '프레임워크', '라이브러리',
      'git', '깃', 'github', '깃허브',
      'sse', '스트리밍', '캐시', '캐싱', '동시성',
      '홈랩', '서버', '미니pc', 'proxmox', '프록스목스', 'docker', '도커', '컨테이너', 'compose',
      'nginx', '엔진엑스', 'linux', '리눅스', 'ubuntu', '우분투', 'mariadb', '마리아', 'sqlite',
      '네트워크', '공유기', '포트', '포트포워딩', '방화벽', 'ufw', 'cloudflare', '클라우드플레어',
      '도메인', 'dns', 'ssl', 'tls', 'https', '인증서', '보안', 'csrf', '쿠키', '세션', '백업',
      '복구', 'cron', '로그', '모니터링', '배포', '운영', '운영되', '어떻게 운영', '운영 방식', '운영방식',
      '운영 구조', '운영 환경', '사이트 구조', '웹사이트 구조', '서비스 구조', '어떻게 돌아',
      '점검', '자동화', 'systemd', 'lxc',
      '쿠버네티스', 'k8s', 'aws', 'eks', '클러스터', '클라우드', '장애', '로그인', '트래픽',
      'ai', 'llm', 'rag', '벡터', '임베딩', 'ollama', '올라마', 'magnitude', 'gemma', '젬마',
      'qwen', '큐웬', '모델', '프롬프트', '라우팅', '라우터', '2-pass', '어떻게 나눠',
      '아키텍처', '구조', '원리', '개념', '비교', '차이',
      '분석', '성능', '최적화', '부하', '메모리', 'ram', 'cpu', '문서', '가이드', '원인', '해결',
      '돌아가', '방법',
    ],
    reason: '기술 분석 · 스택 · 홈랩 인프라',
    leadLines: [
      '오, 이건 원리부터 짚어보면 아주 깔끔해요!',
      '잠깐만요, 돋보기로 핵심 근거부터 짚어볼게요!',
      '아하! 이 구조는 차근차근 나눠 보면 명확해요.',
    ],
  },
  lumo: {
    keywords: [
      '글쓰기', '초안', '브레인스토밍', '아이디어', '기획', '구조화', '정리', '방향',
      '컨셉', '콘셉트', '디자인', 'ui', 'ux', '색상', '컬러', '폰트', '레이아웃', '시안',
      '스토리', '주제', '제목', '문구', '슬로건', '카피', '블로그', '포스팅', '회고', '에세이', '메모',
      '캐릭터', '버디',
      '소개', '자기소개', '개발자', 'about', '프로필', '이력', '경력', '누구', '이름', '별명',
      '계기', '동기', '성장', '이직', '협업', '성격', '가치관', '철학', '목표', '왜 직접', '직접 운영',
      '만든 이유', '구축 이유', '운영 이유', '시작한 이유', '만든 계기', '개발 계기',
      '고민', '생각', '영감', '느낌', '분위기', '어때', '추천', '조언', '진로', '커리어', '공부', '취미',
      '커피', '기억', '기분', '면접', '어필', '강조', '확장', '개선', '브랜딩', '포인트', '장점', '강점', '특징',
      '인사', '안녕', '반가워', '뭐해', '심심', '피곤', '힘들', '힘든', '우울', '위로', '이메일', 'email', '연락',
    ],
    reason: '개발자 소개 · 기획 · 디자인 · 아이디어',
    leadLines: [
      '좋은 포인트예요! 따뜻하게 흐름부터 풀어드릴게요 ✨',
      '그 부분이 궁금하셨군요! 차분히 정리해 드릴게요 ✨',
      '반짝이는 관점이에요! 같이 다듬어 볼까요?',
    ],
  },
  pip: {
    keywords: [
      '할 일', '할일', 'todo', '투두', '체크', '체크리스트', '일정', '스케줄', '계획', '플랜',
      '3줄', '요약', '한눈에', '핵심만', '한줄', '한 줄', 'tldr',
      '우선순위', '액션', '실행', '마감', '로드맵',
      '응원', '화이팅', '파이팅', '힘내', '가즈아', '해치우자',
    ],
    reason: '3줄 요약 · 체크리스트 · 빠른 실행',
    leadLines: [
      '좋아요! 핵심만 딱 잡아서 바로 정리해 드릴게요!',
      '오케이! 서론 빼고 1·2·3으로 빠르게 압축해 드릴게요!',
      '체크리스트 준비 끝! 지금 바로 확인해 보세요!',
    ],
  },
};

function pickOne<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

export function getBuddyRouteReason(buddyId: BuddyId): string {
  return ROUTE_RULES[buddyId].reason;
}

function buildResolvedRoute(baseRoute: BuddyRouteResult, resolvedBuddyId: BuddyId): BuddyRouteResult {
  if (resolvedBuddyId === baseRoute.buddyId) {
    return baseRoute;
  }
  return {
    buddyId: resolvedBuddyId,
    reason: ROUTE_RULES[resolvedBuddyId].reason,
    matchedKeywords: [],
    confidence: 'high',
  };
}

const PIP_STRONG_HINTS = new Set([
  '3줄', '요약', '한눈에', '핵심만', '한줄', '한 줄', 'tldr',
  '할 일', '할일', 'todo', '투두', '체크리스트', '일정', '스케줄', '우선순위',
  '응원', '화이팅', '파이팅',
]);

function isAsciiAlnumWord(kw: string): boolean {
  return /^[a-z0-9]+$/.test(kw);
}

function matchesKeyword(text: string, kw: string): boolean {
  if (!isAsciiAlnumWord(kw)) {
    return text.includes(kw);
  }
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`).test(text);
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
      if (matchesKeyword(normalized, kw)) {
        const weight = id === 'pip' && PIP_STRONG_HINTS.has(kw) ? 5 : kw.length >= 3 ? 2 : 1;
        scores[id].score += weight;
        scores[id].matches.push(kw);
      }
    }
  });

  // Deterministic tie-breaking priority: buggy -> lumo -> pip when scores tie (>0)
  const ordered: BuddyId[] = ['buggy', 'lumo', 'pip'];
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
    lastBuddyId?: BuddyId;
    history?: BuddyHistoryTurn[];
    context?: BuddyChatContext | null;
    callbacks?: BuddyStreamCallbacks;
    signal?: AbortSignal;
  },
): Promise<BuddyAgentResponse> {
  const query = rawQuery.trim();
  const forcedBuddyId = options?.forcedBuddyId;
  const context = options?.context ?? null;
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
    citations: BuddyCitation[];
    model?: string;
    answer: string;
  } | null = null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream, application/json',
  };
  if (typeof document !== 'undefined' && document.cookie) {
    const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (xsrfMatch?.[1]) {
      headers['X-XSRF-TOKEN'] = decodeURIComponent(xsrfMatch[1]);
    }
  }

  try {
    const res = await fetch('/api/v1/ai/chat/stream', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: query,
        buddyId: forcedBuddyId ?? null,
        lastBuddyId: forcedBuddyId ? null : (options?.lastBuddyId ?? null),
        history: options?.history?.slice(-4) ?? [],
        contextType: context?.type ?? null,
        contextSlug: context?.slug ?? null,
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
      let citations: BuddyCitation[] = [];
      let model: string | undefined;
      let answer = '';
      let streamError = false;
      let queryLogId: number | undefined;
      let feedbackToken: string | undefined;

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
            if (Array.isArray(parsed.citations)) {
              citations = parsed.citations as BuddyCitation[];
            }
            if (typeof parsed.model === 'string') {
              model = parsed.model;
            }
            callbacks?.onMeta?.({ buddyId, leadLine, links, citations, model, source: 'rag-api' });
          } else if (eventName === 'delta') {
            const chunk = typeof parsed.text === 'string' ? parsed.text : '';
            if (chunk) {
              answer += chunk;
              callbacks?.onDelta?.(chunk, answer);
            }
          } else if (eventName === 'done') {
            if (typeof parsed.queryLogId === 'number') {
              queryLogId = parsed.queryLogId;
            }
            if (typeof parsed.feedbackToken === 'string' && parsed.feedbackToken) {
              feedbackToken = parsed.feedbackToken;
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
        if (done) {
          buffer += decoder.decode();
          break;
        }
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
          partialReply = { buddyId, leadLine, links, citations, model, answer };
        }
      }

      // 마지막 청크 뒤에 개행이 없는 경우 잔여 버퍼를 플러시해 event:done 등의 유실을 방지
      if (buffer.trim().length > 0) {
        for (const line of buffer.split(/\r?\n/)) {
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            handleEvent(currentEvent, line.slice(5).trim());
          }
        }
        if (answer.trim().length > 0) {
          partialReply = { buddyId, leadLine, links, citations, model, answer };
        }
      }

      if (!streamError && answer.trim().length > 0) {
        return {
          buddyId,
          route: buildResolvedRoute(baseRoute, buddyId),
          leadLine,
          answer: answer.trim(),
          links,
          citations,
          model,
          source: 'rag-api',
          queryLogId,
          feedbackToken,
        };
      }

      if (streamError && answer.trim().length > 0) {
        const interruptedAnswer = `${answer.trim()}\n\n(답변 생성이 잠시 중단되었어요. 다시 질문해 주시면 이어서 도와드릴게요!)`;
        callbacks?.onDelta?.('', interruptedAnswer);
        return {
          buddyId,
          route: buildResolvedRoute(baseRoute, buddyId),
          leadLine,
          answer: interruptedAnswer,
          links,
          citations,
          model,
          source: 'rag-api',
        };
      }
    }
  } catch {
    if (options?.signal?.aborted) {
      if (partialReply && partialReply.answer.trim().length > 0) {
        return {
          buddyId: partialReply.buddyId,
          route: buildResolvedRoute(baseRoute, partialReply.buddyId),
          leadLine: partialReply.leadLine,
          answer: partialReply.answer.trim(),
          links: partialReply.links,
          citations: partialReply.citations,
          model: partialReply.model,
          source: 'rag-api',
          aborted: true,
        };
      }
      return {
        buddyId: baseRoute.buddyId,
        route: baseRoute,
        leadLine: '',
        answer: '',
        source: 'rag-api',
        aborted: true,
      };
    }
    if (partialReply && partialReply.answer.trim().length > 0) {
      const interruptedAnswer = `${partialReply.answer.trim()}\n\n(답변 생성이 잠시 중단되었어요. 다시 질문해 주시면 이어서 도와드릴게요!)`;
      callbacks?.onDelta?.('', interruptedAnswer);
      return {
        buddyId: partialReply.buddyId,
        route: buildResolvedRoute(baseRoute, partialReply.buddyId),
        leadLine: partialReply.leadLine,
        answer: interruptedAnswer,
        links: partialReply.links,
        citations: partialReply.citations,
        model: partialReply.model,
        source: 'rag-api',
      };
    }
    // AI_DISABLED(503) or local LLM offline before any tokens -> gracefully fall back to mock-router below
  }

  if (options?.signal?.aborted) {
    return {
      buddyId: baseRoute.buddyId,
      route: baseRoute,
      leadLine: '',
      answer: '',
      source: 'rag-api',
      aborted: true,
    };
  }

  const fallback = await askBuddyAgentMock(query, forcedBuddyId, context, options?.lastBuddyId);
  if (options?.signal?.aborted) {
    return {
      buddyId: baseRoute.buddyId,
      route: baseRoute,
      leadLine: '',
      answer: '',
      source: 'rag-api',
      aborted: true,
    };
  }
  callbacks?.onMeta?.({
    buddyId: fallback.buddyId,
    leadLine: fallback.leadLine,
    links: fallback.links,
    source: 'mock-router',
  });
  callbacks?.onDelta?.(fallback.answer, fallback.answer);
  return fallback;
}

export async function submitBuddyFeedback(
  queryLogId: number,
  feedbackToken: string,
  feedback: 'UP' | 'DOWN',
): Promise<boolean> {
  try {
    const res = await fetch('/api/v1/ai/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queryLogId, feedbackToken, feedback }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

let cachedAiEnabled: { value: boolean; fetchedAt: number } | null = null;
let aiStatusInFlight: Promise<boolean> | null = null;
const AI_STATUS_CACHE_TTL_MS = 60_000;

export async function getAiEnabledStatus(): Promise<boolean> {
  if (cachedAiEnabled && Date.now() - cachedAiEnabled.fetchedAt < AI_STATUS_CACHE_TTL_MS) {
    return cachedAiEnabled.value;
  }
  if (aiStatusInFlight) {
    return aiStatusInFlight;
  }
  aiStatusInFlight = (async () => {
    try {
      const res = await fetch('/api/v1/ai/status');
      if (res.ok) {
        const json = (await res.json()) as { data?: { enabled?: boolean } };
        const enabled = Boolean(json.data?.enabled);
        cachedAiEnabled = { value: enabled, fetchedAt: Date.now() };
        return enabled;
      }
    } catch {
      // ignore offline
    } finally {
      aiStatusInFlight = null;
    }
    return false;
  })();
  return aiStatusInFlight;
}

interface CuratedFaqEntry {
  buddyId: BuddyId;
  keywords: string[];
  answer: string;
  links: BuddyLinkSuggestion[];
}

const CURATED_FAQ: CuratedFaqEntry[] = [
  {
    buddyId: 'buggy',
    keywords: ['장애', '어려웠던', '트러블슈팅', '트러블', '버그', '문제 해결', '고친', '에러', '원인'],
    answer:
      '실운영을 가정해 해결한 대표 트러블슈팅 3가지입니다.\n1) 조회수 증가 시 MariaDB ON UPDATE CURRENT_TIMESTAMP가 수정일(updated_at)을 덮어쓰던 문제를 JPQL 명시 보존 + 회귀 테스트로 차단\n2) 로컬 LLM 스트리밍 타임아웃 시 동시 요청 누적 및 이탈 슬롯 점유를 HttpClient.sendAsync + InputStream.close() + 5초 SSE Keepalive로 해결\n3) Cloudflare Proxy 뒤 실제 IP 복원과 Nginx 정적 경로 보안 헤더 상속 누락을 보강했습니다.',
    links: [
      { label: 'IT Lab 트러블슈팅 기록 보기', to: '/lab', meta: 'Troubleshooting' },
      { label: '대표 프로젝트 아카이브', to: '/projects', meta: 'Projects' },
    ],
  },
  {
    buddyId: 'lumo',
    keywords: ['왜 직접', '왜 홈랩', '직접 운영', '셀프 호스팅', '홈랩 계기', '운영 계기', '홈랩 이유'],
    answer:
      '클라우드 PaaS의 자동 배포만으로는 경험하기 어려운 네트워크(이중 공유기·포트포워딩·Cloudflare Real-IP), TLS 인증서 자동 갱신, 자동 DB·파일 백업, 로컬 LLM 동시성 제어까지 서비스의 처음과 끝을 직접 책임지며 체득하기 위해 집 미니 PC에 홈랩을 구축했습니다.',
    links: [
      { label: 'About · 개발자 소개 & 홈랩 이야기', to: '/about', meta: 'About' },
      { label: 'IT Lab 구축 기록 보기', to: '/lab', meta: 'Homelab' },
    ],
  },
  {
    buddyId: 'buggy',
    keywords: ['어떻게 돌아가', '사이트 구조', '아키텍처', '홈랩', '서버', '인프라', 'proxmox', 'docker', 'nginx', 'cloudflare'],
    answer:
      'BW.lab은 집 미니 PC의 Proxmox VE 가상화 환경 위에서 Docker Compose(Spring Boot · MariaDB · React · Nginx)로 셀프 호스팅 중입니다. 앞단은 Cloudflare Proxy와 TLS 1.3으로 보호하고, 일일 자동 DB/파일 백업과 실시간 가동 상태를 홈 화면에 연동해 운영하고 있습니다.',
    links: [
      { label: 'IT Lab 인프라 기록 보기', to: '/lab', meta: 'Architecture' },
      { label: 'About · 기술 스택 & 환경', to: '/about', meta: 'About' },
    ],
  },
  {
    buddyId: 'buggy',
    keywords: ['보안', '배포', '백업', '인증', 'csrf', '방화벽', '로그인', '권한'],
    answer:
      '관리자 API는 Spring Security HttpOnly 세션 + SPA CSRF 토큰 + 5회 실패 10분 잠금으로 보호합니다. Nginx는 Cloudflare 공식 IP 대역에서만 실제 방문자 IP를 복원해 Rate Limit을 적용하며, deploy.sh는 Nginx 강제 재기동과 프록시 헬스체크를, backup.sh는 .tmp 임시파일 기반 원자적 DB·업로드 백업을 수행합니다.',
    links: [
      { label: 'IT Lab 보안·배포 기록', to: '/lab', meta: 'Security & Ops' },
      { label: '프로젝트 상세 보기', to: '/projects', meta: 'Projects' },
    ],
  },
  {
    buddyId: 'pip',
    keywords: ['rag', 'ai', 'llm', '스트리밍', '버디', '모델', 'qwen', 'gemma', 'magnitude', 'ollama'],
    answer:
      '집 미니 PC의 OpenAI 호환 로컬 LLM(Magnitude/Ollama)을 Spring Boot 백엔드에 연결할 수 있도록 공개 MariaDB 데이터 기반 소제목 섹션 RAG 컨텍스트 주입과 SSE 실시간 스트리밍을 구현했습니다. Semaphore 동시성 제어, 5초 Keepalive 이탈 슬롯 회수, 3단 일일 한도, 모델별 응답 속도·만족도 비교 대시보드까지 갖추고 있습니다.',
    links: [
      { label: '대표 프로젝트 보기', to: '/projects', meta: 'AI Architecture' },
      { label: 'IT Lab 기술 기록', to: '/lab', meta: 'RAG Source' },
    ],
  },
  {
    buddyId: 'pip',
    keywords: ['성능', '최적화', '번들', '속도', '프론트', 'react', '코드 스플리팅', '로딩', '안정성'],
    answer:
      'React.lazy + Rolldown 벤더 청크 분리로 공개 홈 메인 번들을 1,003 kB에서 148 kB(-85%)로 경량화해 관리자 12개 화면과 마크다운 하이라이터를 초기 로딩에서 완전 제외했습니다. 배포 직후 청크 404를 자동 복구하는 vite:preloadError 가드와 30분 세션 만료 시 글 유실을 막는 sessionStorage 임시저장도 적용했습니다.',
    links: [
      { label: 'IT Lab 성능·안정성 기록', to: '/lab', meta: 'Performance' },
      { label: 'Projects 아카이브', to: '/projects', meta: 'Projects' },
    ],
  },
  {
    buddyId: 'buggy',
    keywords: ['테스트', '검증', '품질', '리뷰', '유지보수'],
    answer:
      '인증·잠금·권한 차단, 조회수 증가 시 수정일 불변, AI 동시성·타임아웃 스트림 취소·한도 환불·피드백 토큰 검증, 관리자 전용 개인 스튜디오 CRUD까지 백엔드 통합 테스트와 TypeScript 프로덕션 빌드로 회귀를 자동 검증하고 있습니다.',
    links: [
      { label: 'IT Lab 기록 보기', to: '/lab', meta: 'Engineering' },
      { label: 'Projects 아카이브', to: '/projects', meta: 'Projects' },
    ],
  },
];

function isDocumentSummaryRequest(q: string): boolean {
  if (q.includes('대표 프로젝트') || q.includes('전체 프로젝트') || q.includes('포트폴리오')) {
    return false;
  }
  return ['요약', '핵심', '정리', '이 글', '이 프로젝트', '이 내용'].some((kw) => q.includes(kw));
}

function extractMarkdownOutline(content: string): string {
  const headings = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^#{1,3}\s+/.test(line))
    .map((line) => line.replace(/^#{1,3}\s+/, '').trim())
    .slice(0, 4);
  if (headings.length === 0) return '';
  return `\n주요 목차: ${headings.join(' · ')}`;
}

async function askBuddyAgentMock(
  rawQuery: string,
  forcedBuddyId?: BuddyId,
  context?: BuddyChatContext | null,
  lastBuddyId?: BuddyId,
): Promise<BuddyAgentResponse> {
  const query = rawQuery.trim();
  const baseRoute = forcedBuddyId
    ? {
        buddyId: forcedBuddyId,
        reason: `${forcedBuddyId} 직접 지정`,
        matchedKeywords: [],
        confidence: 'high' as const,
      }
    : routeBuddy(query);
  const route =
    !forcedBuddyId && baseRoute.confidence === 'default' && lastBuddyId
      ? {
          buddyId: lastBuddyId,
          reason: ROUTE_RULES[lastBuddyId].reason,
          matchedKeywords: [],
          confidence: 'default' as const,
        }
      : baseRoute;

  const buddyId = route.buddyId;
  const q = query.toLowerCase();
  const seed = query.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const leadLine = pickOne(ROUTE_RULES[buddyId].leadLines, seed);

  // 1) 개발자 소개 / 기술 스택 / 연락처 질문 -> 현재 글을 보는 중에도 우선 응답
  if (
    q.includes('어떤 개발자') ||
    q.includes('자기소개') ||
    q.includes('개발자 소개') ||
    q.includes('기술 스택') ||
    q.includes('주로 사용') ||
    q.includes('연락') ||
    q.includes('이메일') ||
    q.includes('깃허브') ||
    q.includes('github') ||
    q.includes('강점') ||
    q.includes('역량')
  ) {
    try {
      const profile = await publicApi.getProfile();
      const skillSummary = profile.skills
        .slice(0, 3)
        .map((g) => `${g.category}: ${g.items.slice(0, 4).join(', ')}`)
        .join('\n');
      const contactLine = [
        profile.email ? `Email: ${profile.email}` : null,
        profile.githubUrl ? `GitHub: ${profile.githubUrl}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return {
        buddyId: forcedBuddyId ?? 'lumo',
        route: { ...route, buddyId: forcedBuddyId ?? 'lumo' },
        leadLine: pickOne(ROUTE_RULES[forcedBuddyId ?? 'lumo'].leadLines, seed),
        answer: `${profile.name} — ${profile.headline}\n${skillSummary ? `\n${skillSummary}` : ''}${contactLine ? `\n\n${contactLine}` : ''}`,
        links: [
          { label: 'About · 상세 경력 & 기술 스택', to: '/about', meta: 'Profile' },
          { label: '대표 프로젝트 아카이브', to: '/projects', meta: 'Projects' },
        ],
        source: 'mock-router',
      };
    } catch {
      // fall through to curated FAQ
    }
  }

  // 2) 현재 보고 있는 글/프로젝트 요약 요청일 때만 해당 문서 요약 반환 (일반 질문은 아래 Q&A로 전달)
  if (context && isDocumentSummaryRequest(q)) {
    try {
      if (context.type === 'POST') {
        const post = await publicApi.getPostBySlug(context.slug);
        const excerpt = post.summary || post.content.replace(/[#*`>\-\n]+/g, ' ').trim().slice(0, 220);
        const outline = extractMarkdownOutline(post.content);
        return {
          buddyId: forcedBuddyId ?? 'buggy',
          route: { ...route, buddyId: forcedBuddyId ?? 'buggy' },
          leadLine: pickOne(ROUTE_RULES[forcedBuddyId ?? 'buggy'].leadLines, seed),
          answer: `「${post.title}」 핵심 요약이에요.\n${excerpt}${outline}`,
          links: [{ label: post.title, to: `/lab/${post.slug}`, meta: `현재 글 · ${post.category.name}` }],
          source: 'mock-router',
        };
      }
      if (context.type === 'PROJECT') {
        const proj = await publicApi.getProjectBySlug(context.slug);
        const stackLine = proj.techStack.length > 0 ? `\n주요 스택: ${proj.techStack.slice(0, 6).join(', ')}` : '';
        const roleLine = proj.role ? `\n담당 역할: ${proj.role}` : '';
        const outline = extractMarkdownOutline(proj.content);
        return {
          buddyId: forcedBuddyId ?? 'pip',
          route: { ...route, buddyId: forcedBuddyId ?? 'pip' },
          leadLine: pickOne(ROUTE_RULES[forcedBuddyId ?? 'pip'].leadLines, seed),
          answer: `「${proj.title}」 핵심 요약이에요.\n${proj.summary}${roleLine}${stackLine}${outline}`,
          links: [{ label: proj.title, to: `/projects/${proj.slug}`, meta: `현재 프로젝트 · ${proj.type}` }],
          source: 'mock-router',
        };
      }
    } catch {
      // fall through to standard mock router
    }
  }

  // 2) 사전 작성된 핵심 면접/방문자 Q&A 매칭 (장애·보안·로그인·아키텍처 등 구체 주제를 우선 매칭)
  const matchedFaq = CURATED_FAQ.find((entry) => entry.keywords.some((kw) => q.includes(kw)));
  if (matchedFaq) {
    const resolvedBuddy = forcedBuddyId ?? matchedFaq.buddyId;
    return {
      buddyId: resolvedBuddy,
      route: { ...route, buddyId: resolvedBuddy },
      leadLine: pickOne(ROUTE_RULES[resolvedBuddy].leadLines, seed),
      answer: matchedFaq.answer,
      links: matchedFaq.links,
      source: 'mock-router',
    };
  }

  // 3) 다른 구체 Q&A에 해당하지 않는 프로젝트 소개 질문 -> 실제 DB featuredProjects 기반 응답
  if (q.includes('프로젝트') || q.includes('포트폴리오') || q.includes('대표작')) {
    try {
      const home = await publicApi.getHome();
      if (home.featuredProjects.length > 0) {
        const top = home.featuredProjects[0];
        const stackText = top.techStack.slice(0, 4).join(', ');
        return {
          buddyId: forcedBuddyId ?? 'pip',
          route: { ...route, buddyId: forcedBuddyId ?? 'pip' },
          leadLine: pickOne(ROUTE_RULES[forcedBuddyId ?? 'pip'].leadLines, seed),
          answer: `대표 프로젝트인 「${top.title}」를 먼저 추천해요!\n${top.summary}${stackText ? `\n주요 스택: ${stackText}` : ''}\n아래 링크에서 아키텍처와 상세 회고를 바로 확인하실 수 있어요.`,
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

  // 4) 실제 IT Lab 게시글 키워드 검색 매칭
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
    // Graceful offline fallback
  }

  if (livePostLinks.length > 0) {
    return {
      buddyId,
      route,
      leadLine,
      answer: `IT Lab에서 "${query}"와 관련된 기술 기록 ${livePostLinks.length}건을 찾았어요. 아래 글에서 원인과 해결 과정을 바로 확인하실 수 있습니다.`,
      links: livePostLinks,
      source: 'mock-router',
    };
  }

  // 5) 그 외 자유 질문 -> 미완성 문구 없이 실제 핵심 섹션·추천 질문 안내
  return {
    buddyId,
    route,
    leadLine,
    answer:
      '현재 로컬 AI 엔진이 대기 상태라 등록된 문서와 핵심 Q&A 기준으로 안내해 드리고 있어요.\n"대표 프로젝트 하나만 소개해 줘", "이 사이트는 어떻게 돌아가?", "장애를 해결한 경험은?", "왜 직접 서버를 운영하나요?"처럼 물어보시거나 아래 메뉴에서 직접 둘러보실 수 있습니다.',
    links: [
      { label: '대표 프로젝트 아카이브', to: '/projects', meta: 'Projects' },
      { label: 'IT Lab 트러블슈팅 & 기술 기록', to: '/lab', meta: 'IT Lab' },
      { label: 'About · 개발자 소개 & 스택', to: '/about', meta: 'About' },
    ],
    source: 'mock-router',
  };
}
