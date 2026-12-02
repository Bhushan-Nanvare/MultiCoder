import type { LastRunResult, ProjectFile, SupportedLanguage } from '@/types/room';
import { MAX_FILES_PER_ROOM, MAX_PROJECT_PATH_LENGTH } from '@/types/room';

export type ProjectFileInsertOp = {
  p: ['files', string];
  oi: ProjectFile;
};

export type ProjectFileDeleteOp = {
  p: ['files', string];
  od: ProjectFile;
};

export type ProjectStringReplaceOp =
  | { p: ['entryPoint']; od: string }
  | { p: ['entryPoint']; oi: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON0 meta ops have flexible shapes
export type ProjectMetaOp = { p: (string | number)[]; oi?: any; od?: any; oa?: any };

export type ProjectMutationOp = ProjectFileInsertOp | ProjectFileDeleteOp | ProjectStringReplaceOp | ProjectMetaOp;

export function isValidProjectPath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= MAX_PROJECT_PATH_LENGTH &&
    !path.startsWith('/') &&
    !path.includes('..') &&
    !path.includes('\\')
  );
}

export function buildAddFileOp(
  path: string,
  content = '',
  language?: SupportedLanguage,
): ProjectFileInsertOp {
  if (!isValidProjectPath(path)) {
    throw new Error('Invalid file path');
  }
  return {
    p: ['files', path],
    oi: { content, ...(language ? { language } : {}) },
  };
}

export function buildDeleteFileOp(path: string, file: ProjectFile): ProjectFileDeleteOp {
  if (!isValidProjectPath(path)) {
    throw new Error('Invalid file path');
  }
  return { p: ['files', path], od: file };
}

export function buildRenameFileOps(
  oldPath: string,
  newPath: string,
  file: ProjectFile,
  entryPoint: string,
): ProjectMutationOp[] {
  if (!isValidProjectPath(oldPath) || !isValidProjectPath(newPath)) {
    throw new Error('Invalid file path');
  }
  if (oldPath === newPath) {
    throw new Error('New path must differ from the current path');
  }

  const ops: ProjectMutationOp[] = [
    { p: ['files', newPath], oi: file },
    { p: ['files', oldPath], od: file },
  ];

  if (entryPoint === oldPath) {
    ops.push({ p: ['entryPoint'], od: oldPath }, { p: ['entryPoint'], oi: newPath });
  }

  return ops;
}

export function buildSetEntryPointOps(oldEntry: string, newEntry: string): ProjectStringReplaceOp[] {
  if (!isValidProjectPath(newEntry)) {
    throw new Error('Invalid entry point path');
  }
  if (oldEntry === newEntry) return [];
  return [
    { p: ['entryPoint'], od: oldEntry },
    { p: ['entryPoint'], oi: newEntry },
  ];
}

export function assertCanAddFile(existingCount: number): void {
  if (existingCount >= MAX_FILES_PER_ROOM) {
    throw new Error(`Project cannot exceed ${MAX_FILES_PER_ROOM} files`);
  }
}

export function assertCanDeleteFile(fileCount: number): void {
  if (fileCount <= 1) {
    throw new Error('Cannot delete the last file in a project');
  }
}

/** Depth-first friendly sort so `src/a.js` groups under `src`. */
export function sortProjectPaths(paths: string[]): string[] {
  return [...paths].sort((a, b) => a.localeCompare(b));
}

export function pathDepth(path: string): number {
  return path.split('/').length - 1;
}

/**
 * Builds ops to rename a folder (all files within it).
 * Returns a batch of operations that must be submitted atomically.
 */
