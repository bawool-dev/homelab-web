import { httpClient } from './client';
import type {
  AdminAiCaptureResult,
  AdminAiPostDraftResult,
  AdminAiWeeklyReviewResult,
  ApiResponse,
  CategoryData,
  CoreCompetency,
  DashboardData,
  DiaryItem,
  DiaryMood,
  MediaItem,
  PageResponse,
  PostDetail,
  PostStatus,
  PostSummary,
  ProfileData,
  ProjectDetail,
  ProjectSummary,
  ProjectType,
  ScheduleItem,
  SkillGroup,
  TodoItem,
  TodoPriority,
} from '../types/api';

export interface PostSavePayload {
  title: string;
  slug: string;
  categoryId: number;
  summary: string | null;
  content: string;
  thumbnailId: number | null;
  status: PostStatus;
}

export interface ProjectSavePayload {
  title: string;
  slug: string;
  type: ProjectType;
  summary: string;
  content: string;
  techStack: string[];
  role: string | null;
  startDate: string | null;
  endDate: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  thumbnailId: number | null;
  featured: boolean;
  visible: boolean;
  sortOrder: number;
}

export interface ProfileUpdatePayload {
  name: string;
  headline: string;
  coreCompetencies: CoreCompetency[];
  intro: string;
  career: string;
  skills: SkillGroup[];
  email: string | null;
  githubUrl: string | null;
}

export interface CategoryPayload {
  name: string;
  slug: string;
  sortOrder: number;
}

export interface DiarySavePayload {
  entryDate: string;
  title: string;
  content: string;
  mood: DiaryMood | null;
}

export interface ScheduleSavePayload {
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  memo: string | null;
}

export interface TodoSavePayload {
  title: string;
  dueDate: string | null;
  priority: TodoPriority;
  done?: boolean;
}

