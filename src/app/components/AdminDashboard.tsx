'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  createAdminUser,
  deleteAdminUser,
  editAdminUser,
  getAdminUsers,
  getAuditLog,
  getDailyUsage,
  getUsageByModel,
  getUsageByUser,
  getUsageSummary,
  setAdminUserStatus,
  type AdminUser,
  type AuditEntry,
  type DailyUsage,
  type UsageByModel,
  type UsageByUser,
  type UsageSummary,
} from '../services/auth';
import { ArrowLeft, Search, Trash2, UserPlus } from 'lucide-react';

type Props = {
  token: string;
  lang: 'ja' | 'en';
  dark: boolean;
  onClose: () => void;
};

const colors = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function AdminDashboard({ token, lang, dark, onClose }: Props) {
  const ja = lang === 'ja';
  const t = ja
    ? {
        title: '管理ダッシュボード', overview: '概要', users: 'ユーザー', usage: '利用状況',
        audit: '監査ログ', back: 'チャットへ戻る', create: 'ユーザー作成',
        search: 'ユーザーを検索', requests: 'リクエスト', input: '入力トークン',
        output: '出力トークン', total: '合計トークン', cost: '推定コスト',
        dailyRequests: '日別リクエスト', dailyTokens: '日別トークン',
        modelUsage: 'モデル別利用', userRanking: 'ユーザー利用ランキング',
        estimatedCosts: '推定コスト', role: '権限', active: '有効',
        inactive: '無効', password: 'パスワード（編集時は任意）', userId: 'ユーザーID',
        save: '保存', delete: '削除', estimated: '推定値であり実際の請求額ではありません',
        dateFrom: '開始日', dateTo: '終了日', apply: '期間を適用',
      }
    : {
        title: 'Admin Dashboard', overview: 'Overview', users: 'Users', usage: 'Usage',
        audit: 'Audit Log', back: 'Back to chat', create: 'Create user',
        search: 'Search users', requests: 'Requests', input: 'Input tokens',
        output: 'Output tokens', total: 'Total tokens', cost: 'Estimated cost',
        dailyRequests: 'Daily requests', dailyTokens: 'Daily tokens',
        modelUsage: 'Model usage', userRanking: 'User usage ranking',
        estimatedCosts: 'Estimated costs', role: 'Role', active: 'Active',
        inactive: 'Inactive', password: 'Password (optional when editing)', userId: 'User ID',
        save: 'Save', delete: 'Delete', estimated: 'Estimated cost, not actual OpenAI billing',
        dateFrom: 'From', dateTo: 'To', apply: 'Apply range',
      };

  const [section, setSection] = useState<'overview' | 'users' | 'usage' | 'audit'>('overview');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [byModel, setByModel] = useState<UsageByModel[]>([]);
  const [byUser, setByUser] = useState<UsageByUser[]>([]);
  const [daily, setDaily] = useState<DailyUsage[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'user'>('user');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const [
        nextUsers,
        nextSummary,
        nextModels,
        nextUsersUsage,
        nextDaily,
        nextAudit,
      ] = await Promise.all([
        getAdminUsers(token),
        getUsageSummary(token, dateFrom, dateTo),
        getUsageByModel(token, dateFrom, dateTo),
        getUsageByUser(token, dateFrom, dateTo),
        getDailyUsage(token, dateFrom, dateTo),
        getAuditLog(token),
      ]);
      setUsers(nextUsers);
      setSummary(nextSummary);
      setByModel(nextModels);
      setByUser(nextUsersUsage);
      setDaily(nextDaily);
      setAudit(nextAudit);
    } catch {
      setError(ja ? '管理データを取得できませんでした。' : 'Could not load admin data.');
    }
  }, [token, ja, dateFrom, dateTo]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return users;
    return users.filter(user =>
      user.user_id.toLowerCase().includes(query)
      || user.role.includes(query),
    );
  }, [users, search]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await createAdminUser(token, newUserId, newPassword, newRole);
      setNewUserId('');
      setNewPassword('');
      setNewRole('user');
      setCreateOpen(false);
      await refresh();
    } catch {
      setError(ja ? 'ユーザーを作成できませんでした。' : 'Could not create the user.');
    }
  };

  const toggleUser = async (user: AdminUser) => {
    try {
      await setAdminUserStatus(token, user.user_id, !user.is_active);
      await refresh();
    } catch {
      setError(ja ? 'ユーザー状態を変更できませんでした。' : 'Could not change user status.');
    }
  };

  const changeRole = async (user: AdminUser) => {
    const role = user.role === 'admin' ? 'user' : 'admin';
    try {
      await editAdminUser(token, user.user_id, { role });
      await refresh();
    } catch {
      setError(ja ? '権限を変更できませんでした。' : 'Could not change the role.');
    }
  };

  const removeUser = async (user: AdminUser) => {
    if (!window.confirm(ja ? `${user.user_id} を削除しますか？` : `Delete ${user.user_id}?`)) return;
    try {
      await deleteAdminUser(token, user.user_id);
      await refresh();
    } catch {
      setError(ja ? 'ユーザーを削除できませんでした。' : 'Could not delete the user.');
    }
  };

  const cardClass = `rounded-2xl border p-4 ${dark ? 'border-white/10 bg-[#2a2a2a]' : 'border-black/10 bg-white'}`;

  return (
    <main className={`flex h-dvh ${dark ? 'bg-[#212121] text-[#ececec]' : 'bg-[#f7f7f7] text-[#202123]'}`}>
      <aside className={`hidden w-[220px] shrink-0 flex-col p-3 md:flex ${dark ? 'bg-[#171717]' : 'bg-white'}`}>
        <h1 className="mb-5 px-2 text-lg font-semibold">{t.title}</h1>
        {([
          ['overview', t.overview],
          ['users', t.users],
          ['usage', t.usage],
          ['audit', t.audit],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSection(key)}
            className={`mb-1 rounded-lg px-3 py-2 text-left text-sm ${section === key ? (dark ? 'bg-white/10' : 'bg-black/5') : 'hover:bg-black/5'}`}
          >
            {label}
          </button>
        ))}
        <button onClick={onClose} className="mt-auto flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-black/10">
          <ArrowLeft size={16}/>{t.back}
        </button>
      </aside>

      <section className="min-w-0 flex-1 overflow-y-auto">
        <header className={`sticky top-0 z-10 flex h-14 items-center justify-between border-b px-4 ${dark ? 'border-white/10 bg-[#212121]' : 'border-black/10 bg-[#f7f7f7]'}`}>
          <h2 className="font-semibold">
            {section === 'overview' ? t.overview : section === 'users' ? t.users : section === 'usage' ? t.usage : t.audit}
          </h2>
          <select
            value={section}
            onChange={event => setSection(event.target.value as 'overview' | 'users' | 'usage' | 'audit')}
            aria-label={t.title}
            className={`mx-2 rounded-lg border px-2 py-1 text-xs md:hidden ${dark ? 'border-white/15 bg-[#212121]' : 'border-black/10 bg-white'}`}
          >
            <option value="overview">{t.overview}</option>
            <option value="users">{t.users}</option>
            <option value="usage">{t.usage}</option>
            <option value="audit">{t.audit}</option>
          </select>
          <button onClick={onClose} className="flex items-center gap-1 rounded-lg px-2 py-2 text-xs md:hidden">
            <ArrowLeft size={15}/>{t.back}
          </button>
        </header>

        <div className="mx-auto max-w-6xl p-3 sm:p-5">
          {error && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-500">{error}</p>}

          {section === 'overview' && (
            <>
              <div className={`${cardClass} mb-4 flex flex-wrap items-end gap-3`}>
                <label className="text-xs">
                  {t.dateFrom}
                  <input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} className={`mt-1 block rounded-lg border bg-transparent px-2 py-2 ${dark ? 'border-white/15' : 'border-black/10'}`}/>
                </label>
                <label className="text-xs">
                  {t.dateTo}
                  <input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} className={`mt-1 block rounded-lg border bg-transparent px-2 py-2 ${dark ? 'border-white/15' : 'border-black/10'}`}/>
                </label>
                <button onClick={() => void refresh()} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white">{t.apply}</button>
              </div>
              <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                {[
                  [t.requests, summary?.requests ?? 0],
                  [t.input, summary?.input_tokens ?? 0],
                  [t.output, summary?.output_tokens ?? 0],
                  [t.total, summary?.total_tokens ?? 0],
                  [t.cost, `$${(summary?.estimated_cost_usd ?? 0).toFixed(6)}`],
                ].map(([label, value]) => (
                  <div key={String(label)} className={cardClass}>
                    <p className="text-xs opacity-60">{label}</p>
                    <p className="mt-2 text-xl font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              <p className="mb-3 text-xs opacity-50">{t.estimated}</p>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className={cardClass}>
                  <h3 className="mb-3 text-sm font-semibold">{t.dailyRequests}</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={daily}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
                        <XAxis dataKey="date" tick={{ fill: dark ? '#aaa' : '#555', fontSize: 11 }}/>
                        <YAxis tick={{ fill: dark ? '#aaa' : '#555', fontSize: 11 }}/>
                        <Tooltip/>
                        <Area type="monotone" dataKey="requests" stroke="#10b981" fill="#10b981" fillOpacity={0.25}/>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className={cardClass}>
                  <h3 className="mb-3 text-sm font-semibold">{t.dailyTokens}</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={daily}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
                        <XAxis dataKey="date" tick={{ fill: dark ? '#aaa' : '#555', fontSize: 11 }}/>
                        <YAxis tick={{ fill: dark ? '#aaa' : '#555', fontSize: 11 }}/>
                        <Tooltip/>
                        <Area type="monotone" dataKey="total_tokens" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.25}/>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'users' && (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                <div className={`flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border px-3 ${dark ? 'border-white/10' : 'border-black/10'}`}>
                  <Search size={15} className="opacity-50"/>
                  <input value={search} onChange={event => setSearch(event.target.value)} placeholder={t.search} className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"/>
                </div>
                <button onClick={() => setCreateOpen(value => !value)} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white">
                  <UserPlus size={16}/>{t.create}
                </button>
              </div>
              {createOpen && (
                <form onSubmit={handleCreate} className={`${cardClass} mb-4 grid gap-3 sm:grid-cols-4`}>
                  <input required minLength={3} maxLength={64} value={newUserId} onChange={event => setNewUserId(event.target.value)} placeholder={t.userId} className={`rounded-lg border bg-transparent px-3 py-2 text-sm ${dark ? 'border-white/15' : 'border-black/10'}`}/>
                  <input required type="password" minLength={12} value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder={t.password} className={`rounded-lg border bg-transparent px-3 py-2 text-sm ${dark ? 'border-white/15' : 'border-black/10'}`}/>
                  <select value={newRole} onChange={event => setNewRole(event.target.value as 'admin' | 'user')} className={`rounded-lg border bg-transparent px-3 py-2 text-sm ${dark ? 'border-white/15 bg-[#2a2a2a]' : 'border-black/10'}`}>
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                  <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white">{t.save}</button>
                </form>
              )}
              <div className="space-y-2">
                {filteredUsers.map(user => (
                  <div key={user.user_id} className={`${cardClass} flex flex-wrap items-center gap-2`}>
                    <div className="min-w-[140px] flex-1">
                      <p className="font-medium">{user.user_id}</p>
                      <p className="text-xs opacity-50">{user.role}</p>
                    </div>
                    <button onClick={() => void changeRole(user)} className="rounded-lg border px-3 py-2 text-xs">{t.role}: {user.role}</button>
                    <button onClick={() => void toggleUser(user)} className={`rounded-lg px-3 py-2 text-xs ${user.is_active ? 'bg-emerald-600/15 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                      {user.is_active ? t.active : t.inactive}
                    </button>
                    <button aria-label={t.delete} onClick={() => void removeUser(user)} className="rounded-lg p-2 text-red-500 hover:bg-red-500/10"><Trash2 size={16}/></button>
                  </div>
                ))}
              </div>
            </>
          )}

          {section === 'usage' && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className={cardClass}>
                <h3 className="mb-3 text-sm font-semibold">{t.modelUsage}</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={byModel} dataKey="total_tokens" nameKey="model" outerRadius={90}>
                        {byModel.map((item, index) => <Cell key={item.model} fill={colors[index % colors.length]}/>)}
                      </Pie>
                      <Tooltip/>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className={cardClass}>
                <h3 className="mb-3 text-sm font-semibold">{t.userRanking}</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byUser}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
                      <XAxis dataKey="user_id" tick={{ fill: dark ? '#aaa' : '#555', fontSize: 10 }}/>
                      <YAxis tick={{ fill: dark ? '#aaa' : '#555', fontSize: 10 }}/>
                      <Tooltip/>
                      <Bar dataKey="total_tokens" fill="#8b5cf6"/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className={`${cardClass} lg:col-span-2`}>
                <h3 className="mb-3 text-sm font-semibold">{t.estimatedCosts}</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byModel}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15}/>
                      <XAxis dataKey="model" tick={{ fill: dark ? '#aaa' : '#555', fontSize: 10 }}/>
                      <YAxis tick={{ fill: dark ? '#aaa' : '#555', fontSize: 10 }}/>
                      <Tooltip/>
                      <Bar dataKey="estimated_cost_usd" fill="#f59e0b"/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs opacity-50">{t.estimated}</p>
              </div>
            </div>
          )}

          {section === 'audit' && (
            <div className="space-y-2">
              {audit.map((entry, index) => (
                <div key={`${entry.timestamp}-${index}`} className={cardClass}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="text-sm font-medium">{entry.action}</p>
                    <p className="text-xs opacity-50">{new Date(entry.timestamp).toLocaleString()}</p>
                  </div>
                  <p className="mt-1 text-xs opacity-70">{entry.administrator_user_id} → {entry.target_user_id ?? '-'}</p>
                  {entry.detail && <p className="mt-1 text-xs opacity-50">{entry.detail}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
