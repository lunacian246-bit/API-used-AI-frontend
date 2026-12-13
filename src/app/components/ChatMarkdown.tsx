'use client';

import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

type Props = {
  content: string;
  copiedLabel: string;
  copyLabel: string;
};

export default function ChatMarkdown({ content, copiedLabel, copyLabel }: Props) {
  const [copiedCode, setCopiedCode] = useState('');

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(current => current === code ? '' : current), 1500);
  };

  const codeBlock = ({ children, ...props }: { children?: ReactNode }) => {
    const code = String(children).replace(/\n$/, '');
    const isCopied = copiedCode === code;
    return (
      <div className="group relative my-3 overflow-hidden rounded-xl border border-black/10 bg-[#111318] text-gray-100 dark:border-white/10">
        <button
          type="button"
          onClick={() => void copyCode(code)}
          className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-md border border-white/10 bg-black/60 px-2 py-1 text-[11px] text-white opacity-70 hover:opacity-100"
        >
          {isCopied ? <Check size={13}/> : <Copy size={13}/>}
          {isCopied ? copiedLabel : copyLabel}
        </button>
        <pre className="overflow-x-auto p-4 pt-10 text-sm leading-6"><code {...props}>{children}</code></pre>
      </div>
    );
  };

  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre: codeBlock,
          a: ({ ...props }) => <a {...props} target="_blank" rel="noreferrer"/>,
          table: ({ ...props }) => <div className="my-3 overflow-x-auto"><table {...props}/></div>,
          blockquote: ({ ...props }) => <blockquote {...props}/>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