export const adminApi = {
  async getDashboard(): Promise<DashboardData> {
    const res = await httpClient.get<ApiResponse<DashboardData>>('/admin/dashboard');
    return res.data.data;
  },

  async getPosts(params: {
    status?: string;
    categoryId?: number;
    q?: string;
    page?: number;
    size?: number;
  }): Promise<PageResponse<PostSummary>> {
    const res = await httpClient.get<PageResponse<PostSummary>>('/admin/posts', { params });
    return res.data;
  },

  async getPost(id: number): Promise<PostDetail> {
    const res = await httpClient.get<ApiResponse<PostDetail>>(`/admin/posts/${id}`);
    return res.data.data;
  },

  async createPost(payload: PostSavePayload): Promise<PostDetail> {
    const res = await httpClient.post<ApiResponse<PostDetail>>('/admin/posts', payload);
    return res.data.data;
  },

  async updatePost(id: number, payload: PostSavePayload): Promise<PostDetail> {
    const res = await httpClient.put<ApiResponse<PostDetail>>(`/admin/posts/${id}`, payload);
    return res.data.data;
  },

  async deletePost(id: number): Promise<void> {
    await httpClient.delete(`/admin/posts/${id}`);
  },

  async getCategories(): Promise<CategoryData[]> {
    const res = await httpClient.get<ApiResponse<CategoryData[]>>('/admin/categories');
    return res.data.data;
  },

  async createCategory(payload: CategoryPayload): Promise<CategoryData> {
    const res = await httpClient.post<ApiResponse<CategoryData>>('/admin/categories', payload);
    return res.data.data;
  },

  async updateCategory(id: number, payload: CategoryPayload): Promise<CategoryData> {
    const res = await httpClient.put<ApiResponse<CategoryData>>(`/admin/categories/${id}`, payload);
    return res.data.data;
  },

  async deleteCategory(id: number): Promise<void> {
    await httpClient.delete(`/admin/categories/${id}`);
  },

  async getProjects(params: { type?: string; page?: number; size?: number }): Promise<PageResponse<ProjectSummary>> {
    const res = await httpClient.get<PageResponse<ProjectSummary>>('/admin/projects', { params });
    return res.data;
  },

  async getProject(id: number): Promise<ProjectDetail> {
    const res = await httpClient.get<ApiResponse<ProjectDetail>>(`/admin/projects/${id}`);
    return res.data.data;
  },

  async createProject(payload: ProjectSavePayload): Promise<ProjectDetail> {
    const res = await httpClient.post<ApiResponse<ProjectDetail>>('/admin/projects', payload);
    return res.data.data;
  },

  async updateProject(id: number, payload: ProjectSavePayload): Promise<ProjectDetail> {
    const res = await httpClient.put<ApiResponse<ProjectDetail>>(`/admin/projects/${id}`, payload);
    return res.data.data;
  },

  async deleteProject(id: number): Promise<void> {
    await httpClient.delete(`/admin/projects/${id}`);
  },

  async getProfile(): Promise<ProfileData> {
    const res = await httpClient.get<ApiResponse<ProfileData>>('/admin/profile');
    return res.data.data;
  },

  async updateProfile(payload: ProfileUpdatePayload): Promise<ProfileData> {
    const res = await httpClient.put<ApiResponse<ProfileData>>('/admin/profile', payload);
    return res.data.data;
  },

  async getMedia(params: { page?: number; size?: number }): Promise<PageResponse<MediaItem>> {
    const res = await httpClient.get<PageResponse<MediaItem>>('/admin/media', { params });
    return res.data;
  },

  async uploadMedia(file: File): Promise<MediaItem> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await httpClient.post<ApiResponse<MediaItem>>('/admin/media', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async deleteMedia(id: number, force = false): Promise<void> {
    await httpClient.delete(`/admin/media/${id}`, { params: { force } });
  },

  // M6: 관리자 전용 개인 관리 (Diary · Schedule · TODO)
  async getDiaries(params?: { month?: string; q?: string }): Promise<DiaryItem[]> {
    const res = await httpClient.get<ApiResponse<DiaryItem[]>>('/admin/diary', { params });
    return res.data.data;
  },

  async createDiary(payload: DiarySavePayload): Promise<DiaryItem> {
    const res = await httpClient.post<ApiResponse<DiaryItem>>('/admin/diary', payload);
    return res.data.data;
  },

  async updateDiary(id: number, payload: DiarySavePayload): Promise<DiaryItem> {
    const res = await httpClient.put<ApiResponse<DiaryItem>>(`/admin/diary/${id}`, payload);
    return res.data.data;
  },

  async deleteDiary(id: number): Promise<void> {
    await httpClient.delete(`/admin/diary/${id}`);
  },

  async getSchedules(params?: { from?: string; to?: string }): Promise<ScheduleItem[]> {
    const res = await httpClient.get<ApiResponse<ScheduleItem[]>>('/admin/schedules', { params });
    return res.data.data;
  },

  async createSchedule(payload: ScheduleSavePayload): Promise<ScheduleItem> {
    const res = await httpClient.post<ApiResponse<ScheduleItem>>('/admin/schedules', payload);
    return res.data.data;
  },

  async updateSchedule(id: number, payload: ScheduleSavePayload): Promise<ScheduleItem> {
    const res = await httpClient.put<ApiResponse<ScheduleItem>>(`/admin/schedules/${id}`, payload);
    return res.data.data;
  },

  async deleteSchedule(id: number): Promise<void> {
    await httpClient.delete(`/admin/schedules/${id}`);
  },

  async getTodos(params?: { done?: boolean }): Promise<TodoItem[]> {
    const res = await httpClient.get<ApiResponse<TodoItem[]>>('/admin/todos', { params });
    return res.data.data;
  },

  async createTodo(payload: TodoSavePayload): Promise<TodoItem> {
    const res = await httpClient.post<ApiResponse<TodoItem>>('/admin/todos', payload);
    return res.data.data;
  },

  async updateTodo(id: number, payload: TodoSavePayload): Promise<TodoItem> {
    const res = await httpClient.put<ApiResponse<TodoItem>>(`/admin/todos/${id}`, payload);
    return res.data.data;
  },

  async toggleTodo(id: number, done?: boolean): Promise<TodoItem> {
    const res = await httpClient.patch<ApiResponse<TodoItem>>(
      `/admin/todos/${id}/toggle`,
      undefined,
      { params: done !== undefined ? { done } : undefined },
    );
    return res.data.data;
  },

  async deleteTodo(id: number): Promise<void> {
    await httpClient.delete(`/admin/todos/${id}`);
  },

  // #8 관리자 전용 Private Local AI 비서 (외부 전송 0 · 공개 AI와 완전 분리)
  async parseAiCapture(text: string): Promise<AdminAiCaptureResult> {
    const res = await httpClient.post<ApiResponse<AdminAiCaptureResult>>(
      '/admin/ai/parse-capture',
      { text },
      { timeout: 180_000 },
    );
    return res.data.data;
  },

  async generateWeeklyReview(days = 7): Promise<AdminAiWeeklyReviewResult> {
    const res = await httpClient.post<ApiResponse<AdminAiWeeklyReviewResult>>(
      '/admin/ai/weekly-review',
      { days },
      { timeout: 180_000 },
    );
    return res.data.data;
  },

  async generatePostDraft(payload: { topic: string; notes: string }): Promise<AdminAiPostDraftResult> {
    const res = await httpClient.post<ApiResponse<AdminAiPostDraftResult>>(
      '/admin/ai/draft-post',
      payload,
      { timeout: 180_000 },
    );
    return res.data.data;
  },
};
