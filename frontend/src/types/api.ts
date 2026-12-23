export interface ApiResponse<T> {
  data: T;
}

export interface PageMeta {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface PageResponse<T> {
  data: T[];
  page: PageMeta;
}

export interface FieldErrorItem {
  field: string;
  reason: string;
}

export interface ErrorResponse {
  code: string;
  message: string;
  errors: FieldErrorItem[];
}

export interface CoreCompetency {
  title: string;
  description: string;
}

export interface SkillGroup {
  category: string;
  items: string[];
}

export interface ProfileData {
  name: string;
  headline: string;
  coreCompetencies: CoreCompetency[];
  intro: string;
  career: string;
  skills: SkillGroup[];
  email: string | null;
  githubUrl: string | null;
  updatedAt: string;
}

export interface CategoryData {
  id: number;
  name: string;
  slug: string;
  sortOrder: number;
  postCount: number;
}

export type PostStatus = 'DRAFT' | 'PUBLISHED';

export interface PostSummary {
  id: number;
  slug: string;
  title: string;
  summary: string | null;
  category: { id: number; name: string; slug: string };
  thumbnailUrl: string | null;
  status: PostStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export interface PostDetail extends PostSummary {
  content: string;
  thumbnailId: number | null;
  createdAt: string;
  previousPost: { slug: string; title: string } | null;
  nextPost: { slug: string; title: string } | null;
}

export type ProjectType = 'DEV' | 'INFRA';

export interface ProjectSummary {
  id: number;
  slug: string;
  title: string;
  type: ProjectType;
  summary: string;
  techStack: string[];
  startDate: string | null;
  endDate: string | null;
  thumbnailUrl: string | null;
  featured: boolean;
  visible: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  content: string;
  role: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  thumbnailId: number | null;
  createdAt: string;
}

export interface HomeData {
  profile: {
    name: string;
    headline: string;
    coreCompetencies: CoreCompetency[];
    githubUrl: string | null;
  };
  featuredProjects: Array<{
    id: number;
    slug: string;
    title: string;
    type: ProjectType;
    summary: string;
    techStack: string[];
    thumbnailUrl: string | null;
    startDate: string | null;
    endDate: string | null;
  }>;
  latestPosts: Array<{
    id: number;
    slug: string;
    title: string;
    category: { id: number; name: string; slug: string };
    publishedAt: string;
  }>;
  serverStatus: {
    uptimeSeconds: number;
    deployedAt: string;
    lastBackupAt: string | null;
    aiEnabled: boolean;
    aiStatus: 'LIVE' | 'STANDBY';
    aiAvgLatencyMs24h: number | null;
    aiSuccessCount24h: number;
  };
}

export interface AuthMe {
  id: number;
  username: string;
  lastLoginAt: string | null;
}

export interface MediaItem {
  id: number;
  originalName: string;
  url: string;
  contentType: string;
  fileSize: number;
  usedAsThumbnail: boolean;
  usageCount: number;
  createdAt: string;
}

export interface PopularContentItem {
  id: number;
  title: string;
  slug: string;
  categoryOrType: string;
  viewCount: number;
}

export interface BuddyStatItem {
  buddyId: string;
  count: number;
}

export interface ModelStatItem {
  modelName: string;
  totalCalls: number;
  successCalls: number;
  errorCalls: number;
  avgLatencyMs: number;
  thumbsUpCount: number;
  thumbsDownCount: number;
}

export interface RecentAiQueryItem {
  id: number;
  buddyId: string;
  modelName: string;
  question: string;
  answer: string | null;
  referencedSlugs: string[];
  status: string;
  feedback: 'UP' | 'DOWN' | null;
  latencyMs: number;
  adminRequest: boolean;
  createdAt: string;
}

export interface DashboardData {
  counts: {
    publishedPosts: number;
    draftPosts: number;
    totalProjects: number;
    visibleProjects: number;
  };
  recentUpdates: Array<{
    contentType: 'POST' | 'PROJECT';
    id: number;
    title: string;
    status: string;
    updatedAt: string;
  }>;
  visitorStats: {
    totalPostViews: number;
    totalProjectViews: number;
    topPosts: PopularContentItem[];
    topProjects: PopularContentItem[];
  };
  aiAnalytics: {
    enabled: boolean;
    currentModel: string;
    todayVisitorCalls: number;
    dailyLimitGlobal: number;
    dailyLimitPerIp: number;
    todayUniqueIps: number;
    totalQueries: number;
    todayTotalQueries: number;
    rateLimitedCount: number;
    errorCount: number;
    totalThumbsUp: number;
    totalThumbsDown: number;
    buddyStats: BuddyStatItem[];
    modelStats: ModelStatItem[];
    recentQueries: RecentAiQueryItem[];
  };
  personalToday: {
    today: string;
    todayDiaryWritten: boolean;
    todayDiaryTitle: string | null;
    todayDiaryMood: DiaryMood | null;
    openTodoCount: number;
    dueTodayTodoCount: number;
    overdueTodoCount: number;
    upcomingScheduleCount: number;
    topOpenTodos: Array<{
      id: number;
      title: string;
      dueDate: string | null;
      priority: TodoPriority;
    }>;
    upcomingSchedules: Array<{
      id: number;
      title: string;
      startAt: string;
      endAt: string;
      allDay: boolean;
    }>;
  };
}

export type DiaryMood = 'GREAT' | 'GOOD' | 'CALM' | 'TIRED' | 'STRESSED';

export interface DiaryItem {
  id: number;
  entryDate: string;
  title: string;
  content: string;
  mood: DiaryMood | null;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleItem {
  id: number;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TodoPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface TodoItem {
  id: number;
  title: string;
  dueDate: string | null;
  priority: TodoPriority;
  done: boolean;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAiSuggestedSchedule {
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  memo: string | null;
}

export interface AdminAiSuggestedTodo {
  title: string;
  dueDate: string | null;
  priority: TodoPriority;
}

export interface AdminAiCaptureResult {
  schedules: AdminAiSuggestedSchedule[];
  todos: AdminAiSuggestedTodo[];
  note: string | null;
  model: string;
}

export interface AdminAiWeeklyReviewResult {
  fromDate: string;
  toDate: string;
  diaryCount: number;
  completedTodoCount: number;
  openTodoCount: number;
  scheduleCount: number;
  markdown: string;
  model: string;
}

export interface AdminAiPostDraftResult {
  title: string;
  summary: string;
  markdown: string;
  model: string;
}
