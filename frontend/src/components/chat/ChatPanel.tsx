import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CHAT_MAX_MESSAGE_LENGTH, type ChatMessage } from '@/types/chat';
import { theme } from '@/styles/theme';

interface ChatPanelProps {
  open: boolean;
  messages: ChatMessage[];
  status: 'connecting' | 'ready' | 'error';
  errorMessage: string | null;
  canPost: boolean;
  currentUserId: string | null;
  onSend: (text: string) => Promise<void>;
  onDismiss: () => void;
}

export function ChatPanel({
  open,
  messages,
  status,
  errorMessage,
  canPost,
  currentUserId,
  onSend,
  onDismiss,
}: ChatPanelProps): JSX.Element | null {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ block: 'end' });
  }, [open, messages.length]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await onSend(draft);
      setDraft('');
    } catch (err: unknown) {
      setSendError(err instanceof Error ? err.message : 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        height: '100vh',
        width: 360,
        background: theme.bg.secondary,
        borderLeft: `2px solid ${theme.colors.acidLime}`,
        color: theme.text.primary,
        fontFamily: 'system-ui, sans-serif',
        fontSize: 13,
        display: 'flex',
        flexDirection: 'column',
        zIndex: 20,
        boxShadow: `-12px 0 24px ${theme.bg.header}`,
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 16px',
          borderBottom: `1px solid ${theme.border.default}`,
          background: theme.bg.header,
        }}
      >
        <strong>Room chat</strong>
        <button
          type="button"
          onClick={onDismiss}
          style={{
            background: 'transparent',
            color: theme.text.secondary,
            border: 'none',
            cursor: 'pointer',
            fontSize: 16,
          }}
        >
          ✕
        </button>
      </header>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
        {status === 'connecting' && <p style={{ opacity: 0.7 }}>Connecting…</p>}
        {status === 'error' && <p style={{ color: theme.error }}>{errorMessage}</p>}
        {status === 'ready' && messages.length === 0 && (
          <p style={{ opacity: 0.6 }}>No messages yet.</p>
        )}
        {messages.map((message) => (
          <div key={message.id} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
              <span
                style={{
                  fontWeight: 600,
                  color: message.userId === currentUserId ? theme.colors.acidLime : theme.text.primary,
                }}
              >
                {message.username}
              </span>
              <span style={{ fontSize: 11, opacity: 0.5 }}>
                {new Date(message.at).toLocaleTimeString()}
              </span>
            </div>
            <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{message.text}</div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {sendError && (
        <div style={{ padding: '6px 16px', color: theme.error, fontSize: 12 }}>{sendError}</div>
      )}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        style={{ display: 'flex', gap: 8, padding: 12, borderTop: `1px solid ${theme.border.default}` }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={CHAT_MAX_MESSAGE_LENGTH}
          disabled={!canPost || status !== 'ready'}
          placeholder={canPost ? 'Message the room' : 'Sign in to post'}
          style={{
            flex: 1,
            background: theme.bg.primary,
            color: theme.text.primary,
            border: `1px solid ${theme.border.subtle}`,
            borderRadius: 6,
            padding: '8px 10px',
            fontSize: 13,
          }}
        />
        <button
          type="submit"
          disabled={!canPost || sending || !draft.trim()}
          style={{
            background: canPost && draft.trim() ? theme.colors.electricBlue : theme.bg.tertiary,
            color: 'white',
            border: 'none',
            borderRadius: 6,
            padding: '8px 14px',
            fontSize: 13,
            fontWeight: 600,
            cursor: canPost && draft.trim() ? 'pointer' : 'default',
          }}
        >
          Send
        </button>
      </form>
    </aside>
  );
}
