import { get, post, put, del, getApiBaseUrl } from './http';
import { setAdminToken, clearAdminToken } from '../utils/token';

export type AdminLoginResponse = {
  data: {
    key: string;
  };
};

export type CommentItem = {
  id: number;
  created: number;
  name: string;
  email: string;
  avatar: string;
  postSlug: string;
  postUrl: string | null;
  url: string | null;
  ipAddress: string | null;
  contentText: string;
  contentHtml: string;
  status: string;
  priority?: number;
  likes?: number;
  ua?: string | null;
  isAdmin?: boolean;
  siteId?: string;
};

export type CommentListResponse = {
  data: CommentItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
};

export type AdminEmailResponse = {
  email: string | null;
};

export type CommentSettingsResponse = {
  adminEmail: string | null;
  adminBadge: string | null;
  avatarPrefix: string | null;
  adminEnabled: boolean;
  allowedDomains?: string[];
  adminKey?: string | null;
  adminKeySet?: boolean;
  requireReview?: boolean;
  blockedIps?: string[];
  blockedEmails?: string[];
};

export type EmailNotifySettingsResponse = {
  globalEnabled: boolean;
  smtp?: {
    host: string;
    port: number;
    user: string;
    pass: string;
    secure: boolean;
  };
  templates?: {
    reply?: string;
    admin?: string;
  };
};

export type CommentStatsResponse = {
  summary: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
  domains: {
    domain: string;
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  }[];
  last7Days: {
    date: string;
    total: number;
  }[];
};

export type VisitOverviewResponse = {
  totalPv: number;
  totalPages: number;
  todayPv: number;
  yesterdayPv?: number;
  weekPv: number;
  lastWeekPv?: number;
  monthPv: number;
  lastMonthPv?: number;
  last30Days?: {
    date: string;
    total: number;
  }[];
};

export type VisitPageItem = {
  postSlug: string;
  postTitle: string | null;
  postUrl: string | null;
  pv: number;
  lastVisitAt: number | null;
};

export type VisitPagesResponse = {
  items: VisitPageItem[];
  itemsByPv?: VisitPageItem[];
  itemsByLatest?: VisitPageItem[];
};

export type SiteListResponse = {
  sites: string[];
};

export type FeatureSettingsResponse = {
  enableCommentLike: boolean;
  enableImageLightbox: boolean;
  commentPlaceholder?: string;
  visibleDomains?: string[];
  adminLanguage?: string;
  widgetLanguage?: string;
  enableEmotion?: boolean;
};

export type AdminDisplaySettingsResponse = {
  layoutTitle: string | null;
};

export async function loginAdmin(name: string, password: string): Promise<string> {
  const res = await post<AdminLoginResponse>('/admin/login', { name, password });
  const key = res.data.key;
  setAdminToken(key);
  return key;
}

export async function logoutAdmin(): Promise<void> {
  try {
    await post<void>('/admin/logout', {});
  } catch {
    // 服务端撤销失败也要清本地 token，不能把用户困在失效会话里
  } finally {
    clearAdminToken();
  }
}

export function fetchComments(
  page: number,
  siteId?: string,
  status?: string,
): Promise<CommentListResponse> {
  const searchParams = new URLSearchParams();
  searchParams.set('page', String(page));
  if (siteId && siteId !== 'default') {
    searchParams.set('siteId', siteId);
  }
  if (status) {
    searchParams.set('status', status);
  }
  return get<CommentListResponse>(`/admin/comments/list?${searchParams.toString()}`);
}

export function deleteComment(id: number): Promise<{ message: string }> {
  return del<{ message: string }>(`/admin/comments/delete?id=${id}`);
}

export function updateCommentStatus(id: number, status: string): Promise<{ message: string }> {
  return put<{ message: string }>(
    `/admin/comments/status?id=${id}&status=${encodeURIComponent(status)}`,
  );
}

export function updateCommentPin(
  id: number,
  pinned: boolean,
): Promise<{ message: string; priority: number }> {
  return put<{ message: string; priority: number }>('/admin/comments/pin', { id, pinned });
}

