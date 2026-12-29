import axios, { AxiosError } from 'axios';
import type { ErrorResponse } from '../types/api';

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export const httpClient = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

httpClient.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (MUTATING_METHODS.has(method)) {
    const token = readCookie('XSRF-TOKEN');
    if (token) {
      config.headers['X-XSRF-TOKEN'] = token;
    }
  }
  return config;
});

let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized() {
  if (unauthorizedHandler) {
    unauthorizedHandler();
  }
}

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ErrorResponse>) => {
    const status = error.response?.status;
    const reqUrl = error.config?.url || '';
    // 로그인 실패·세션 조회(/auth/me)가 아닌 관리자 요청의 401 세션 만료만 강제 로그아웃 처리
    if (status === 401 && reqUrl.startsWith('/admin/')) {
      notifyUnauthorized();
    }
    return Promise.reject(error);
  },
);

export function extractApiError(error: unknown): ErrorResponse {
  if (axios.isAxiosError<ErrorResponse>(error) && error.response?.data?.code) {
    return error.response.data;
  }
  return {
    code: 'NETWORK_ERROR',
    message: '서버와 통신할 수 없습니다. 잠시 후 다시 시도해 주세요.',
    errors: [],
  };
}
