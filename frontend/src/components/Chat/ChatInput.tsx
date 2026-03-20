import { useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import { cn } from '../common/ui';
import { useProjectStore } from '../../store/projectStore';

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const { chatInputValue, setChatInputValue } = useProjectStore();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [chatInputValue]);

  const handleSend = () => {
    const trimmed = chatInputValue.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setChatInputValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex items-end gap-2 p-4 border-t border-gray-800 bg-gray-900/50 backdrop-blur">
      <textarea
        ref={textareaRef}
        value={chatInputValue}
        onChange={(e) => setChatInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        rows={1}
        placeholder="Describe your project requirements… (Shift+Enter for new line)"
        className={cn(
          'flex-1 resize-none bg-gray-800 border border-gray-700 rounded-xl px-4 py-3',
          'text-sm text-gray-100 placeholder-gray-500 leading-relaxed',
          'focus:outline-none focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500',
          'transition-all max-h-40 overflow-y-auto',
          'disabled:opacity-50 disabled:cursor-not-allowed'
        )}
      />
      <button
        onClick={handleSend}
        disabled={disabled || !chatInputValue.trim()}
        className={cn(
          'flex-shrink-0 h-10 w-10 rounded-xl flex items-center justify-center transition-all',
          'bg-brand-600 hover:bg-brand-500 text-white disabled:opacity-40 disabled:cursor-not-allowed',
          'focus:outline-none focus:ring-2 focus:ring-brand-500/50'
        )}
      >
        <Send size={16} />
      </button>
    </div>
  );
}
