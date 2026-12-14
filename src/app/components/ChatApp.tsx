'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Menu,
  Moon,
  Plus,
  Search,
  Send,
  Sparkles,
  Sun,
  PanelLeftClose,
  Trash2,
  Pencil,
  LogOut,
  LoaderCircle,
  Square,
  RotateCcw,
} from 'lucide-react';
import ChatMarkdown from './ChatMarkdown';
import AdminDashboard from './AdminDashboard';
import {
  getModels,
  login,
  logout,
  refreshTokens,
  streamChat,
  type AuthUser,
  type AuthTokens,
  type ModelOption,
} from '../services/auth';
import { createConversation, createMessageId } from '../services/mockChat';
import type { ChatMessage, Conversation } from '../types/chat';

type Lang = 'ja' | 'en';
type Theme = 'light' | 'dark';

const STORAGE_THEME = 'personal-ai-chat-theme';
const STORAGE_LANG = 'personal-ai-chat-language';
const STORAGE_CONVERSATIONS = 'personal-ai-chat-conversations';

const copy = {
  ja: {
    signIn: 'ログイン', signInDescription: '管理者が作成したアカウントを使用してください。',
    userId: 'ユーザーID', password: 'パスワード', signingIn: 'ログイン中...',
    invalidCredentials: 'ユーザーIDまたはパスワードが正しくありません。',
    apiConfigurationMissing: 'API接続先が未設定です。Netlify の NEXT_PUBLIC_API_URL を設定してください。',
    apiUnavailable: 'APIに接続できません。バックエンドを確認してください。',
    invalidResponse: 'APIの応答が正しくありません。',
    requestFailed: 'リクエストに失敗しました',
    sessionExpired: 'セッションの有効期限が切れました。再度ログインしてください。',
    logoutFailed: 'ログアウトできませんでした。',
    adminOnly: 'アカウントは管理者のみが作成できます。',
    newChat: '新しいチャット', search: 'チャットを検索', closeSidebar: 'サイドバーを閉じる',
    openSidebar: 'サイドバーを開く', signOut: 'ログアウト', delete: '削除',
    rename: '名前を変更', title: '今日は何をお手伝いしましょうか？',
    subtitle: 'プライベートAIワークスペース',
    placeholder: 'メッセージを入力...', hint: 'AIの回答は間違える可能性があります。重要な情報は確認してください。',
    model: '利用可能なモデルを選択してライブAI応答を利用できます。',
    noConversations: '会話はまだありません', noResults: '一致する会話がありません',
    copyCode: 'コピー', copied: 'コピー済み', thinking: '回答を作成中...',
    send: '送信', switchLanguage: '言語を切り替え', switchTheme: 'テーマを切り替え',
    stop: '生成を停止', regenerate: 'もう一度生成', usage: 'トークン',
    admin: '管理',
  },
  en: {
    signIn: 'Sign in', signInDescription: 'Use an account created by an administrator.',
    userId: 'User ID', password: 'Password', signingIn: 'Signing in...',
    invalidCredentials: 'Invalid user ID or password.',
    apiConfigurationMissing: 'The API URL is not configured. Set NEXT_PUBLIC_API_URL in Netlify.',
    apiUnavailable: 'Could not reach the API. Check the backend connection.',
    invalidResponse: 'The API returned an invalid response.',
    requestFailed: 'Request failed',
    sessionExpired: 'Your session has expired. Sign in again.',
    logoutFailed: 'Could not revoke the session.',
    adminOnly: 'User accounts are managed by an administrator.',
    newChat: 'New chat', search: 'Search chats', closeSidebar: 'Close sidebar',
    openSidebar: 'Open sidebar', signOut: 'Sign out', delete: 'Delete',
    rename: 'Rename', title: 'What can I help with?',
    subtitle: 'Your private AI workspace',
    placeholder: 'Message Personal AI Chat...', hint: 'AI can make mistakes. Check important information.',
    model: 'Select an available model to use live AI responses.',
    noConversations: 'No conversations yet', noResults: 'No matching conversations',
    copyCode: 'Copy', copied: 'Copied', thinking: 'Generating a response...',
    send: 'Send', switchLanguage: 'Switch language', switchTheme: 'Switch theme',
    stop: 'Stop generation', regenerate: 'Regenerate', usage: 'Tokens',
    admin: 'Admin',
  },
};

