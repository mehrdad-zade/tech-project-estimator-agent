import { useEffect, useRef, useCallback } from 'react';
import { MessageSquare, Loader2 } from 'lucide-react';
import { ChatMessageBubble } from './ChatMessageBubble';
import { ChatInput } from './ChatInput';
import { EmptyState } from '../common/ui';
import { useChat } from '../../hooks/useChat';

export function ChatPanel() {
  const { messages, send, isSending } = useChat();
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef(messages.length);
  const isNearBottomRef = useRef(true);

  // Track whether user is near the bottom of the scroll container
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  // On mount: jump instantly to bottom (no animation)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'instant' });
  }, []);

  // When messages change: only auto-scroll if near bottom or a new message was added
  useEffect(() => {
    const newCount = messages.length;
    const prevCount = prevMessageCountRef.current;
    prevMessageCountRef.current = newCount;

    if (newCount > prevCount && isNearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // When isSending turns true (user just sent): always scroll to bottom
  const prevIsSendingRef = useRef(isSending);
  useEffect(() => {
    if (isSending && !prevIsSendingRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevIsSendingRef.current = isSending;
  }, [isSending]);

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-5 space-y-5 min-h-0"
      >
        {messages.length === 0 ? (
          <EmptyState
            icon={<MessageSquare size={40} />}
            title="Start describing your project"
            description="Tell the AI about your project goals, users, integrations, and constraints. It will ask clarifying questions and build a complete architecture and effort estimate."
          />
        ) : (
          <>
            {messages.map((msg, i) => (
              <ChatMessageBubble key={`${msg.timestamp}-${i}`} message={msg} />
            ))}
            {isSending && (
              <div className="flex gap-3 chat-message">
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center text-sm font-semibold text-gray-200">
                  AI
                </div>
                <div className="bg-gray-800 border border-gray-700 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2 text-gray-400 text-sm">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Thinking…</span>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex-shrink-0">
        <ChatInput onSend={send} disabled={isSending} />
      </div>
    </div>
  );
}
