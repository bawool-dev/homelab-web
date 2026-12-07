import { httpClient } from './client';
import type {
  ApiResponse,
  CategoryData,
  HomeData,
  PageResponse,
  PostDetail,
  PostSummary,
  ProfileData,
  ProjectDetail,
  ProjectSummary,
} from '../types/api';

export const publicApi = {
  async getHome(): Promise<HomeData> {
    const res = await httpClient.get<ApiResponse<HomeData>>('/home');
    return res.data.data;
  },

  async getProfile(): Promise<ProfileData> {
    const res = await httpClient.get<ApiResponse<ProfileData>>('/profile');
    return res.data.data;
  },

  async getCategories(): Promise<CategoryData[]> {
    const res = await httpClient.get<ApiResponse<CategoryData[]>>('/categories');
    return res.data.data;
  },

  async getPosts(params: { category?: string; q?: string; page?: number; size?: number }): Promise<PageResponse<PostSummary>> {
    const res = await httpClient.get<PageResponse<PostSummary>>('/posts', { params });
    return res.data;
  },

  async getPostBySlug(slug: string): Promise<PostDetail> {
    const res = await httpClient.get<ApiResponse<PostDetail>>(`/posts/${encodeURIComponent(slug)}`);
    return res.data.data;
  },

  async getProjects(params: { type?: string; page?: number; size?: number }): Promise<PageResponse<ProjectSummary>> {
    const res = await httpClient.get<PageResponse<ProjectSummary>>('/projects', { params });
    return res.data;
  },

  async getProjectBySlug(slug: string): Promise<ProjectDetail> {
    const res = await httpClient.get<ApiResponse<ProjectDetail>>(`/projects/${encodeURIComponent(slug)}`);
    return res.data.data;
  },
};