const initialConversations = (lang: Lang): Conversation[] => [
  {
    id: 'welcome',
    title: lang === 'ja' ? 'Phase 3のチャット機能' : 'Phase 3 chat features',
    updatedAt: Date.now(),
    messages: [
      {
        id: 'welcome-1',
        role: 'assistant',
        content: lang === 'ja'
          ? 'こんにちは！チャットUIの確認を始めましょう。\n\n```typescript\nconst phase = \"Chat Interface\";\nconsole.log(phase);\n```\n\nテーブルやリストも表示できます。'
          : 'Welcome! You can start testing the chat interface here.\n\n```typescript\nconst phase = \"Chat Interface\";\nconsole.log(phase);\n```\n\nTables and lists are also supported.',
        createdAt: Date.now(),
      },
    ],
  },
];

const getInitialTheme = (): Theme => {
  if (typeof window === 'undefined') return 'dark';
  const stored = localStorage.getItem(STORAGE_THEME);
  return stored === 'light' || stored === 'dark' ? stored : 'dark';
};

const getInitialLang = (): Lang => {
  if (typeof window === 'undefined') return 'ja';
  const stored = localStorage.getItem(STORAGE_LANG);
  return stored === 'ja' || stored === 'en' ? stored : 'ja';
};

const getInitialConversations = (lang: Lang): Conversation[] => {
  if (typeof window === 'undefined') return initialConversations(lang);
  const stored = localStorage.getItem(STORAGE_CONVERSATIONS);
  if (!stored) return initialConversations(lang);
  try {
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as Conversation[];
  } catch {
    // Fall through to the default conversation.
  }
  return initialConversations(lang);
};

