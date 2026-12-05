import type { SupportedLanguage } from '@/types/room';
import type { RunScope } from '@/types/execution';
import { EntryPointPicker } from '@/components/project/EntryPointPicker';
import { getRuntimeById } from '@/types/runtime';
import { theme } from '@/styles/theme';

interface EditorToolbarProps {
  language: SupportedLanguage;
  entryPoint: string;
  entryPointFiles: string[];
  entryPointDisabled?: boolean;
  onEntryPointChange: (path: string) => void;
  runScope: RunScope;
  onRunScopeChange: (scope: RunScope) => void;
  onRun: () => void;
  running: boolean;
  onReview: () => void;
  reviewing: boolean;
  onToggleHistory: () => void;
  historyOpen: boolean;
  onToggleChat: () => void;
  chatOpen: boolean;
  onToggleGithub: () => void;
  githubOpen: boolean;
  showGithub?: boolean;
  onExport: () => void;
  exporting: boolean;
  readOnly?: boolean;
  showReview?: boolean;
  onToggleTerminal?: () => void;
  terminalOpen?: boolean;
}

export function EditorToolbar({
  language,
  entryPoint,
  entryPointFiles,
  entryPointDisabled = false,
  onEntryPointChange,
  runScope,
  onRunScopeChange,
  onRun,
  running,
  onReview,
  reviewing,
  onToggleHistory,
  historyOpen,
  onToggleChat,
  chatOpen,
  onToggleGithub,
  githubOpen,
  showGithub = false,
  onExport,
  exporting,
  readOnly = false,
  showReview = true,
  onToggleTerminal,
  terminalOpen = false,
}: EditorToolbarProps): JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 16px',
        background: theme.bg.secondary,
        borderBottom: `1px solid ${theme.border.default}`,
        color: theme.text.primary,
        fontSize: 13,
      }}
    >
      <span style={{ opacity: 0.65 }}>Language:</span>
      <code
        style={{
          background: theme.bg.primary,
          padding: '2px 8px',
          borderRadius: 4,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          color: theme.colors.acidLime,
        }}
      >
        {getRuntimeById(language).name}
      </code>
      <EntryPointPicker
        files={entryPointFiles}
        entryPoint={entryPoint}
        disabled={entryPointDisabled || readOnly}
        onChange={onEntryPointChange}
      />
      <div
        style={{
          display: 'inline-flex',
          border: `1px solid ${theme.border.subtle}`,
          borderRadius: 6,
          overflow: 'hidden',
        }}
      >
        <button
          type="button"
          onClick={() => onRunScopeChange('project')}
          style={{
            background: runScope === 'project' ? theme.colors.electricBlue : theme.bg.primary,
            color: theme.text.primary,
            border: 'none',
            padding: '4px 10px',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          Run project
        </button>
        <button
          type="button"
          onClick={() => onRunScopeChange('file')}
          style={{
            background: runScope === 'file' ? theme.colors.electricBlue : theme.bg.primary,
            color: theme.text.primary,
            border: 'none',
            padding: '4px 10px',
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          Run file
        </button>
      </div>
      <div style={{ flex: 1 }} />
      {showGithub && (
        <button
          type="button"
          onClick={onToggleGithub}
          style={{
            background: githubOpen ? theme.bg.hover : theme.bg.tertiary,
            color: theme.text.primary,
            border: `1px solid ${theme.border.subtle}`,
            borderRadius: 6,
            padding: '6px 14px',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          GitHub
        </button>
      )}
      <button
        type="button"
        onClick={onToggleChat}
        style={{
          background: chatOpen ? theme.bg.hover : theme.bg.tertiary,
          color: theme.text.primary,
          border: `1px solid ${theme.border.subtle}`,
          borderRadius: 6,
          padding: '6px 14px',
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        Chat
      </button>
      <button
        type="button"
        onClick={onExport}
        disabled={exporting}
        style={{
          background: theme.bg.tertiary,
          color: theme.text.primary,
          border: `1px solid ${theme.border.subtle}`,
          borderRadius: 6,
          padding: '6px 14px',
          fontSize: 13,
          cursor: exporting ? 'wait' : 'pointer',
        }}
      >
        {exporting ? 'Preparing…' : 'Download ZIP'}
      </button>
      {onToggleTerminal && (
        <button
          type="button"
          onClick={onToggleTerminal}
          style={{
            background: terminalOpen ? theme.bg.hover : theme.bg.tertiary,
            color: theme.text.primary,
            border: `1px solid ${theme.border.subtle}`,
            borderRadius: 6,
            padding: '6px 14px',
            fontSize: 13,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span aria-hidden>$</span>
          Terminal
        </button>
      )}
      <button
        type="button"
        onClick={onToggleHistory}
        style={{
          background: historyOpen ? theme.bg.hover : theme.bg.tertiary,
          color: theme.text.primary,
          border: `1px solid ${theme.border.subtle}`,
          borderRadius: 6,
          padding: '6px 14px',
          fontSize: 13,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span aria-hidden>⟳</span>
        History
      </button>
      {showReview && (
      <button
        type="button"
        onClick={onReview}
        disabled={reviewing}
        style={{
          background: reviewing ? theme.bg.tertiary : theme.colors.electricBlue,
          color: 'white',
          border: 'none',
          borderRadius: 6,
          padding: '6px 14px',
          fontSize: 13,
          cursor: reviewing ? 'wait' : 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span aria-hidden>✦</span>
        {reviewing ? 'Reviewing…' : 'AI review'}
      </button>
      )}
      <button
        type="button"
        onClick={onRun}
        disabled={running}
        style={{
          background: running ? theme.bg.tertiary : theme.colors.acidLime,
          color: theme.bg.header,
          border: 'none',
          borderRadius: 6,
          padding: '6px 14px',
          fontSize: 13,
          fontWeight: 600,
          cursor: running ? 'wait' : 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span aria-hidden>▶</span>
        {running ? 'Running…' : 'Run'}
      </button>
    </div>
  );
}
