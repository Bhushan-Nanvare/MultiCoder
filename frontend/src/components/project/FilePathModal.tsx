import { useEffect, useState } from 'react';
import { isValidProjectPath } from '@/realtime/projectOps';
import { theme } from '@/styles/theme';

interface FilePathModalProps {
  open: boolean;
  title: string;
  submitLabel: string;
  initialPath?: string;
  existingPaths: string[];
  ignorePath?: string;
  busy?: boolean;
  error?: string | null;
  isFolder?: boolean;
  parentFolder?: string | null;
  onSubmit: (path: string) => void;
  onClose: () => void;
}

export function FilePathModal({
  open,
  title,
  submitLabel,
  initialPath = '',
  existingPaths,
  ignorePath,
  busy = false,
  error,
  isFolder = false,
  parentFolder = null,
  onSubmit,
  onClose,
}: FilePathModalProps): JSX.Element | null {
  const [path, setPath] = useState(initialPath);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPath(initialPath);
      setLocalError(null);
    }
  }, [open, initialPath]);

  if (!open) return null;

  const handleSubmit = (): void => {
    let trimmed = path.trim();
    
    // If parent folder provided, prepend it
    if (parentFolder && !trimmed.includes('/')) {
      trimmed = `${parentFolder}/${trimmed}`;
    }
    
    if (!isValidProjectPath(trimmed)) {
      setLocalError('Use a relative path like main.js or src/helper.js');
      return;
    }

    // For folders, ensure no trailing slash
    if (isFolder && trimmed.endsWith('/')) {
      trimmed = trimmed.slice(0, -1);
    }

    // Check for existing path conflicts
    const taken = existingPaths.some(
      (existing) => {
        if (existing === ignorePath) return false;
        
        // Exact match
        if (existing === trimmed) return true;
        
        // For folders, check if any file starts with this path
        if (isFolder && existing.startsWith(trimmed + '/')) return true;
        
        return false;
      }
    );

    if (taken) {
      setLocalError(isFolder ? 'A folder with that path already exists' : 'A file with that path already exists');
      return;
    }

    // Check if path would conflict with existing folder
    if (!isFolder) {
      const wouldConflictWithFolder = existingPaths.some(existing => 
        existing.startsWith(trimmed + '/')
      );
      if (wouldConflictWithFolder) {
        setLocalError('Cannot create file: a folder with that name exists');
        return;
      }
    }

    setLocalError(null);
    onSubmit(trimmed);
  };

  const displayError = localError ?? error;
  const placeholder = parentFolder 
    ? (isFolder ? 'utils' : 'helper.js')
    : (isFolder ? 'src' : 'src/helper.js');

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 4, 7, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: theme.bg.secondary,
          border: `1px solid ${theme.border.subtle}`,
          borderRadius: 10,
          padding: 20,
          width: '100%',
          maxWidth: 420,
          color: theme.text.primary,
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>{title}</h2>
        {parentFolder && (
          <p style={{ fontSize: 12, opacity: 0.75, margin: '0 0 12px' }}>
            Creating in: <code style={{ background: theme.bg.primary, padding: '2px 6px', borderRadius: 4, color: theme.colors.acidLime }}>{parentFolder}</code>
          </p>
        )}
        <label style={{ display: 'block', fontSize: 13, opacity: 0.75, marginBottom: 6 }}>
          {isFolder ? 'Folder' : 'File'} {parentFolder ? 'name' : 'path'}
        </label>
        <input
          type="text"
          value={path}
          disabled={busy}
          onChange={(event) => setPath(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') handleSubmit();
            if (event.key === 'Escape') onClose();
          }}
          placeholder={placeholder}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            background: theme.bg.primary,
            color: theme.text.primary,
            border: `1px solid ${theme.border.subtle}`,
            borderRadius: 6,
            padding: '8px 10px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
          }}
          autoFocus
        />
        {displayError && (
          <p style={{ color: theme.error, fontSize: 12, margin: '8px 0 0' }}>{displayError}</p>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            style={{
              background: theme.bg.tertiary,
              color: theme.text.primary,
              border: `1px solid ${theme.border.subtle}`,
              borderRadius: 6,
              padding: '6px 12px',
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={busy}
            style={{
              background: busy ? theme.bg.tertiary : theme.colors.electricBlue,
              color: 'white',
              border: 'none',
              borderRadius: 6,
              padding: '6px 12px',
              fontWeight: 600,
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            {busy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
