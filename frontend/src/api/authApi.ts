import { httpClient } from './client';
import type { ApiResponse, AuthMe } from '../types/api';

export const authApi = {
  async ensureCsrf(): Promise<void> {
    await httpClient.get('/auth/csrf');
  },

  async login(username: string, password: string): Promise<AuthMe> {
    await this.ensureCsrf();
    const res = await httpClient.post<ApiResponse<AuthMe>>('/auth/login', { username, password });
    return res.data.data;
  },

  async logout(): Promise<void> {
    await this.ensureCsrf();
    await httpClient.post('/auth/logout');
  },

  async me(): Promise<AuthMe> {
    const res = await httpClient.get<ApiResponse<AuthMe>>('/auth/me');
    return res.data.data;
  },
};
