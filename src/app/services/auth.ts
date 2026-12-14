export type AuthUser = {
  user_id: string;
  role: 'admin' | 'user';
  is_active: boolean;
  created_at: string;
};

export type AuthTokens = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  refresh_expires_in: number;
  user: AuthUser;
};

const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const API_URL = configuredApiUrl
  ? (/^https?:\/\//i.test(configuredApiUrl)
      ? configuredApiUrl
      : `https://${configuredApiUrl}`).replace(/\/+$/, '')
  : process.env.NODE_ENV === 'development'
    ? 'http://localhost:8000'
    : '';

const requireApiUrl = () => {
  if (!API_URL) {
    throw new Error('API_URL_NOT_CONFIGURED');
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const isAuthTokens = (value: unknown): value is AuthTokens => {
  if (!isRecord(value) || !isRecord(value.user)) return false;
  const user = value.user;
  return typeof value.access_token === 'string'
    && typeof value.refresh_token === 'string'
    && typeof value.token_type === 'string'
    && typeof value.expires_in === 'number'
    && typeof value.refresh_expires_in === 'number'
    && typeof user.user_id === 'string'
    && (user.role === 'admin' || user.role === 'user')
    && typeof user.is_active === 'boolean'
    && typeof user.created_at === 'string';
};

export const login = async (userId: string, password: string): Promise<AuthTokens> => {
  requireApiUrl();
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, password }),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(response.status === 401 ? 'INVALID_CREDENTIALS' : `REQUEST_FAILED_${response.status}`);
  }
  const payload: unknown = await response.json();
  if (!isAuthTokens(payload)) throw new Error('INVALID_RESPONSE');
  return payload;
};

export const refreshTokens = async (refreshToken: string): Promise<AuthTokens> => {
  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('SESSION_EXPIRED');
  const payload: unknown = await response.json();
  if (!isAuthTokens(payload)) throw new Error('INVALID_RESPONSE');
  return payload;
};

export const logout = async (accessToken: string): Promise<void> => {
  const response = await fetch(`${API_URL}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('LOGOUT_FAILED');
};

export type ModelOption = {
  id: string;
  display_name: string;
  provider: string;
};

export const getModels = async (accessToken: string): Promise<ModelOption[]> => {
  const response = await fetch(`${API_URL}/api/models`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('MODELS_FAILED');
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) throw new Error('INVALID_RESPONSE');
  return payload as ModelOption[];
};

export type ChatContextMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export const streamChat = (
  accessToken: string,
  model: string,
  generationId: string,
  messages: ChatContextMessage[],
  signal: AbortSignal,
): Promise<Response> =>
  fetch(`${API_URL}/api/chat/stream`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({ model, generation_id: generationId, messages }),
    cache: 'no-store',
    signal,
  });

export type UsageSummary = {
  requests: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
};

export type UsageByModel = UsageSummary & { model: string };
export type UsageByUser = UsageSummary & { user_id: string };
export type DailyUsage = UsageSummary & { date: string };
export type AuditEntry = {
  timestamp: string;
  administrator_user_id: string;
  action: string;
  target_user_id: string | null;
  result: string;
  detail: string;
};
export type AdminUser = {
  user_id: string;
  role: 'admin' | 'user';
  is_active: boolean;
  created_at: string;
};

const adminRequest = async (
  accessToken: string,
  path: string,
  options: RequestInit = {},
) => {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`ADMIN_REQUEST_${response.status}`);
  }
  if (response.status === 204) return null;
  return response.json();
};

export const getAdminUsers = (token: string): Promise<AdminUser[]> =>
  adminRequest(token, '/api/admin/users');

export const createAdminUser = (
  token: string,
  userId: string,
  password: string,
  role: 'admin' | 'user',
): Promise<AdminUser> =>
  adminRequest(token, '/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId, password, role }),
  });

export const editAdminUser = (
  token: string,
  userId: string,
  update: { role?: 'admin' | 'user'; is_active?: boolean; password?: string },
): Promise<AdminUser> =>
  adminRequest(token, '/api/admin/users', {
    method: 'PATCH',
    body: JSON.stringify({ user_id: userId, ...update }),
  });

export const setAdminUserStatus = (
  token: string,
  userId: string,
  isActive: boolean,
): Promise<AdminUser> =>
  adminRequest(token, '/api/admin/users/status', {
    method: 'PATCH',
    body: JSON.stringify({ user_id: userId, is_active: isActive }),
  });

export const deleteAdminUser = (token: string, userId: string): Promise<null> =>
  adminRequest(token, '/api/admin/users', {
    method: 'DELETE',
    body: JSON.stringify({ user_id: userId }),
  });

const usageQuery = (dateFrom?: string, dateTo?: string) => {
  const params = new URLSearchParams();
  if (dateFrom) params.set('date_from', dateFrom);
  if (dateTo) params.set('date_to', dateTo);
  const query = params.toString();
  return query ? `?${query}` : '';
};

export const getUsageSummary = (token: string, dateFrom?: string, dateTo?: string): Promise<UsageSummary> =>
  adminRequest(token, `/api/admin/usage/summary${usageQuery(dateFrom, dateTo)}`);
export const getUsageByModel = (token: string, dateFrom?: string, dateTo?: string): Promise<UsageByModel[]> =>
  adminRequest(token, `/api/admin/usage/by-model${usageQuery(dateFrom, dateTo)}`);
export const getUsageByUser = (token: string, dateFrom?: string, dateTo?: string): Promise<UsageByUser[]> =>
  adminRequest(token, `/api/admin/usage/by-user${usageQuery(dateFrom, dateTo)}`);
export const getDailyUsage = (token: string, dateFrom?: string, dateTo?: string): Promise<DailyUsage[]> =>
  adminRequest(token, `/api/admin/usage/daily${usageQuery(dateFrom, dateTo)}`);
export const getAuditLog = (token: string): Promise<AuditEntry[]> =>
  adminRequest(token, '/api/admin/audit?limit=100&offset=0');
