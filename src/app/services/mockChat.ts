import type { Conversation, ChatMessage } from '../types/chat';

export const createMessageId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const createConversation = (title: string, now = Date.now()): Conversation => ({
  id: createMessageId(),
  title,
  updatedAt: now,
  messages: [],
});

export const createMockResponse = (
  prompt: string,
  lang: 'ja' | 'en',
): string => {
  const trimmed = prompt.trim();

  if (/[<>{}\[\]()]/.test(trimmed) && trimmed.length < 240) {
    if (lang === 'ja') {
      return `以下はモックレスポンスです。入力内容「${trimmed}」を受け取りました。\n\n\`\`\`text\nこの内容は現在のUI確認用です。\nOpenAI API連携はPhase 4で実装します。\n\`\`\``;
    }
    return `This is a mock response. I received: "${trimmed}".\n\n\`\`\`text\nThe live API integration is intentionally deferred to Phase 4.\n\`\`\``;
  }

  if (lang === 'ja') {
    return `**モック回答です。**\n\n「${trimmed}」について、現在のPhaseでは以下の構成でUIを確認できます。\n\n- 会話履歴の選択と削除\n- Markdown、リスト、表、引用\n- コードブロックとコピー\n- ダークモードと日本語切り替え\n\n| 項目 | 状態 |\n| --- | --- |\n| チャットUI | 実装済み |\n| OpenAI API | Phase 4 |\n\n> この回答はシミュレーションであり、外部AIには接続していません。`;
  }

  return `**This is a mock response.**\n\nI received "${trimmed}". In this phase, you can try:\n\n- Selecting and deleting conversation history\n- Markdown, lists, tables, and quotations\n- Code blocks with copy controls\n- Dark mode and English/Japanese switching\n\n| Item | Status |\n| --- | --- |\n| Chat interface | Ready |\n| OpenAI API | Phase 4 |\n\n> This is simulated output and is not connected to an external AI.`;
};

export const simulateAssistantReply = (
  prompt: string,
  lang: 'ja' | 'en',
  delay = 900,
): Promise<ChatMessage> =>
  new Promise(resolve => {
    window.setTimeout(() => {
      resolve({
        id: createMessageId(),
        role: 'assistant',
        content: createMockResponse(prompt, lang),
        createdAt: Date.now(),
      });
    }, delay);
  });