export function updateComment(data: {
  id: number;
  name: string;
  email: string;
  url?: string | null;
  postUrl?: string | null;
  postSlug?: string;
  contentText: string;
  status?: string;
  priority?: number;
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/comments/update', {
    id: data.id,
    name: data.name,
    email: data.email,
    url: data.url ?? null,
    postUrl: data.postUrl ?? null,
    postSlug: data.postSlug,
    content: data.contentText,
    status: data.status,
    priority: data.priority,
  });
}

export function fetchAdminEmail(): Promise<AdminEmailResponse> {
  return get<AdminEmailResponse>('/admin/settings/email');
}

export function saveAdminEmail(email: string): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/email', { email });
}

export function fetchEmailNotifySettings(): Promise<EmailNotifySettingsResponse> {
  return get<EmailNotifySettingsResponse>('/admin/settings/email-notify');
}

export function saveEmailNotifySettings(data: {
  globalEnabled?: boolean;
  smtp?: {
    host?: string;
    port?: number;
    user?: string;
    pass?: string;
    secure?: boolean;
  };
  templates?: {
    reply?: string;
    admin?: string;
  };
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/email-notify', data);
}

export function sendTestEmail(data: {
  toEmail: string;
  smtp?: {
    host?: string;
    port?: number;
    user?: string;
    pass?: string;
    secure?: boolean;
  };
}): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/settings/email-test', data);
}

export function fetchCommentSettings(): Promise<CommentSettingsResponse> {
  return get<CommentSettingsResponse>('/admin/settings/comments');
}

export function saveCommentSettings(data: {
  adminEmail?: string;
  adminBadge?: string;
  avatarPrefix?: string;
  adminEnabled?: boolean;
  allowedDomains?: string[];
  adminKey?: string;
  requireReview?: boolean;
  blockedIps?: string[];
  blockedEmails?: string[];
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/comments', data);
}

export function blockIp(ip: string): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/comments/block-ip', { ip });
}

export function blockEmail(email: string): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/comments/block-email', { email });
}

export function exportComments(): Promise<any[]> {
  return get<any[]>('/admin/comments/export');
}

export function importComments(data: any[]): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/comments/import', data);
}

export function exportConfig(): Promise<any[]> {
  return get<any[]>('/admin/export/config');
}

export function importConfig(data: any[]): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/import/config', data);
}

export function exportStats(siteId?: string): Promise<any> {
  const searchParams = new URLSearchParams();
  if (siteId && siteId !== 'default') {
    searchParams.set('siteId', siteId);
  }
  const query = searchParams.toString();
  return get<any>(query ? `/admin/export/stats?${query}` : '/admin/export/stats');
}

export function importStats(data: any): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/import/stats', data);
}

export function exportBackup(): Promise<any> {
  return get<any>('/admin/export/backup');
}

export function importBackup(data: any): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/import/backup', data);
}

export function fetchCommentStats(siteId?: string): Promise<CommentStatsResponse> {
  const searchParams = new URLSearchParams();
  if (siteId && siteId !== 'default') {
    searchParams.set('siteId', siteId);
  }
  const query = searchParams.toString();
  const url = query ? `/admin/stats/comments?${query}` : '/admin/stats/comments';
  return get<CommentStatsResponse>(url);
}

export function fetchVisitOverview(siteId?: string): Promise<VisitOverviewResponse> {
  const searchParams = new URLSearchParams();
  if (siteId && siteId !== 'default') {
    searchParams.set('siteId', siteId);
  }
  const query = searchParams.toString();
  const url = query ? `/admin/analytics/overview?${query}` : '/admin/analytics/overview';
  return get<VisitOverviewResponse>(url);
}

export function fetchVisitPages(
  siteId?: string,
  order?: 'pv' | 'latest',
): Promise<VisitPagesResponse> {
  const searchParams = new URLSearchParams();
  if (siteId && siteId !== 'default') {
    searchParams.set('siteId', siteId);
  }
  if (order) {
    searchParams.set('order', order);
  }
  const query = searchParams.toString();
  const url = query ? `/admin/analytics/pages?${query}` : '/admin/analytics/pages';
  return get<VisitPagesResponse>(url);
}

