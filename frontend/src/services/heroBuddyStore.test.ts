import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as buddyRouter from './buddyRouter';
import {
  getHeroBuddySnapshot,
  getHeroHandoffTurns,
  hydrateHeroStoreFromStorage,
  resetHeroConversation,
  stopHeroStreaming,
  submitHeroFeedback,
  submitHeroPrompt,
} from './heroBuddyStore';

describe('heroBuddyStore background streaming & persistence', () => {
  const storageMap = new Map<string, string>();
  const mockSessionStorage = {
    getItem: (key: string) => storageMap.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storageMap.set(key, value);
    },
    removeItem: (key: string) => {
      storageMap.delete(key);
    },
    clear: () => {
      storageMap.clear();
    },
  };

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal('window', { sessionStorage: mockSessionStorage });
    resetHeroConversation();
  });

  afterEach(() => {
    resetHeroConversation();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('다른 페이지 이동(구독자 0명) 중에도 SSE 스트림이 백그라운드에서 완료되고 복귀 시 상태와 sessionStorage가 유지된다', async () => {
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockImplementationOnce(async (_text, options) => {
      options?.callbacks?.onMeta?.({
        buddyId: 'buggy',
        leadLine: '원리부터 짚어보면 아주 깔끔해요!',
        links: [{ label: '홈랩 구축기', to: '/lab/proxmox-vm-ai-lxc-isolation-security' }],
        source: 'rag-api',
      });
      options?.callbacks?.onDelta?.('Proxmox VM과 ', 'Proxmox VM과 ');
      options?.callbacks?.onDelta?.('AI LXC로 분리했어요.', 'Proxmox VM과 AI LXC로 분리했어요.');
      return {
        buddyId: 'buggy',
        route: {
          buddyId: 'buggy',
          reason: '기술 분석 · 스택 · 홈랩 인프라',
          matchedKeywords: ['proxmox'],
          confidence: 'high',
        },
        leadLine: '원리부터 짚어보면 아주 깔끔해요!',
        answer: 'Proxmox VM과 AI LXC로 분리했어요.',
        links: [{ label: '홈랩 구축기', to: '/lab/proxmox-vm-ai-lxc-isolation-security' }],
        source: 'rag-api',
        queryLogId: 77,
        feedbackToken: 'tok-77',
      };
    });

    await submitHeroPrompt('Proxmox 구성 알려줘');

    const snap = getHeroBuddySnapshot();
    expect(snap.stageMode).toBe('responding');
    expect(snap.thinking).toBe(false);
    expect(snap.streaming).toBe(false);
    expect(snap.agentReply?.answer).toBe('Proxmox VM과 AI LXC로 분리했어요.');
    expect(snap.heroTurns).toHaveLength(1);
    expect(getHeroHandoffTurns()).toHaveLength(1);

    const savedRaw = mockSessionStorage.getItem('bwlab:hero-session:v1');
    expect(savedRaw).toContain('Proxmox VM과 AI LXC로 분리했어요.');

    resetHeroConversation();
    expect(getHeroBuddySnapshot().stageMode).toBe('idle');
    expect(mockSessionStorage.getItem('bwlab:hero-session:v1')).toBeNull();
  });

  it('sessionStorage 복원 시 route 누락을 안전 보정하고, 손상된 JSON·잘못된 스키마는 idle로 안전 폴백한다', () => {
    // 1) 손상된 JSON -> 크래시 없이 idle 폴백
    mockSessionStorage.setItem('bwlab:hero-session:v1', '{broken-json');
    expect(hydrateHeroStoreFromStorage().stageMode).toBe('idle');

    // 2) route 누락 + 잘못된 buddyId -> 안전한 기본 route/buddyId로 보정 복원
    mockSessionStorage.setItem(
      'bwlab:hero-session:v1',
      JSON.stringify({
        submittedQuestion: '복원 테스트',
        agentReply: {
          buddyId: 'invalid-buddy',
          leadLine: '복원 완료',
          answer: '안전하게 복원된 답변입니다.',
          source: 'rag-api',
        },
        heroTurns: [
          { question: '유효 턴', reply: { buddyId: 'lumo', answer: '정상 턴' } },
          { question: '깨진 턴', reply: { buddyId: 'unknown', answer: '제외 대상' } },
        ],
      }),
    );
    const restored = hydrateHeroStoreFromStorage();
    expect(restored.stageMode).toBe('responding');
    expect(restored.agentReply?.buddyId).toBe('buggy');
    expect(restored.agentReply?.route.matchedKeywords).toEqual([]);
    expect(restored.heroTurns).toHaveLength(1);
    expect(restored.heroTurns[0].reply.buddyId).toBe('lumo');

    // 3) 손상된 links/citations 배열 원소(필드 누락·외부/프로토콜 상대 경로)는 안전하게 필터링
    mockSessionStorage.setItem(
      'bwlab:hero-session:v1',
      JSON.stringify({
        submittedQuestion: '배열 스키마 검증',
        agentReply: {
          buddyId: 'buggy',
          leadLine: '확인!',
          answer: '스키마 검증 통과',
          source: 'rag-api',
          links: [
            { label: '정상 링크', to: '/lab/valid-post', meta: 'IT Lab' },
            { label: '외부 경로', to: 'https://evil.example' },
            { label: '프로토콜 상대', to: '//evil.example' },
            { label: 123, to: '/lab/broken' },
            null,
          ],
          citations: [
            { title: '정상 문서', section: '1. 개요', to: '/lab/valid-post', type: 'POST' },
            { title: '누락 문서', to: '/lab/missing-section', type: 'POST' },
            { title: '외부 인용', section: 'x', to: 'javascript:alert(1)', type: 'POST' },
          ],
        },
        heroTurns: [],
      }),
    );
    const sanitized = hydrateHeroStoreFromStorage();
    expect(sanitized.agentReply?.links).toEqual([
      { label: '정상 링크', to: '/lab/valid-post', meta: 'IT Lab' },
    ]);
    expect(sanitized.agentReply?.citations).toEqual([
      { title: '정상 문서', section: '1. 개요', to: '/lab/valid-post', type: 'POST' },
    ]);
  });

  it('멀티턴 바통터치 중 빈 중지 시 직전 턴과 피드백을 복원하고, 부분 답변 중지 시 부분 답변을 커밋한다', async () => {
    // 1턴 완료 (lumo) + 피드백 UP
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockResolvedValueOnce({
      buddyId: 'lumo',
      route: { buddyId: 'lumo', reason: '개발자 소개', matchedKeywords: [], confidence: 'high' },
      leadLine: '안녕하세요!',
      answer: '1턴 루모 답변입니다.',
      source: 'rag-api',
      queryLogId: 10,
      feedbackToken: 'tok-10',
    });
    vi.spyOn(buddyRouter, 'submitBuddyFeedback').mockResolvedValueOnce(true);

    await submitHeroPrompt('개발자 소개해줘');
    await submitHeroFeedback('UP');
    expect(getHeroBuddySnapshot().replyFeedback).toBe('UP');

    // 2턴 첫 토큰 전 빈 중지 -> 1턴과 UP 피드백 복원
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockImplementationOnce(async (_text, options) => {
      return new Promise((resolve) => {
        options?.signal?.addEventListener('abort', () => {
          resolve({
            buddyId: 'buggy',
            route: { buddyId: 'buggy', reason: '기술 분석', matchedKeywords: [], confidence: 'high' },
            leadLine: '',
            answer: '',
            source: 'rag-api',
            aborted: true,
          });
        });
      });
    });

    const abortedEmptyPromise = submitHeroPrompt('Docker 구조 알려줘');
    stopHeroStreaming();
    await abortedEmptyPromise;

    const afterEmptyAbort = getHeroBuddySnapshot();
    expect(afterEmptyAbort.agentReply?.answer).toBe('1턴 루모 답변입니다.');
    expect(afterEmptyAbort.replyFeedback).toBe('UP');
    expect(afterEmptyAbort.activeTurnNumber).toBe(1);

    // 2턴 부분 답변 수신 후 중지 -> 부분 답변이 heroTurns에 커밋되고 바통터치 기록
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockResolvedValueOnce({
      buddyId: 'pip',
      route: { buddyId: 'pip', reason: '3줄 요약', matchedKeywords: [], confidence: 'high' },
      leadLine: '핵심만!',
      answer: '1. 부분 답변',
      source: 'rag-api',
      aborted: true,
    });

    await submitHeroPrompt('3줄로 요약해줘');
    const afterPartial = getHeroBuddySnapshot();
    expect(afterPartial.previousBuddyId).toBe('lumo');
    expect(afterPartial.agentReply?.buddyId).toBe('pip');
    expect(afterPartial.heroTurns).toHaveLength(2);
    expect(afterPartial.heroTurns[1].reply.answer).toBe('1. 부분 답변');
  });

  it('1턴 피드백 응답이 2턴 생각/스트리밍 도중 늦게 도착해도 sessionStorage의 1턴 기록을 지우거나 미완성 2턴으로 덮어쓰지 않는다', async () => {
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockResolvedValueOnce({
      buddyId: 'buggy',
      route: { buddyId: 'buggy', reason: '기술 분석', matchedKeywords: [], confidence: 'high' },
      leadLine: '정리해 드릴게요!',
      answer: '1턴 완료 답변입니다.',
      source: 'rag-api',
      queryLogId: 21,
      feedbackToken: 'tok-21',
    });
    await submitHeroPrompt('1턴 질문');
    const persistedAfterTurn1 = mockSessionStorage.getItem('bwlab:hero-session:v1');
    expect(persistedAfterTurn1).toContain('1턴 완료 답변입니다.');

    let resolveFeedback!: (ok: boolean) => void;
    vi.spyOn(buddyRouter, 'submitBuddyFeedback').mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          resolveFeedback = resolve;
        }),
    );

    let resolveTurn2!: (res: buddyRouter.BuddyAgentResponse) => void;
    vi.spyOn(buddyRouter, 'streamBuddyAgent').mockImplementationOnce(
      () =>
        new Promise<buddyRouter.BuddyAgentResponse>((resolve) => {
          resolveTurn2 = resolve;
        }),
    );

    const feedbackPromise = submitHeroFeedback('UP');
    const turn2Promise = submitHeroPrompt('2턴 후속 질문');
    expect(getHeroBuddySnapshot().thinking).toBe(true);

    // 2턴 thinking 중에 1턴 피드백 완료 -> sessionStorage가 지워지지 않고 유지돼야 함
    resolveFeedback(true);
    await feedbackPromise;
    expect(mockSessionStorage.getItem('bwlab:hero-session:v1')).toBe(persistedAfterTurn1);

    // 2턴 완료 시 정상 저장
    resolveTurn2({
      buddyId: 'buggy',
      route: { buddyId: 'buggy', reason: '기술 분석', matchedKeywords: [], confidence: 'high' },
      leadLine: '이어서!',
      answer: '2턴 완료 답변입니다.',
      source: 'rag-api',
      queryLogId: 22,
      feedbackToken: 'tok-22',
    });
    await turn2Promise;

    const persistedAfterTurn2 = mockSessionStorage.getItem('bwlab:hero-session:v1');
    expect(persistedAfterTurn2).toContain('2턴 완료 답변입니다.');
    expect(getHeroBuddySnapshot().heroTurns[0].reply.feedback).toBe('UP');
  });
});
