import { useSyncExternalStore } from 'react';
import type { BuddyChatHandoff, BuddyId } from '../content/buddies';
import {
  getBuddyRouteReason,
  routeBuddy,
  streamBuddyAgent,
  submitBuddyFeedback,
  type BuddyAgentResponse,
  type BuddyCitation,
  type BuddyHistoryTurn,
  type BuddyLinkSuggestion,
} from './buddyRouter';

const STORAGE_KEY = 'bwlab:hero-session:v1';

export interface HeroBuddySnapshot {
  stageMode: 'idle' | 'responding';
  submittedQuestion: string;
  submittedBuddyId: BuddyId | null;
  previousBuddyId: BuddyId | null;
  activeTurnNumber: number;
  thinking: boolean;
  streaming: boolean;
  agentReply: BuddyAgentResponse | null;
  heroTurns: BuddyChatHandoff[];
  totalTurns: number;
  replyFeedback: 'UP' | 'DOWN' | null;
  feedbackSubmitting: boolean;
}

interface PersistedHeroSession {
  submittedQuestion: string;
  submittedBuddyId: BuddyId | null;
  previousBuddyId: BuddyId | null;
  activeTurnNumber: number;
  agentReply: BuddyAgentResponse;
  heroTurns: BuddyChatHandoff[];
  totalTurns: number;
  replyFeedback: 'UP' | 'DOWN' | null;
}

function createInitialSnapshot(): HeroBuddySnapshot {
  return {
    stageMode: 'idle',
    submittedQuestion: '',
    submittedBuddyId: null,
    previousBuddyId: null,
    activeTurnNumber: 0,
    thinking: false,
    streaming: false,
    agentReply: null,
    heroTurns: [],
    totalTurns: 0,
    replyFeedback: null,
    feedbackSubmitting: false,
  };
}

function isValidBuddyId(id: unknown): id is BuddyId {
  return id === 'buggy' || id === 'lumo' || id === 'pip';
}

function isValidFeedback(val: unknown): val is 'UP' | 'DOWN' {
  return val === 'UP' || val === 'DOWN';
}

function isSafeInternalRoute(to: unknown): to is string {
  return typeof to === 'string' && to.startsWith('/') && !to.startsWith('//');
}

function sanitizeLinks(raw: unknown): BuddyLinkSuggestion[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const safe: BuddyLinkSuggestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<BuddyLinkSuggestion>;
    if (
      typeof candidate.label === 'string' &&
      candidate.label.trim().length > 0 &&
      isSafeInternalRoute(candidate.to)
    ) {
      safe.push({
        label: candidate.label,
        to: candidate.to,
        meta: typeof candidate.meta === 'string' ? candidate.meta : undefined,
      });
    }
  }
  return safe.length > 0 ? safe : undefined;
}

function sanitizeCitations(raw: unknown): BuddyCitation[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const safe: BuddyCitation[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<BuddyCitation>;
    if (
      typeof candidate.title === 'string' &&
      candidate.title.trim().length > 0 &&
      typeof candidate.section === 'string' &&
      isSafeInternalRoute(candidate.to) &&
      typeof candidate.type === 'string' &&
      candidate.type.trim().length > 0
    ) {
      safe.push({
        title: candidate.title,
        section: candidate.section,
        to: candidate.to,
        type: candidate.type,
      });
    }
  }
  return safe.length > 0 ? safe : undefined;
}

function sanitizeAgentReply(raw: unknown): BuddyAgentResponse | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<BuddyAgentResponse>;
  if (typeof candidate.answer !== 'string' || !candidate.answer.trim()) {
    return null;
  }
  const buddyId: BuddyId = isValidBuddyId(candidate.buddyId) ? candidate.buddyId : 'buggy';
  const rawRoute = candidate.route;
  const safeRoute =
    rawRoute &&
    typeof rawRoute === 'object' &&
    isValidBuddyId(rawRoute.buddyId) &&
    typeof rawRoute.reason === 'string' &&
    Array.isArray(rawRoute.matchedKeywords)
      ? {
          buddyId: rawRoute.buddyId,
          reason: rawRoute.reason,
          matchedKeywords: rawRoute.matchedKeywords.filter((k): k is string => typeof k === 'string'),
          confidence:
            rawRoute.confidence === 'high' || rawRoute.confidence === 'medium' || rawRoute.confidence === 'default'
              ? rawRoute.confidence
              : ('high' as const),
        }
      : {
          buddyId,
          reason: getBuddyRouteReason(buddyId),
          matchedKeywords: [] as string[],
          confidence: 'high' as const,
        };

  return {
    buddyId,
    route: safeRoute,
    leadLine: typeof candidate.leadLine === 'string' ? candidate.leadLine : '',
    answer: candidate.answer,
    links: sanitizeLinks(candidate.links),
    citations: sanitizeCitations(candidate.citations),
    model: typeof candidate.model === 'string' ? candidate.model : undefined,
    source: candidate.source === 'mock-router' ? 'mock-router' : 'rag-api',
    queryLogId: typeof candidate.queryLogId === 'number' ? candidate.queryLogId : undefined,
    feedbackToken: typeof candidate.feedbackToken === 'string' ? candidate.feedbackToken : undefined,
  };
}