export function fetchSiteList(): Promise<SiteListResponse> {
  return get<SiteListResponse>('/admin/stats/sites');
}

export type SiteOverview = {
  id: string;
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  lastComment: number | null;
  pages: number;
  pv: number;
  likes: number;
  visits: number;
  lastVisit: number | null;
};

export type SitesOverviewResponse = {
  sites: SiteOverview[];
};

export function fetchSitesOverview(): Promise<SitesOverviewResponse> {
  return get<SitesOverviewResponse>('/admin/sites');
}

export function renameSite(from: string, to: string): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/sites/rename', { from, to });
}

export function purgeSite(id: string): Promise<{ message: string }> {
  return del<{ message: string }>(`/admin/sites?id=${encodeURIComponent(id)}`);
}

export function fetchFeatureSettings(): Promise<FeatureSettingsResponse> {
  return get<FeatureSettingsResponse>('/admin/settings/features');
}

export function saveFeatureSettings(data: {
  enableCommentLike?: boolean;
  enableImageLightbox?: boolean;
  commentPlaceholder?: string;
  visibleDomains?: string[];
  adminLanguage?: string;
  widgetLanguage?: string;
  enableEmotion?: boolean;
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/features', data);
}

export function fetchAdminDisplaySettings(): Promise<AdminDisplaySettingsResponse> {
  return get<AdminDisplaySettingsResponse>('/admin/settings/admin-display');
}

export function saveAdminDisplaySettings(data: {
  layoutTitle?: string;
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/admin-display', data);
}

export type TelegramSettingsResponse = {
  botToken: string | null;
  chatId: string | null;
  notifyEnabled: boolean;
};

export function fetchTelegramSettings(): Promise<TelegramSettingsResponse> {
  return get<TelegramSettingsResponse>('/admin/settings/telegram');
}

export function saveTelegramSettings(data: {
  botToken?: string;
  chatId?: string;
  notifyEnabled?: boolean;
}): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/telegram', data);
}

export function setupTelegramWebhook(): Promise<{ message: string; webhookUrl: string }> {
  return post<{ message: string; webhookUrl: string }>('/admin/settings/telegram/setup', {});
}

export function sendTelegramTestMessage(): Promise<{ message: string }> {
  return post<{ message: string }>('/admin/settings/telegram/test', {});
}

export type BackupFrequency = 'hour' | 'halfDay' | 'day' | 'week' | 'month';

export type S3SettingsResponse = {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  region: string;
  autoBackupEnabled: boolean;
  backupFrequency: BackupFrequency;
  backupHour: number;
  backupWeekday: number;
  backupMonthDay: number;
  backupRetention: number;
  lastBackupAt: number | null;
  nextBackupAt: number | null;
};

export function fetchS3Settings(): Promise<S3SettingsResponse> {
  return get<S3SettingsResponse>('/admin/settings/s3');
}

export function saveS3Settings(data: S3SettingsResponse): Promise<{ message: string }> {
  return put<{ message: string }>('/admin/settings/s3', data);
}

export function triggerS3Backup(): Promise<{ message: string; file: string; deleted?: string[] }> {
  return post<{ message: string; file: string; deleted?: string[] }>('/admin/backup/s3', {});
}

export type S3BackupItem = {
  key: string;
  size: number;
  lastModified: string;
};

export function fetchS3BackupList(): Promise<{ files: S3BackupItem[] }> {
  return get<{ files: S3BackupItem[] }>('/admin/backup/s3/list');
}

export function deleteS3Backup(key: string): Promise<{ message: string }> {
  return del<{ message: string }>(`/admin/backup/s3?key=${encodeURIComponent(key)}`);
}

export function downloadS3BackupUrl(key: string): string {
  return `${getApiBaseUrl()}/admin/backup/s3/download?key=${encodeURIComponent(key)}`;
}
