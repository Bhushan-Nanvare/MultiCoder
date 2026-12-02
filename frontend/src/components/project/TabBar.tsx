import { theme } from '@/styles/theme';

interface TabBarProps {
  openTabs: string[];
  activeFile: string;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}

export function TabBar({ openTabs, activeFile, onSelect, onClose }: TabBarProps): JSX.Element {
  if (openTabs.length === 0) {
    return (
      <div
        style={{
          padding: '8px 12px',
          background: theme.bg.primary,
          borderBottom: `1px solid ${theme.border.default}`,
          color: theme.text.secondary,
          fontSize: 12,
        }}
      >
        No files open
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        gap: 2,
        padding: '0 8px',
        background: theme.bg.primary,
        borderBottom: `1px solid ${theme.border.default}`,
        overflowX: 'auto',
        minHeight: 36,
      }}
    >
      {openTabs.map((path) => {
        const isActive = path === activeFile;
        const label = path.includes('/') ? path.slice(path.lastIndexOf('/') + 1) : path;

        return (
          <div
            key={path}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: isActive ? theme.bg.secondary : 'transparent',
              borderLeft: isActive ? `3px solid ${theme.colors.acidLime}` : '3px solid transparent',
              borderTopLeftRadius: 6,
              borderTopRightRadius: 6,
            }}
          >
            <button
              type="button"
              onClick={() => onSelect(path)}
              title={path}
              style={{
                background: 'transparent',
                color: isActive ? theme.colors.acidLime : theme.text.secondary,
                border: 'none',
                padding: '8px 10px',
                fontSize: 12,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                cursor: 'pointer',
                maxWidth: 160,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </button>
            <button
              type="button"
              onClick={() => onClose(path)}
              title="Close tab"
              style={{
                background: 'transparent',
                color: theme.text.tertiary,
                border: 'none',
                padding: '0 8px 0 0',
                fontSize: 14,
                cursor: 'pointer',
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
