import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPrivateAdminStorage, LOUIS_CHAT_STORAGE_KEY } from '../hooks/AuthContext';
import { adminApi } from './adminApi';
import { registerUnauthorizedHandler } from './client';

function createSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

describe('adminApi.streamLouisChat security & SSE streaming', () => {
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
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=louis%2Fcsrf%3D1' });
    registerUnauthorizedHandler(null);
  });

  afterEach(() => {
    registerUnauthorizedHandler(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('401 응답 시 notifyUnauthorized를 호출해 비공개 루이 대화 sessionStorage를 삭제하고 세션 만료 에러를 던진다', async () => {
    mockSessionStorage.setItem(LOUIS_CHAT_STORAGE_KEY, JSON.stringify([{ role: 'user', content: '비밀 메모' }]));
    const onUnauthorized = vi.fn(() => {
      clearPrivateAdminStorage();
    });
    registerUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 'UNAUTHORIZED', message: '만료됨' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(
      adminApi.streamLouisChat({ message: '오늘 일정 정리해줘', includePersonalContext: true }),
    ).rejects.toThrow('관리자 세션이 만료됐어');

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(mockSessionStorage.getItem(LOUIS_CHAT_STORAGE_KEY)).toBeNull();
  });

  it('400/503 에러 응답에서는 unauthorizedHandler를 호출하지 않고 서버 사유 메시지를 전달한다', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: '입력값 검증 실패',
            errors: [{ field: 'message', reason: '질문은 2000자 이하여야 합니다.' }],
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(adminApi.streamLouisChat({ message: '테스트' })).rejects.toThrow(
      '질문은 2000자 이하여야 합니다.',
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('X-XSRF-TOKEN 헤더를 첨부하고 history를 최근 8턴으로 제한하며 분할된 SSE delta 청크를 조합한다', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        createSseStream([
          ':open\n\n',
          'event:delta\ndata:{"text":"안녕"}\n\n',
          'event:delta\nda',
          'ta:{"text":"하세요! 🐾"}\n\nevent:done\ndata:{}\n\n',
        ]),
        { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const history = Array.from({ length: 12 }, (_, idx) => ({
      role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `turn-${idx + 1}`,
    }));
    const deltas: string[] = [];

    const result = await adminApi.streamLouisChat(
      { message: '  이번 주 회고 도와줘  ', history, includePersonalContext: true },
      { onDelta: (delta) => deltas.push(delta) },
    );

    expect(result).toEqual({ answer: '안녕하세요! 🐾', aborted: false });
    expect(deltas).toEqual(['안녕', '하세요! 🐾']);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/admin/ai/chat/stream');
    expect((init.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('louis/csrf=1');

    const sentBody = JSON.parse(init.body as string) as {
      message: string;
      history: Array<{ content: string }>;
      includePersonalContext: boolean;
    };
    expect(sentBody.message).toBe('이번 주 회고 도와줘');
    expect(sentBody.includePersonalContext).toBe(true);
    expect(sentBody.history).toHaveLength(8);
    expect(sentBody.history[0].content).toBe('turn-5');
  });

  it('스트리밍 도중 부분 답변 후 error 이벤트가 오면 부분 답변에 중단 안내를 덧붙이고, 빈 답변이면 예외를 던진다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn()
        .mockResolvedValueOnce(
          new Response(
            createSseStream([
              'event:delta\ndata:{"text":"부분 답변입니다."}\n\n',
              'event:error\ndata:{"message":"업스트림 타임아웃"}\n\n',
            ]),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            createSseStream(['event:error\ndata:{"message":"로컬 AI 응답 지연"}\n\n']),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
          ),
        ),
    );

    const partial = await adminApi.streamLouisChat({ message: '질문 1' });
    expect(partial.aborted).toBe(false);
    expect(partial.answer).toContain('부분 답변입니다.');
    expect(partial.answer).toContain('중간에 살짝 끊겼어');

    await expect(adminApi.streamLouisChat({ message: '질문 2' })).rejects.toThrow('로컬 AI 응답 지연');
  });

  it('AbortSignal로 스트리밍이 중단되면 예외 대신 aborted: true와 누적 답변을 반환한다', async () => {
    const controller = new AbortController();
    const encoder = new TextEncoder();
    let emitCount = 0;

    const stream = new ReadableStream<Uint8Array>({
      pull(streamController) {
        if (emitCount === 0) {
          emitCount += 1;
          streamController.enqueue(encoder.encode('event:delta\ndata:{"text":"첫 문장"}\n\n'));
          return;
        }
        controller.abort();
        streamController.error(new DOMException('Aborted', 'AbortError'));
      },
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(stream, { status: 200 })),
    );

    const result = await adminApi.streamLouisChat(
      { message: '중단 테스트' },
      { signal: controller.signal },
    );
    expect(result).toEqual({ answer: '첫 문장', aborted: true });
  });
});