function sanitizeTurns(raw: unknown): BuddyChatHandoff[] {
  if (!Array.isArray(raw)) return [];
  const valid: BuddyChatHandoff[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<BuddyChatHandoff>;
    if (
      typeof candidate.question === 'string' &&
      candidate.reply &&
      typeof candidate.reply === 'object' &&
      isValidBuddyId(candidate.reply.buddyId) &&
      typeof candidate.reply.answer === 'string' &&
      candidate.reply.answer.trim().length > 0
    ) {
      valid.push({
        question: candidate.question,
        reply: {
          buddyId: candidate.reply.buddyId,
          leadLine: typeof candidate.reply.leadLine === 'string' ? candidate.reply.leadLine : undefined,
          answer: candidate.reply.answer,
          links: sanitizeLinks(candidate.reply.links),
          citations: sanitizeCitations(candidate.reply.citations),
          model: typeof candidate.reply.model === 'string' ? candidate.reply.model : undefined,
          source: candidate.reply.source === 'mock-router' ? 'mock-router' : 'rag-api',
          queryLogId: typeof candidate.reply.queryLogId === 'number' ? candidate.reply.queryLogId : undefined,
          feedbackToken:
            typeof candidate.reply.feedbackToken === 'string' ? candidate.reply.feedbackToken : undefined,
          feedback: isValidFeedback(candidate.reply.feedback) ? candidate.reply.feedback : undefined,
        },
      });
    }
  }
  return valid.slice(-8);
}

function loadPersistedSnapshot(): HeroBuddySnapshot {
  const base = createInitialSnapshot();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistedHeroSession>;
    const safeReply = sanitizeAgentReply(parsed.agentReply);
    if (!safeReply) {
      return base;
    }
    const turns = sanitizeTurns(parsed.heroTurns);
    const totalTurns =
      typeof parsed.totalTurns === 'number' && parsed.totalTurns >= turns.length
        ? parsed.totalTurns
        : turns.length;
    return {
      ...base,
      stageMode: 'responding',
      submittedQuestion: typeof parsed.submittedQuestion === 'string' ? parsed.submittedQuestion : '',
      submittedBuddyId: isValidBuddyId(parsed.submittedBuddyId) ? parsed.submittedBuddyId : safeReply.buddyId,
      previousBuddyId: isValidBuddyId(parsed.previousBuddyId) ? parsed.previousBuddyId : null,
      activeTurnNumber:
        typeof parsed.activeTurnNumber === 'number' && parsed.activeTurnNumber > 0
          ? parsed.activeTurnNumber
          : Math.max(1, totalTurns),
      agentReply: safeReply,
      heroTurns: turns,
      totalTurns,
      replyFeedback: isValidFeedback(parsed.replyFeedback) ? parsed.replyFeedback : null,
    };
  } catch {
    return base;
  }
}

function persistSnapshot(snap: HeroBuddySnapshot) {
  if (typeof window === 'undefined') return;
  // 스트리밍·생각 중 미완성 상태로는 sessionStorage를 덮어쓰거나 삭제하지 않음
  if (snap.thinking || snap.streaming) return;
  try {
    if (snap.stageMode !== 'responding' || !snap.agentReply?.answer.trim()) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    const payload: PersistedHeroSession = {
      submittedQuestion: snap.submittedQuestion,
      submittedBuddyId: snap.submittedBuddyId,
      previousBuddyId: snap.previousBuddyId,
      activeTurnNumber: snap.activeTurnNumber,
      agentReply: snap.agentReply,
      heroTurns: snap.heroTurns.slice(-8),
      totalTurns: snap.totalTurns,
      replyFeedback: snap.replyFeedback,
    };
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // sessionStorage unavailable or quota exceeded
  }
}

let snapshot: HeroBuddySnapshot = loadPersistedSnapshot();
let activeController: AbortController | null = null;
const listeners = new Set<() => void>();

