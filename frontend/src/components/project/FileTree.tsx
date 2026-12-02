import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import {
  buildFileTree,
  flattenTree,
  filterTreeByQuery,
  getPathAncestors,
} from '@/utils/fileTreeBuilder';
import { getFileIcon, getFolderIcon } from '@/utils/fileIcons';

interface FileTreeProps {
  files: string[];
  activeFile: string;
  entryPoint: string;
  disabled?: boolean;
  readOnly?: boolean;
  onSelect: (path: string) => void;
  onNewFile: (parentFolder: string | null) => void;
  onNewFolder: (parentFolder: string | null) => void;
  onRename: (path: string, isFolder: boolean) => void;
  onDelete: (path: string, isFolder: boolean) => void;
  onMove: (sourcePath: string, targetFolder: string | null) => void;
}

export function FileTree({
  files,
  activeFile,
  entryPoint,
  disabled = false,
  readOnly = false,
  onSelect,
  onNewFile,
  onNewFolder,
  onRename,
  onDelete,
  onMove,
}: FileTreeProps): JSX.Element {
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    path: string;
    isFolder: boolean;
  } | null>(null);
  const [dragSource, setDragSource] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  // Build tree structure
  const tree = buildFileTree(files);
  const filteredTree = filterQuery ? filterTreeByQuery(tree, filterQuery) : tree;
  const flatNodes = flattenTree(filteredTree, collapsedFolders);

  // Auto-expand folders to show active file
  useEffect(() => {
    if (activeFile) {
      const ancestors = getPathAncestors(activeFile);
      setCollapsedFolders((prev) => {
        const next = new Set(prev);
        ancestors.forEach((ancestor) => next.delete(ancestor));
        return next;
      });
    }
  }, [activeFile]);

  // Set selected path when active file changes
  useEffect(() => {
    if (activeFile && files.includes(activeFile)) {
      setSelectedPath(activeFile);
    }
  }, [activeFile, files]);

  // Close context menu on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent): void => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'F2' && selectedPath && !disabled && !readOnly) {
        e.preventDefault();
        const isFolder = !files.includes(selectedPath);
        onRename(selectedPath, isFolder);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedPath, files, disabled, readOnly, onRename]);

  const toggleFolder = useCallback((path: string): void => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, path: string, isFolder: boolean): void => {
      if (readOnly || disabled) return;
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, path, isFolder });
      setSelectedPath(path);
    },
    [readOnly, disabled],
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, path: string): void => {
      if (readOnly || disabled) return;
      setDragSource(path);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', path);
    },
    [readOnly, disabled],
  );

  const handleDragOver = useCallback((e: React.DragEvent, path: string, isFolder: boolean): void => {
    if (!isFolder) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTarget(path);
  }, []);

  const handleDragLeave = useCallback((): void => {
    setDropTarget(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetPath: string): void => {
      e.preventDefault();
      setDropTarget(null);

      if (!dragSource) return;

      // Can't drop onto itself
      if (dragSource === targetPath) return;

      // Can't drop a folder into its own descendant
      if (targetPath.startsWith(dragSource + '/')) return;

      onMove(dragSource, targetPath);
      setDragSource(null);
    },
    [dragSource, onMove],
  );

  const handleDropOnRoot = useCallback(
    (e: React.DragEvent): void => {
      e.preventDefault();
      setDropTarget(null);

      if (!dragSource) return;

      // Only allow if it's currently nested
      if (!dragSource.includes('/')) return;

      onMove(dragSource, null);
      setDragSource(null);
    },
    [dragSource, onMove],
  );

  const getParentFolder = (path: string): string | null => {
    const isFolder = !files.includes(path);
    if (isFolder) return path;

    const lastSlash = path.lastIndexOf('/');
    return lastSlash === -1 ? null : path.slice(0, lastSlash);
  };

  return (
    <aside
      style={{
        width: 240,
        minWidth: 240,
        borderRight: '1px solid #252526',
        background: '#1e1e1e',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDropTarget('__root__');
      }}
      onDrop={handleDropOnRoot}
      onDragLeave={handleDragLeave}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          borderBottom: '1px solid #252526',
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.5px',
          textTransform: 'uppercase',
          color: '#cccccc',
          background: '#252526',
        }}
      >
        <span>Explorer</span>
        {!readOnly && (
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onNewFile(getParentFolder(selectedPath ?? ''))}
              title="New File..."
              style={headerButtonStyle(disabled)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M9.5 1.1l3.4 3.5.1.4v2h-1V6H8V2H3v11h4v1H2.5l-.5-.5v-12l.5-.5h6.7l.3.1zM9 2v3h2.9L9 2zm4 14h-1v-3H9v-1h3V9h1v3h3v1h-3v3z"/>
              </svg>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onNewFolder(getParentFolder(selectedPath ?? ''))}
              title="New Folder..."
              style={headerButtonStyle(disabled)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                <path d="M14.5 2H7.71l-.85-.85L6.51 1h-5l-.5.5v11l.5.5h13l.5-.5v-10L14.5 2zm-.51 8.49V13h-12V7h4.49l.35-.15.86-.86H14v1.5l-.01 4.9zm0-6.49h-6.5l-.35.15-.86.86H2v-3h4.29l.85.85.36.15H14l-.01.99z"/>
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Filter */}
      {files.length > 5 && (
        <div style={{ padding: '8px 16px 8px 20px' }}>
          <input
            type="text"
            placeholder="Search files..."
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              background: '#3c3c3c',
              color: '#cccccc',
              border: '1px solid #3c3c3c',
              borderRadius: 2,
              padding: '4px 8px',
              fontSize: 13,
              fontFamily: 'Consolas, "Courier New", monospace',
              outline: 'none',
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#007acc';
              e.currentTarget.style.background = '#1e1e1e';
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#3c3c3c';
              e.currentTarget.style.background = '#3c3c3c';
            }}
          />
        </div>
      )}

      {/* Tree */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          background: dropTarget === '__root__' ? '#094771' : '#1e1e1e',
        }}
      >
        {flatNodes.length === 0 && filterQuery && (
          <div
            style={{
              padding: '12px',
              color: '#64748b',
              fontSize: 12,
              textAlign: 'center',
            }}
          >
            No files match "{filterQuery}"
          </div>
        )}

        {flatNodes.map((node) => {
          const isFolder = node.type === 'folder';
          const isActive = node.path === activeFile;
          const isSelected = node.path === selectedPath;
          const isCollapsed = collapsedFolders.has(node.path);
          const isDropTarget = dropTarget === node.path;
          const isDragging = dragSource === node.path;

          return (
            <div
              key={node.path}
              draggable={!readOnly && !disabled}
              onDragStart={(e) => handleDragStart(e, node.path)}
              onDragOver={(e) => isFolder && handleDragOver(e, node.path, isFolder)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => isFolder && handleDrop(e, node.path)}
              onContextMenu={(e) => handleContextMenu(e, node.path, isFolder)}
              onClick={() => {
                setSelectedPath(node.path);
                if (!isFolder) {
                  onSelect(node.path);
                }
              }}
              onDoubleClick={() => {
                if (isFolder) {
                  toggleFolder(node.path);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                height: 22,
                paddingLeft: 8 + node.depth * 12,
                paddingRight: 8,
                background: isDropTarget
                  ? '#094771'
                  : isActive
                  ? '#37373d'
                  : isSelected
                  ? '#2a2d2e'
                  : 'transparent',
                cursor: disabled ? 'not-allowed' : 'pointer',
                color: isActive ? '#ffffff' : '#cccccc',
                fontSize: 13,
                fontFamily: 'Consolas, "Courier New", monospace',
                userSelect: 'none',
                opacity: isDragging ? 0.5 : 1,
                transition: 'background-color 0.1s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive && !isSelected && !isDropTarget) {
                  e.currentTarget.style.background = '#2a2d2e';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive && !isSelected && !isDropTarget) {
                  e.currentTarget.style.background = 'transparent';
                }
              }}
            >
              {/* Folder expand/collapse chevron */}
              {isFolder ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFolder(node.path);
                  }}
                  disabled={disabled}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    width: 16,
                    height: 16,
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    color: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    marginRight: 2,
                  }}
                  title={isCollapsed ? 'Expand' : 'Collapse'}
                >
                  {isCollapsed ? '▸' : '▾'}
                </button>
              ) : (
                <span style={{ width: 16, marginRight: 2 }} />
              )}

              {/* Icon */}
              <span style={{ fontSize: 16, marginRight: 6, lineHeight: 1, display: 'flex', alignItems: 'center' }}>
                {isFolder ? getFolderIcon(!isCollapsed) : getFileIcon(node.name)}
              </span>

              {/* Name */}
              <span
                style={{
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {node.name}
              </span>

              {/* Entry point indicator */}
              {node.path === entryPoint && !isFolder && (
                <span style={{ marginLeft: 4, fontSize: 10, opacity: 0.7 }}>▶</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{
            position: 'fixed',
            left: contextMenu.x,
            top: contextMenu.y,
            background: '#252526',
            border: '1px solid #454545',
            borderRadius: 0,
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.5)',
            zIndex: 1000,
            minWidth: 200,
            padding: '4px 0',
            fontSize: 13,
            color: '#cccccc',
          }}
        >
          <ContextMenuItem
            label="New File..."
            keybinding=""
            onClick={() => {
              onNewFile(contextMenu.isFolder ? contextMenu.path : getParentFolder(contextMenu.path));
              setContextMenu(null);
            }}
          />
          <ContextMenuItem
            label="New Folder..."
            keybinding=""
            onClick={() => {
              onNewFolder(contextMenu.isFolder ? contextMenu.path : getParentFolder(contextMenu.path));
              setContextMenu(null);
            }}
          />
          <div style={{ height: 1, background: '#454545', margin: '4px 0' }} />
          <ContextMenuItem
            label="Rename"
            keybinding="F2"
            onClick={() => {
              onRename(contextMenu.path, contextMenu.isFolder);
              setContextMenu(null);
            }}
          />
          <ContextMenuItem
            label="Delete"
            keybinding=""
            onClick={() => {
              onDelete(contextMenu.path, contextMenu.isFolder);
              setContextMenu(null);
            }}
          />
        </div>
      )}
    </aside>
  );
}

function ContextMenuItem({
  label,
  keybinding,
  onClick,
}: {
  label: string;
  keybinding: string;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        background: 'transparent',
        color: '#cccccc',
        border: 'none',
        padding: '6px 20px',
        fontSize: 13,
        cursor: 'pointer',
        textAlign: 'left',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = '#094771';
        e.currentTarget.style.color = '#ffffff';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = '#cccccc';
      }}
    >
      <span>{label}</span>
      {keybinding && (
        <span style={{ fontSize: 11, opacity: 0.6, marginLeft: 20 }}>{keybinding}</span>
      )}
    </button>
  );
}

function headerButtonStyle(disabled: boolean): CSSProperties {
  return {
    background: 'transparent',
    color: disabled ? '#6e6e6e' : '#cccccc',
    border: 'none',
    borderRadius: 2,
    width: 20,
    height: 20,
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontSize: 16,
    lineHeight: 1,
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
}