export function buildRenameFolderOps(
  oldFolderPath: string,
  newFolderPath: string,
  filesMap: Record<string, ProjectFile>,
  entryPoint: string,
): ProjectMutationOp[] {
  if (!isValidProjectPath(oldFolderPath) || !isValidProjectPath(newFolderPath)) {
    throw new Error('Invalid folder path');
  }
  if (oldFolderPath === newFolderPath) {
    throw new Error('New folder path must differ from the current path');
  }

  const prefix = oldFolderPath + '/';
  const filesToRename = Object.entries(filesMap).filter(([path]) => path.startsWith(prefix));

  if (filesToRename.length === 0) {
    throw new Error('Folder is empty or does not exist');
  }

  const ops: ProjectMutationOp[] = [];
  let newEntryPoint: string | null = null;

  // Rename all files in the folder
  for (const [oldPath, file] of filesToRename) {
    const relativePath = oldPath.slice(prefix.length);
    const newPath = `${newFolderPath}/${relativePath}`;

    // Check if new path would conflict
    if (filesMap[newPath] && !oldPath.startsWith(prefix)) {
      throw new Error(`Cannot rename: ${newPath} already exists`);
    }

    ops.push({ p: ['files', newPath], oi: file });
    ops.push({ p: ['files', oldPath], od: file });

    if (entryPoint === oldPath) {
      newEntryPoint = newPath;
    }
  }

  // Update entry point if it was inside the renamed folder
  if (newEntryPoint) {
    ops.push({ p: ['entryPoint'], od: entryPoint }, { p: ['entryPoint'], oi: newEntryPoint });
  }

  return ops;
}

/**
 * Builds ops to delete a folder (all files within it).
 * Returns a batch of operations that must be submitted atomically.
 */
export function buildDeleteFolderOps(
  folderPath: string,
  filesMap: Record<string, ProjectFile>,
  entryPoint: string,
): ProjectMutationOp[] {
  if (!isValidProjectPath(folderPath)) {
    throw new Error('Invalid folder path');
  }

  const prefix = folderPath + '/';
  const filesToDelete = Object.entries(filesMap).filter(([path]) => path.startsWith(prefix));

  if (filesToDelete.length === 0) {
    throw new Error('Folder is empty or does not exist');
  }

  const remainingFiles = Object.keys(filesMap).filter((path) => !path.startsWith(prefix));
  if (remainingFiles.length === 0) {
    throw new Error('Cannot delete all files in the project');
  }

  const ops: ProjectMutationOp[] = [];
  let entryDeleted = false;

  // Delete all files in the folder
  for (const [path, file] of filesToDelete) {
    ops.push({ p: ['files', path], od: file });
    if (entryPoint === path) {
      entryDeleted = true;
    }
  }

  // Update entry point if it was inside the deleted folder
  if (entryDeleted) {
    const newEntry = remainingFiles[0];
    if (!newEntry) {
      throw new Error('Cannot delete the last file in a project');
    }
    ops.push({ p: ['entryPoint'], od: entryPoint }, { p: ['entryPoint'], oi: newEntry });
  }

  return ops;
}

/**
 * Builds ops to move a file or folder to a new location.
 */
export function buildMoveOps(
  sourcePath: string,
  targetFolderPath: string | null,
  filesMap: Record<string, ProjectFile>,
  entryPoint: string,
): ProjectMutationOp[] {
  const fileName = sourcePath.includes('/') 
    ? sourcePath.slice(sourcePath.lastIndexOf('/') + 1) 
    : sourcePath;
  const newPath = targetFolderPath ? `${targetFolderPath}/${fileName}` : fileName;

  // Check if it's a file or folder
  const file = filesMap[sourcePath];
  const isFile = file !== undefined;

  if (isFile) {
    return buildRenameFileOps(sourcePath, newPath, file, entryPoint);
  } else {
    // Moving a folder
    return buildRenameFolderOps(sourcePath, newPath, filesMap, entryPoint);
  }
}

/**
 * Builds JSON0 ops to set `meta.lastRun` in the ShareDB document.
 * Handles the case where `meta` doesn't exist yet (first run).
 */
export function buildSetLastRunOps(
  run: LastRunResult,
  existingMeta: Record<string, unknown> | undefined,
): ProjectMetaOp[] {
  if (!existingMeta) {
    return [{ p: ['meta'], oi: { lastRun: run } }];
  }
  if (existingMeta.lastRun) {
    return [{ p: ['meta', 'lastRun'], od: existingMeta.lastRun, oi: run }];
  }
  return [{ p: ['meta', 'lastRun'], oi: run }];
}
