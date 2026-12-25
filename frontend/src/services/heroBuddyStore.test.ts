import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as buddyRouter from './buddyRouter';
import {
  getHeroBuddySnapshot,
  getHeroHandoffTurns,
  resetHeroConversation,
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
});