export default function ChatApp() {
  const [lang, setLang] = useState<Lang>(() => getInitialLang());
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    getInitialConversations(getInitialLang()),
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const initial = getInitialConversations(getInitialLang());
    return initial[0]?.id ?? null;
  });
  const [isThinking, setIsThinking] = useState(false);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [selectedModel, setSelectedModel] = useState('gpt-4o-mini');
  const [usage, setUsage] = useState<{ input_tokens: number; output_tokens: number; total_tokens: number } | null>(null);
  const [adminView, setAdminView] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const t = copy[lang];
  const dark = theme === 'dark';

  useEffect(() => {
    localStorage.setItem(STORAGE_THEME, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LANG, lang);
  }, [lang]);

  useEffect(() => {
    if (conversations.length > 0) {
      localStorage.setItem(STORAGE_CONVERSATIONS, JSON.stringify(conversations));
    }
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeConversationId, isThinking]);

  const activeConversation = useMemo(
    () => conversations.find(item => item.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const filteredConversations = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return conversations;
    return conversations.filter(item =>
      item.title.toLowerCase().includes(normalized)
      || item.messages.some(chatMessage => chatMessage.content.toLowerCase().includes(normalized)),
    );
  }, [conversations, search]);

  const updateConversation = (conversationId: string, updater: (item: Conversation) => Conversation) => {
    setConversations(current => current
      .map(item => item.id === conversationId ? updater(item) : item)
      .sort((left, right) => right.updatedAt - left.updatedAt));
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const payload = await login(userId, password);
      setTokens(payload);
      setAuthenticatedUser(payload.user);
      setPassword('');
      try {
        const availableModels = await getModels(payload.access_token);
        setModels(availableModels);
        if (availableModels.length > 0) setSelectedModel(availableModels[0].id);
      } catch {
        setModels([{ id: 'gpt-4o-mini', display_name: 'GPT-4o mini', provider: 'openai' }]);
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : 'INVALID_RESPONSE';
      setAuthError(code === 'INVALID_CREDENTIALS'
        ? t.invalidCredentials
        : code === 'API_URL_NOT_CONFIGURED'
          ? t.apiConfigurationMissing
        : code === 'INVALID_RESPONSE'
          ? t.invalidResponse
          : code.startsWith('REQUEST_FAILED')
            ? t.requestFailed
            : t.apiUnavailable);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (!tokens) return;
    setAuthBusy(true);
    setAuthError('');
    try {
      let accessToken = tokens.access_token;
      try {
        await logout(accessToken);
      } catch (error) {
        if (error instanceof Error && error.message === 'LOGOUT_FAILED') {
          const payload = await refreshTokens(tokens.refresh_token);
          accessToken = payload.access_token;
          setTokens(payload);
          await logout(accessToken);
        } else {
          throw error;
        }
      }
    } catch (error) {
      setAuthError(error instanceof Error && error.message === 'SESSION_EXPIRED'
        ? t.sessionExpired
        : t.logoutFailed);
    } finally {
      setTokens(null);
      setAuthenticatedUser(null);
      setAuthBusy(false);
    }
  };

  const createNewConversation = () => {
    const item = createConversation(t.newChat);
    setConversations(current => [item, ...current]);
    setActiveConversationId(item.id);
    setMobileSidebarOpen(false);
  };

  const deleteConversation = (conversationId: string) => {
    setConversations(current => {
      const remaining = current.filter(item => item.id !== conversationId);
      if (conversationId === activeConversationId) {
        setActiveConversationId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
  };

  const renameConversation = (conversationId: string, currentTitle: string) => {
    const title = window.prompt(t.rename, currentTitle)?.trim();
    if (!title) return;
    updateConversation(conversationId, item => ({ ...item, title, updatedAt: Date.now() }));
  };

  const sendMessage = async () => {
    const content = message.trim();
    if (!content || !activeConversation || isThinking || !tokens) return;

    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      content,
      createdAt: 0,
    };

    const nextTitle = activeConversation.messages.length === 0
      ? content.slice(0, 36)
      : activeConversation.title;
    updateConversation(activeConversation.id, item => ({
      ...item,
      title: nextTitle,
      updatedAt: Date.now(),
      messages: [...item.messages, userMessage],
    }));
    setMessage('');
    setIsThinking(true);
    await runStream(activeConversation.id, [...activeConversation.messages, userMessage]);
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsThinking(false);
  };

  const regenerateLast = async () => {
    if (!activeConversation || isThinking || !tokens) return;
    const lastUserIndex = [...activeConversation.messages]
      .map((item, index) => ({ item, index }))
      .reverse()
      .find(({ item }) => item.role === 'user')?.index;
    if (lastUserIndex === undefined) return;
    const context = activeConversation.messages.slice(0, lastUserIndex + 1);
    updateConversation(activeConversation.id, item => ({
      ...item,
      updatedAt: Date.now(),
      messages: item.messages.slice(0, lastUserIndex + 1),
    }));
    setIsThinking(true);
    await runStream(activeConversation.id, context);
  };

  const runStream = async (
    conversationId: string,
    contextMessages: ChatMessage[],
  ) => {
    if (!tokens) return;
    const assistantId = createMessageId();
    const generationId = createMessageId();
    updateConversation(conversationId, item => ({
      ...item,
      updatedAt: Date.now(),
      messages: [...item.messages, {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      }],
    }));

    const controller = new AbortController();
    abortRef.current = controller;
    let accessToken = tokens.access_token;

    try {
      let response = await streamChat(
        accessToken,
        selectedModel,
        generationId,
        contextMessages.slice(-20).map(message => ({
          role: message.role,
          content: message.content,
        })),
        controller.signal,
      );
      if (response.status === 401 && tokens.refresh_token) {
        const refreshed = await refreshTokens(tokens.refresh_token);
        setTokens(refreshed);
        accessToken = refreshed.access_token;
        response = await streamChat(
          accessToken,
          selectedModel,
          generationId,
          contextMessages.slice(-20).map(message => ({
            role: message.role,
            content: message.content,
          })),
          controller.signal,
        );
      }
      if (!response.ok || !response.body) {
        let detail = lang === 'ja'
          ? 'AI応答を取得できませんでした。'
          : 'Could not retrieve the AI response.';
        try {
          const payload: unknown = await response.json();
          if (typeof payload === 'object' && payload !== null && 'detail' in payload) {
            detail = String(payload.detail);
          }
        } catch {
          // Keep the generic response error.
        }
        throw new Error(detail);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const eventLine = block.split('\n').find(line => line.startsWith('event: '));
          const dataLine = block.split('\n').find(line => line.startsWith('data: '));
          if (!eventLine || !dataLine) continue;
          const eventType = eventLine.slice(7);
          const data = JSON.parse(dataLine.slice(6)) as Record<string, unknown>;
          if (eventType === 'delta' && typeof data.text === 'string') {
            updateConversation(conversationId, item => ({
              ...item,
              updatedAt: Date.now(),
              messages: item.messages.map(messageItem =>
                messageItem.id === assistantId
                  ? { ...messageItem, content: messageItem.content + data.text }
                  : messageItem,
              ),
            }));
          }
          if (eventType === 'usage') {
            setUsage({
              input_tokens: Number(data.input_tokens ?? 0),
              output_tokens: Number(data.output_tokens ?? 0),
              total_tokens: Number(data.total_tokens ?? 0),
            });
          }
          if (eventType === 'error') {
            const messageText = typeof data.message === 'string'
              ? data.message
              : (lang === 'ja' ? 'AIプロバイダーエラー' : 'AI provider error');
            updateConversation(conversationId, item => ({
              ...item,
              messages: item.messages.map(messageItem =>
                messageItem.id === assistantId
                  ? { ...messageItem, content: messageText }
                  : messageItem,
              ),
            }));
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      const messageText = error instanceof Error ? error.message : (lang === 'ja' ? 'AI応答を取得できませんでした。' : 'Could not retrieve the AI response.');
      updateConversation(conversationId, item => ({
        ...item,
        messages: item.messages.map(messageItem =>
          messageItem.id === assistantId
            ? { ...messageItem, content: messageText }
            : messageItem,
        ),
      }));
    } finally {
      abortRef.current = null;
      setIsThinking(false);
    }
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const renderSidebar = (mobile = false) => (
    <aside className={`${mobile ? 'flex h-full w-[280px]' : 'hidden h-full w-[260px] md:flex'} shrink-0 flex-col p-3 ${dark ? 'bg-[#171717]' : 'bg-[#f7f7f7]'}`}>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold"><Sparkles size={18}/> Personal AI</div>
        <button
          aria-label={mobile ? t.closeSidebar : t.closeSidebar}
          onClick={() => mobile ? setMobileSidebarOpen(false) : setSidebarOpen(false)}
          className="rounded-lg p-2 hover:bg-black/10"
        >
          <PanelLeftClose size={18}/>
        </button>
      </div>
      <button
        onClick={createNewConversation}
        className={`mb-3 flex items-center gap-2 rounded-xl border px-3 py-3 text-sm ${dark ? 'border-white/15 hover:bg-white/10' : 'border-black/10 hover:bg-black/5'}`}
      >
        <Plus size={17}/>{t.newChat}
      </button>
      <div className={`flex items-center gap-2 rounded-lg border px-2 ${dark ? 'border-white/10' : 'border-black/10'}`}>
        <Search size={15} className="opacity-50"/>
        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder={t.search}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
        />
      </div>
      <div className="mt-3 flex-1 space-y-1 overflow-y-auto">
        {filteredConversations.length === 0 && (
          <p className="px-2 py-4 text-xs opacity-50">{search ? t.noResults : t.noConversations}</p>
        )}
        {filteredConversations.map(item => (
          <div
            key={item.id}
            className={`group flex items-center rounded-lg ${item.id === activeConversationId ? (dark ? 'bg-white/10' : 'bg-black/5') : 'hover:bg-black/5'}`}
          >
            <button
              onClick={() => {
                setActiveConversationId(item.id);
                setMobileSidebarOpen(false);
              }}
              className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm"
            >
              {item.title}
            </button>
            <button aria-label={t.rename} onClick={() => renameConversation(item.id, item.title)} className="p-1.5 opacity-0 hover:opacity-100 group-hover:opacity-60"><Pencil size={13}/></button>
            <button aria-label={t.delete} onClick={() => deleteConversation(item.id)} className="mr-1 p-1.5 opacity-0 hover:text-red-500 group-hover:opacity-60"><Trash2 size={13}/></button>
          </div>
        ))}
      </div>
      <div className={`mt-3 border-t pt-3 ${dark ? 'border-white/10' : 'border-black/10'}`}>
        {authenticatedUser && (
          <div className="mb-2 px-2 text-xs opacity-70">{authenticatedUser.user_id} · {authenticatedUser.role}</div>
        )}
        <button
          disabled={authBusy}
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-black/10 disabled:opacity-50"
        >
          <LogOut size={16}/>{t.signOut}
        </button>
      </div>
    </aside>
  );

  if (!authenticatedUser) {
    return (
      <main className={dark ? 'flex h-dvh overflow-hidden bg-[#212121] text-[#ececec]' : 'flex h-dvh overflow-hidden bg-white text-[#202123]'}>
        <section className="flex min-w-0 flex-1 flex-col">
          <header className={`flex h-14 items-center justify-between border-b px-3 md:px-5 ${dark ? 'border-white/10' : 'border-black/10'}`}>
            <span className="font-semibold">Personal AI Chat</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setLang(lang === 'ja' ? 'en' : 'ja')} className="rounded-lg px-3 py-2 text-xs font-semibold hover:bg-black/10" aria-label={t.switchLanguage}>{lang === 'ja' ? 'JA' : 'EN'}</button>
              <button onClick={() => setTheme(dark ? 'light' : 'dark')} className="rounded-lg p-2 hover:bg-black/10" aria-label={t.switchTheme}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
            </div>
          </header>
          <div className="flex flex-1 items-center justify-center px-4 py-8">
            <form onSubmit={handleLogin} className={`w-full max-w-sm rounded-2xl border p-6 shadow-sm ${dark ? 'border-white/15 bg-[#2f2f2f]' : 'border-black/10 bg-white'}`}>
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-black/5"><Sparkles size={25}/></div>
              <h1 className="mb-2 text-2xl font-semibold">{t.signIn}</h1>
              <p className="mb-6 text-sm opacity-60">{t.signInDescription}</p>
              <label htmlFor="user-id" className="mb-2 block text-sm font-medium">{t.userId}</label>
              <input id="user-id" autoComplete="username" required maxLength={64} value={userId} onChange={event => setUserId(event.target.value)} className={`mb-4 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none ${dark ? 'border-white/20' : 'border-black/15'}`}/>
              <label htmlFor="password" className="mb-2 block text-sm font-medium">{t.password}</label>
              <input id="password" type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={event => setPassword(event.target.value)} className={`mb-4 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none ${dark ? 'border-white/20' : 'border-black/15'}`}/>
              {authError && <p role="alert" className="mb-4 text-sm text-red-500">{authError}</p>}
              <button type="submit" disabled={authBusy} className="w-full rounded-xl bg-black px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black">{authBusy ? t.signingIn : t.signIn}</button>
              <p className="mt-4 text-center text-xs opacity-50">{t.adminOnly}</p>
            </form>
          </div>
        </section>
      </main>
    );
  }

  if (adminView && authenticatedUser.role === 'admin' && tokens) {
    return (
      <AdminDashboard
        token={tokens.access_token}
        lang={lang}
        dark={dark}
        onClose={() => setAdminView(false)}
      />
    );
  }

  return (
    <main className={dark ? 'flex h-dvh overflow-hidden bg-[#212121] text-[#ececec]' : 'flex h-dvh overflow-hidden bg-white text-[#202123]'}>
      {sidebarOpen && renderSidebar()}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <button aria-label={t.closeSidebar} className="absolute inset-0 bg-black/50" onClick={() => setMobileSidebarOpen(false)} />
          <div className="relative h-full">{renderSidebar(true)}</div>
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className={`flex h-14 shrink-0 items-center justify-between border-b px-3 md:px-5 ${dark ? 'border-white/10' : 'border-black/10'}`}>
          <div className="flex items-center gap-2">
            <button aria-label={t.openSidebar} onClick={() => sidebarOpen ? setSidebarOpen(false) : setSidebarOpen(true)} className="hidden rounded-lg p-2 hover:bg-black/10 md:block"><Menu size={19}/></button>
            <button aria-label={t.openSidebar} onClick={() => setMobileSidebarOpen(true)} className="rounded-lg p-2 hover:bg-black/10 md:hidden"><Menu size={19}/></button>
            <span className="max-w-[180px] truncate font-semibold sm:max-w-[360px]">{activeConversation?.title ?? 'Personal AI Chat'}</span>
          </div>
          <div className="flex items-center gap-1">
            {authenticatedUser.role === 'admin' && (
              <button
                onClick={() => setAdminView(true)}
                className="rounded-lg px-2 py-2 text-xs font-semibold hover:bg-black/10"
              >
                {t.admin}
              </button>
            )}
            {models.length > 0 && (
              <select
                value={selectedModel}
                onChange={event => setSelectedModel(event.target.value)}
                disabled={isThinking}
                aria-label="AI model"
                className={`max-w-[140px] rounded-lg border px-2 py-2 text-xs outline-none ${dark ? 'border-white/15 bg-[#212121]' : 'border-black/10 bg-white'}`}
              >
                {models.map(model => (
                  <option key={model.id} value={model.id}>{model.display_name}</option>
                ))}
              </select>
            )}
            <button onClick={() => setLang(lang === 'ja' ? 'en' : 'ja')} className="rounded-lg px-2 py-2 text-xs font-semibold hover:bg-black/10" aria-label={t.switchLanguage}>{lang === 'ja' ? 'JA' : 'EN'}</button>
            <button onClick={() => setTheme(dark ? 'light' : 'dark')} className="rounded-lg p-2 hover:bg-black/10" aria-label={t.switchTheme}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!activeConversation || activeConversation.messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl ${dark ? 'bg-white/10' : 'bg-black/5'}`}><Sparkles size={25}/></div>
              <h1 className="mb-3 text-2xl font-semibold tracking-tight sm:text-3xl">{t.title}</h1>
              <p className="max-w-lg text-sm opacity-60">{t.subtitle}</p>
              <p className="mt-5 text-xs opacity-40">{t.model}</p>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl px-3 py-6 sm:px-6">
              {activeConversation.messages.map(chatMessage => (
                <article key={chatMessage.id} className={`mb-5 flex ${chatMessage.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm sm:max-w-[80%] ${
                    chatMessage.role === 'user'
                      ? (dark ? 'bg-[#343434]' : 'bg-[#f2f2f2]')
                      : (dark ? 'border border-white/10 bg-transparent' : 'border border-black/10 bg-white')
                  }`}>
                    {chatMessage.role === 'assistant'
                      ? <ChatMarkdown content={chatMessage.content} copyLabel={t.copyCode} copiedLabel={t.copied}/>
                      : <div className="whitespace-pre-wrap">{chatMessage.content}</div>}
                  </div>
                </article>
              ))}
              {isThinking && (
                <div className={`mb-5 flex items-center gap-2 text-sm opacity-60 ${dark ? '' : ''}`}>
                  <LoaderCircle size={16} className="animate-spin"/>{t.thinking}
                </div>
              )}
              {!isThinking && activeConversation.messages.some(messageItem => messageItem.role === 'assistant') && (
                <div className="mb-3 flex items-center justify-between">
                  <button
                    onClick={() => void regenerateLast()}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs opacity-60 hover:bg-black/10 hover:opacity-100"
                  >
                    <RotateCcw size={13}/>{t.regenerate}
                  </button>
                  {usage && (
                    <span className="text-[11px] opacity-50">
                      {t.usage}: {usage.total_tokens} ({usage.input_tokens} / {usage.output_tokens})
                    </span>
                  )}
                </div>
              )}
              <div ref={messagesEndRef}/>
            </div>
          )}
        </div>

        <div className="mx-auto w-full max-w-3xl shrink-0 px-3 pb-3 sm:px-5 sm:pb-4">
          <div className={`rounded-2xl border p-3 shadow-sm ${dark ? 'border-white/15 bg-[#2f2f2f]' : 'border-black/15 bg-white'}`}>
            <textarea
              value={message}
              onChange={event => setMessage(event.target.value)}
              onKeyDown={handleTextareaKeyDown}
              rows={2}
              placeholder={t.placeholder}
              className="max-h-40 min-h-[52px] w-full resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:opacity-45"
            />
            <div className="flex items-center justify-between px-1 pt-1">
              <span className="hidden text-[11px] opacity-45 sm:inline">{t.hint}</span>
              {isThinking ? (
                <button
                  onClick={stopGeneration}
                  className={`ml-auto flex items-center gap-1 rounded-xl p-2 ${dark ? 'bg-white text-black' : 'bg-black text-white'}`}
                  aria-label={t.stop}
                >
                  <Square size={15}/><span className="text-xs">{t.stop}</span>
                </button>
              ) : (
                <button
                  disabled={!message.trim()}
                  onClick={() => void sendMessage()}
                  className={`ml-auto rounded-xl p-2 ${message.trim() ? (dark ? 'bg-white text-black' : 'bg-black text-white') : 'bg-current/10 opacity-40'}`}
                  aria-label={t.send}
                >
                  <Send size={17}/>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
