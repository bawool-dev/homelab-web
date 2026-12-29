import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPrivateAdminStorage, LOUIS_CHAT_STORAGE_KEY } from '../hooks/AuthContext';
import {
  extractApiError,
  httpClient,
  notifyUnauthorized,
  registerUnauthorizedHandler,
} from './client';

describe('httpClient CSRF, 401 session expiration, and error extraction', () => {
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
    vi.stubGlobal('document', { cookie: '' });
    registerUnauthorizedHandler(null);
  });

  afterEach(() => {
    registerUnauthorizedHandler(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('상태 변경 메서드(POST/PUT/PATCH/DELETE)는 XSRF-TOKEN 쿠키를 디코딩해 X-XSRF-TOKEN 헤더로 첨부한다', async () => {
    vi.stubGlobal('document', { cookie: 'theme=light; XSRF-TOKEN=tok%2B123%3D; other=1' });

    for (const method of ['post', 'put', 'patch', 'delete'] as const) {
      let capturedHeaders: Record<string, unknown> = {};
      await httpClient.request({
        url: '/admin/posts',
        method,
        adapter: async (config) => {
          capturedHeaders = config.headers.toJSON();
          return {
            data: { ok: true },
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
          };
        },
      });
      expect(capturedHeaders['X-XSRF-TOKEN']).toBe('tok+123=');
    }
  });

  it('GET 요청이거나 XSRF-TOKEN 쿠키가 없으면 X-XSRF-TOKEN 헤더를 붙이지 않는다', async () => {
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=secret-csrf' });

    let getHeaders: Record<string, unknown> = {};
    await httpClient.get('/admin/posts', {
      adapter: async (config) => {
        getHeaders = config.headers.toJSON();
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });
    expect(getHeaders['X-XSRF-TOKEN']).toBeUndefined();

    vi.stubGlobal('document', { cookie: 'other=value' });
    let postHeaders: Record<string, unknown> = {};
    await httpClient.post('/admin/posts', {}, {
      adapter: async (config) => {
        postHeaders = config.headers.toJSON();
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      },
    });
    expect(postHeaders['X-XSRF-TOKEN']).toBeUndefined();
  });

  it('/admin/* 요청이 401을 반환하면 unauthorizedHandler를 호출하고 비공개 루이 대화 sessionStorage를 정리한다', async () => {
    mockSessionStorage.setItem(LOUIS_CHAT_STORAGE_KEY, JSON.stringify([{ role: 'user', content: '비공개 일정' }]));
    const onUnauthorized = vi.fn(() => {
      clearPrivateAdminStorage();
    });
    registerUnauthorizedHandler(onUnauthorized);

    await expect(
      httpClient.get('/admin/dashboard', {
        adapter: async (config) => {
          throw new AxiosError(
            'Unauthorized',
            'ERR_BAD_REQUEST',
            config,
            null,
            {
              data: { code: 'UNAUTHORIZED', message: '세션 만료', errors: [] },
              status: 401,
              statusText: 'Unauthorized',
              headers: {},
              config,
            },
          );
        },
      }),
    ).rejects.toThrow();

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(mockSessionStorage.getItem(LOUIS_CHAT_STORAGE_KEY)).toBeNull();
  });

  it('/auth/me·/auth/login의 401이나 /admin/*의 403/500에서는 강제 로그아웃 핸들러를 호출하지 않는다', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    const cases: Array<{ url: string; status: number }> = [
      { url: '/auth/me', status: 401 },
      { url: '/auth/login', status: 401 },
      { url: '/admin/posts', status: 403 },
      { url: '/admin/posts', status: 500 },
    ];

    for (const c of cases) {
      await expect(
        httpClient.get(c.url, {
          adapter: async (config) => {
            throw new AxiosError(
              'Error',
              'ERR_BAD_REQUEST',
              config,
              null,
              {
                data: { code: 'ERR', message: 'err', errors: [] },
                status: c.status,
                statusText: 'Error',
                headers: {},
                config,
              },
            );
          },
        }),
      ).rejects.toThrow();
    }

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('notifyUnauthorized는 핸들러가 등록되어 있을 때만 안전하게 호출된다', () => {
    expect(() => notifyUnauthorized()).not.toThrow();

    const spy = vi.fn();
    registerUnauthorizedHandler(spy);
    notifyUnauthorized();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('extractApiError는 구조화된 서버 에러를 그대로 추출하고 네트워크 오류는 NETWORK_ERROR로 폴백한다', () => {
    const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
    const serverErr = new AxiosError(
      'Conflict',
      'ERR_BAD_REQUEST',
      config,
      null,
      {
        data: {
          code: 'DUPLICATE_SLUG',
          message: '이미 사용 중인 슬러그입니다.',
          errors: [{ field: 'slug', reason: '중복 슬러그' }],
        },
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config,
      },
    );

    expect(extractApiError(serverErr)).toEqual({
      code: 'DUPLICATE_SLUG',
      message: '이미 사용 중인 슬러그입니다.',
      errors: [{ field: 'slug', reason: '중복 슬러그' }],
    });

    const fallback = extractApiError(new Error('ECONNREFUSED'));
    expect(fallback.code).toBe('NETWORK_ERROR');
    expect(fallback.errors).toEqual([]);
  });
});