function emit(next: HeroBuddySnapshot, shouldPersist = false) {
  snapshot = next;
  if (shouldPersist) {
    persistSnapshot(snapshot);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getHeroBuddySnapshot(): HeroBuddySnapshot {
  return snapshot;
}

export function hydrateHeroStoreFromStorage(): HeroBuddySnapshot {
  activeController?.abort();
  activeController = null;
  const loaded = loadPersistedSnapshot();
  emit(loaded, false);
  return loaded;
}

export function useHeroBuddyStore(): HeroBuddySnapshot {
  return useSyncExternalStore(subscribe, getHeroBuddySnapshot, getHeroBuddySnapshot);
}

export function stopHeroStreaming() {
  activeController?.abort();
}

export function resetHeroConversation() {
  activeController?.abort();
  activeController = null;
  emit(createInitialSnapshot(), true);
}

export async function submitHeroPrompt(rawText: string): Promise<void> {
  const text = rawText.trim();
  if (!text || snapshot.thinking || snapshot.streaming) return;

  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;

  const priorTurns = snapshot.heroTurns;
  const priorTotalTurns = snapshot.totalTurns;
  const lastTurn = priorTurns.length > 0 ? priorTurns[priorTurns.length - 1] : null;
  const lastHeroBuddyId = lastTurn?.reply.buddyId;
  const rawRoute = routeBuddy(text);
  const initialRoute =
    rawRoute.confidence === 'default' && lastHeroBuddyId
      ? {
          buddyId: lastHeroBuddyId,
          reason: getBuddyRouteReason(lastHeroBuddyId),
          matchedKeywords: [],
          confidence: 'medium' as const,
        }
      : rawRoute;

  const recentHistory: BuddyHistoryTurn[] = priorTurns.slice(-2).flatMap((turn) => [
    { role: 'user' as const, content: turn.question.slice(0, 500) },
    { role: 'assistant' as const, content: turn.reply.answer.slice(0, 750) },
  ]);

  emit({
    ...snapshot,
    stageMode: 'responding',
    submittedQuestion: text,
    submittedBuddyId: initialRoute.buddyId,
    previousBuddyId: lastHeroBuddyId ?? null,
    activeTurnNumber: priorTotalTurns + 1,
    thinking: true,
    streaming: true,
    agentReply: null,
    replyFeedback: null,
  });

  const buildUpdatedTurns = (finalReply: BuddyAgentResponse) => {
    const latestTurns = snapshot.heroTurns;
    if (!finalReply.answer.trim()) {
      return { heroTurns: latestTurns, totalTurns: priorTotalTurns };
    }
    const completedTurn: BuddyChatHandoff = {
      question: text,
      reply: {
        buddyId: finalReply.buddyId,
        leadLine: finalReply.leadLine,
        answer: finalReply.answer,
        links: finalReply.links,
        citations: finalReply.citations,
        model: finalReply.model,
        source: finalReply.source,
        queryLogId: finalReply.queryLogId,
        feedbackToken: finalReply.feedbackToken,
      },
    };
    return {
      heroTurns: [...latestTurns, completedTurn].slice(-8),
      totalTurns: priorTotalTurns + 1,
    };
  };

  try {
    const reply = await streamBuddyAgent(text, {
      lastBuddyId: lastHeroBuddyId,
      history: recentHistory,
      signal: controller.signal,
      callbacks: {
        onMeta: (meta) => {
          if (controller.signal.aborted || activeController !== controller) return;
          const resolvedRoute =
            meta.buddyId === initialRoute.buddyId
              ? initialRoute
              : {
                  buddyId: meta.buddyId,
                  reason: getBuddyRouteReason(meta.buddyId),
                  matchedKeywords: [],
                  confidence: 'high' as const,
                };
          emit({
            ...snapshot,
            agentReply: {
              buddyId: meta.buddyId,
              route: resolvedRoute,
              leadLine: meta.leadLine,
              answer: '',
              links: meta.links,
              citations: meta.citations,
              model: meta.model,
              source: meta.source,
            },
          });
        },
        onDelta: (_delta, accumulated) => {
          if (controller.signal.aborted || activeController !== controller) return;
          emit({
            ...snapshot,
            thinking: false,
            agentReply: snapshot.agentReply
              ? { ...snapshot.agentReply, answer: accumulated }
              : {
                  buddyId: initialRoute.buddyId,
                  route: initialRoute,
                  leadLine: '',
                  answer: accumulated,
                  source: 'rag-api',
                },
          });
        },
      },
    });

    if (activeController !== controller) return;

    if (reply.aborted) {
      if (!reply.answer.trim()) {
        const latestTurns = snapshot.heroTurns;
        const latestLastTurn = latestTurns.length > 0 ? latestTurns[latestTurns.length - 1] : null;
        if (latestLastTurn) {
          emit(
            {
              ...snapshot,
              stageMode: 'responding',
              submittedQuestion: latestLastTurn.question,
              submittedBuddyId: latestLastTurn.reply.buddyId,
              activeTurnNumber: priorTotalTurns,
              previousBuddyId:
                latestTurns.length >= 2 ? latestTurns[latestTurns.length - 2].reply.buddyId : null,
              replyFeedback: latestLastTurn.reply.feedback ?? null,
              thinking: false,
              streaming: false,
              agentReply: {
                buddyId: latestLastTurn.reply.buddyId,
                route: {
                  buddyId: latestLastTurn.reply.buddyId,
                  reason: getBuddyRouteReason(latestLastTurn.reply.buddyId),
                  matchedKeywords: [],
                  confidence: 'high',
                },
                leadLine: latestLastTurn.reply.leadLine ?? '',
                answer: latestLastTurn.reply.answer,
                links: latestLastTurn.reply.links,
                citations: latestLastTurn.reply.citations,
                model: latestLastTurn.reply.model,
                source: latestLastTurn.reply.source ?? 'rag-api',
                queryLogId: latestLastTurn.reply.queryLogId,
                feedbackToken: latestLastTurn.reply.feedbackToken,
              },
            },
            true,
          );
        } else {
          emit(createInitialSnapshot(), true);
        }
      } else {
        const committed = buildUpdatedTurns(reply);
        emit(
          {
            ...snapshot,
            thinking: false,
            streaming: false,
            agentReply: reply,
            heroTurns: committed.heroTurns,
            totalTurns: committed.totalTurns,
          },
          true,
        );
      }
      return;
    }

    const committed = buildUpdatedTurns(reply);
    emit(
      {
        ...snapshot,
        thinking: false,
        streaming: false,
        agentReply: reply,
        heroTurns: committed.heroTurns,
        totalTurns: committed.totalTurns,
      },
      true,
    );
  } catch {
    if (activeController !== controller) return;
    const fallbackReply: BuddyAgentResponse = snapshot.agentReply?.answer.trim()
      ? snapshot.agentReply
      : {
          buddyId: initialRoute.buddyId,
          route: initialRoute,
          leadLine: '잠시 응답을 처리하지 못했어요.',
          answer: '네트워크 상태를 확인한 뒤 다시 질문해 주세요.',
          source: 'mock-router',
        };
    emit(
      {
        ...snapshot,
        thinking: false,
        streaming: false,
        agentReply: fallbackReply,
      },
      false,
    );
  } finally {
    if (activeController === controller) {
      activeController = null;
      if (snapshot.thinking || snapshot.streaming) {
        emit({ ...snapshot, thinking: false, streaming: false });
      }
    }
  }
}

export async function submitHeroFeedback(feedback: 'UP' | 'DOWN'): Promise<void> {
  const currentReply = snapshot.agentReply;
  if (!currentReply?.queryLogId || !currentReply.feedbackToken || snapshot.feedbackSubmitting) {
    return;
  }
  const targetQueryLogId = currentReply.queryLogId;
  const targetFeedbackToken = currentReply.feedbackToken;

  emit({ ...snapshot, feedbackSubmitting: true });
  try {
    const ok = await submitBuddyFeedback(targetQueryLogId, targetFeedbackToken, feedback);
    if (ok) {
      const updatedTurns = snapshot.heroTurns.map((turn) =>
        turn.reply.queryLogId === targetQueryLogId
          ? { ...turn, reply: { ...turn.reply, feedback } }
          : turn,
      );
      const isStillActive = snapshot.agentReply?.queryLogId === targetQueryLogId;
      emit(
        {
          ...snapshot,
          feedbackSubmitting: false,
          replyFeedback: isStillActive ? feedback : snapshot.replyFeedback,
          heroTurns: updatedTurns,
        },
        !snapshot.thinking && !snapshot.streaming,
      );
      return;
    }
    emit({ ...snapshot, feedbackSubmitting: false });
  } catch {
    emit({ ...snapshot, feedbackSubmitting: false });
  }
}

export function getHeroHandoffTurns(): BuddyChatHandoff[] {
  if (snapshot.heroTurns.length > 0) {
    return snapshot.heroTurns;
  }
  if (!snapshot.agentReply) {
    return [];
  }
  return [
    {
      question: snapshot.submittedQuestion.trim(),
      reply: {
        buddyId: snapshot.agentReply.buddyId,
        leadLine: snapshot.agentReply.leadLine,
        answer: snapshot.agentReply.answer,
        links: snapshot.agentReply.links,
        citations: snapshot.agentReply.citations,
        model: snapshot.agentReply.model,
        source: snapshot.agentReply.source,
        queryLogId: snapshot.agentReply.queryLogId,
        feedbackToken: snapshot.agentReply.feedbackToken,
        feedback: snapshot.replyFeedback ?? undefined,
      },
    },
  ];
}
