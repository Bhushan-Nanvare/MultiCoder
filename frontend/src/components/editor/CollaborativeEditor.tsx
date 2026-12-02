import Editor, { type OnMount } from '@monaco-editor/react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import type { editor } from 'monaco-editor';
import type { Doc } from 'sharedb/lib/client';
import { bindMonacoToShareDb } from '@/realtime/monacoShareDbBinding';
import { attachRemoteCursors } from '@/realtime/remoteCursors';
import type { PresenceCursor, PresenceSelection, RoomPresencePeer } from '@/realtime/presenceTypes';
import { SHAREDB_COLLECTION, getShareDbConnection } from '@/realtime/sharedbConnection';
import type { ProjectDocument } from '@/types/room';
import { detectMonacoLanguage, getLanguageDisplayName } from '@/utils/monacoLanguage';

interface CollaborativeEditorProps {
  roomId: string;
  filePath: string;
  /** When false, waits for the parent hook to finish subscribing. */
  docReady: boolean;
  remotePeers?: RoomPresencePeer[];
  onLocalCursorChange?: (cursor: PresenceCursor | null, selection: PresenceSelection | null) => void;
  readOnly?: boolean;
}

export interface CollaborativeEditorHandle {
  getValue(): string;
  /**
   * Overwrite the entire editor contents. The existing Monaco↔ShareDB binding
   * will translate this into a delete+insert pair on the ShareDB document, so
   * all connected peers see the change.
   */
  setValue(text: string): void;
}

export const CollaborativeEditor = forwardRef<
  CollaborativeEditorHandle,
  CollaborativeEditorProps
>(function CollaborativeEditor(
  { roomId, filePath, docReady, remotePeers = [], onLocalCursorChange, readOnly = false },
  ref,
) {
  const [status, setStatus] = useState<'connecting' | 'ready' | 'error'>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const disposerRef = useRef<(() => void) | null>(null);

  // Detect language from file extension
  const monacoLanguage = detectMonacoLanguage(filePath);
  const languageDisplayName = getLanguageDisplayName(monacoLanguage);

  useImperativeHandle(
    ref,
    () => ({
      getValue: () => editorRef.current?.getValue() ?? '',
      setValue: (text: string) => {
        editorRef.current?.setValue(text);
      },
    }),
    [],
  );

  const bindEditor = useCallback(() => {
    const editorInstance = editorRef.current;
    if (!editorInstance || !docReady) return undefined;

    const connection = getShareDbConnection();
    const doc = connection.get(SHAREDB_COLLECTION, roomId) as Doc<ProjectDocument>;

    if (!doc.type) {
      setStatus('error');
      setErrorMessage(`Document for room ${roomId} does not exist`);
      return undefined;
    }

    try {
      disposerRef.current?.();
      disposerRef.current = bindMonacoToShareDb(editorInstance, doc, filePath, readOnly);
      setStatus('ready');
      setErrorMessage(null);
    } catch (bindErr) {
      setStatus('error');
      setErrorMessage(bindErr instanceof Error ? bindErr.message : 'Invalid room document');
    }

    return () => {
      disposerRef.current?.();
      disposerRef.current = null;
    };
  }, [roomId, filePath, docReady, readOnly]);

  useEffect(() => {
    if (!docReady) {
      setStatus('connecting');
      return undefined;
    }
    return bindEditor();
  }, [bindEditor, docReady]);

  const handleMount: OnMount = (instance) => {
    editorRef.current = instance;
    bindEditor();
  };

  useEffect(() => {
    const instance = editorRef.current;
    if (!instance || !docReady) return undefined;
    return attachRemoteCursors(instance, remotePeers, filePath);
  }, [remotePeers, filePath, docReady, status]);

  useEffect(() => {
    const instance = editorRef.current;
    if (!instance || !onLocalCursorChange) return undefined;

    const emit = (): void => {
      const position = instance.getPosition();
      const selection = instance.getSelection();
      if (!position) {
        onLocalCursorChange(null, null);
        return;
      }
      const collapsed = !selection || selection.isEmpty();
      onLocalCursorChange(
        { line: position.lineNumber, column: position.column },
        collapsed || !selection
          ? null
          : {
              startLine: selection.startLineNumber,
              startColumn: selection.startColumn,
              endLine: selection.endLineNumber,
              endColumn: selection.endColumn,
            },
      );
    };

    emit();
    const disposable = instance.onDidChangeCursorSelection(() => emit());
    return () => disposable.dispose();
  }, [onLocalCursorChange, filePath, docReady, status]);

  useEffect(() => {
    editorRef.current?.updateOptions({ readOnly });
  }, [readOnly]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div
        style={{
          padding: '6px 12px',
          background: '#0f172a',
          color: '#e2e8f0',
          fontSize: 12,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        }}
      >
        {status === 'connecting' && <span>Connecting to room…</span>}
        {status === 'ready' && (
          <span>
            {languageDisplayName} · {filePath} · room {roomId}
            {readOnly ? ' · view only' : ''}
          </span>
        )}
        {status === 'error' && <span style={{ color: '#f87171' }}>Error: {errorMessage}</span>}
      </div>
      <div style={{ flex: 1, minHeight: 0 }}>
        <Editor
          height="100%"
          theme="vs-dark"
          language={monacoLanguage}
          defaultValue=""
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            readOnly,
          }}
          onMount={handleMount}
        />
      </div>
    </div>
  );
});
