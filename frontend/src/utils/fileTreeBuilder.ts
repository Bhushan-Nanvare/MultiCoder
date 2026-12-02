/**
 * Tree-building utilities for the file tree.
 * Converts flat file paths into a hierarchical structure with folders.
 */

export type FileTreeNodeType = 'file' | 'folder';

export interface FileTreeNode {
  name: string;
  path: string;
  type: FileTreeNodeType;
  children?: FileTreeNode[];
  depth: number;
}

const GITKEEP_FILE = '.gitkeep';

/**
 * Builds a hierarchical tree from flat file paths.
 * Folders are listed before files at each level.
 */
export function buildFileTree(paths: string[]): FileTreeNode[] {
  // Filter out .gitkeep placeholders from display
  const visiblePaths = paths.filter((path) => !path.endsWith(GITKEEP_FILE));

  // Build a nested structure
  const root: FileTreeNode = {
    name: '',
    path: '',
    type: 'folder',
    depth: -1,
    children: [],
  };

  for (const path of visiblePaths) {
    const segments = path.split('/').filter(s => s); // Remove empty segments
    let currentNode = root;
    let currentPath = '';

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (!segment) continue;
      
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isFile = i === segments.length - 1;

      // Find or create child node
      if (!currentNode.children) {
        currentNode.children = [];
      }
      
      let childNode = currentNode.children.find(child => child.name === segment);
      
      if (!childNode) {
        childNode = {
          name: segment,
          path: currentPath,
          type: isFile ? 'file' : 'folder',
          depth: i,
          children: isFile ? undefined : [],
        };
        currentNode.children.push(childNode);
      }

      if (!isFile) {
        currentNode = childNode;
      }
    }
  }

  return sortTreeNodes(root.children || []);
}

/**
 * Sorts tree nodes: folders first (alphabetically), then files (alphabetically).
 * Recursively sorts children.
 */
function sortTreeNodes(nodes: FileTreeNode[]): FileTreeNode[] {
  const folders = nodes.filter((n) => n.type === 'folder').sort((a, b) => a.name.localeCompare(b.name));
  const files = nodes.filter((n) => n.type === 'file').sort((a, b) => a.name.localeCompare(b.name));

  for (const folder of folders) {
    if (folder.children) {
      folder.children = sortTreeNodes(folder.children);
    }
  }

  return [...folders, ...files];
}

/**
 * Flattens a tree into a list of nodes in display order (depth-first).
 * Respects collapsed state to skip hidden children.
 */
export function flattenTree(nodes: FileTreeNode[], collapsedFolders: Set<string>): FileTreeNode[] {
  const result: FileTreeNode[] = [];

  function traverse(nodeList: FileTreeNode[]): void {
    for (const node of nodeList) {
      result.push(node);
      if (node.type === 'folder' && node.children && !collapsedFolders.has(node.path)) {
        traverse(node.children);
      }
    }
  }

  traverse(nodes);
  return result;
}

/**
 * Returns all file paths under a folder (including nested).
 */
export function getAllFilesInFolder(folderPath: string, allPaths: string[]): string[] {
  const prefix = folderPath + '/';
  return allPaths.filter((path) => path.startsWith(prefix));
}

/**
 * Returns all paths (files and folders) under a folder.
 */
export function getAllPathsInFolder(folderPath: string, allPaths: string[]): string[] {
  const prefix = folderPath + '/';
  const result = new Set<string>();

  for (const path of allPaths) {
    if (path.startsWith(prefix)) {
      result.add(path);
      // Add all parent folders
      const segments = path.split('/');
      for (let i = 1; i < segments.length; i++) {
        result.add(segments.slice(0, i).join('/'));
      }
    }
  }

  return Array.from(result);
}

/**
 * Checks if targetPath would create a cycle (folder moved into itself or its descendant).
 */
export function wouldCreateCycle(sourcePath: string, targetPath: string): boolean {
  if (sourcePath === targetPath) return true;
  if (targetPath.startsWith(sourcePath + '/')) return true;
  return false;
}

/**
 * Returns the parent folder path, or null for root-level files.
 */
export function getParentFolder(path: string): string | null {
  const lastSlash = path.lastIndexOf('/');
  if (lastSlash === -1) return null;
  return path.slice(0, lastSlash);
}

/**
 * Finds all parent folders that need to be expanded to show a file.
 */
export function getPathAncestors(path: string): string[] {
  const ancestors: string[] = [];
  const segments = path.split('/');

  for (let i = 1; i < segments.length; i++) {
    ancestors.push(segments.slice(0, i).join('/'));
  }

  return ancestors;
}

/**
 * Checks if a folder is empty (no files, only .gitkeep if present).
 */
export function isFolderEmpty(folderPath: string, allPaths: string[]): boolean {
  const filesInFolder = getAllFilesInFolder(folderPath, allPaths);
  return filesInFolder.length === 0 || filesInFolder.every((p) => p.endsWith(GITKEEP_FILE));
}

/**
 * Returns the path for a .gitkeep placeholder in a folder.
 */
export function getGitkeepPath(folderPath: string): string {
  return `${folderPath}/${GITKEEP_FILE}`;
}

/**
 * Filters a list of paths by a search query (case-insensitive, matches filename or full path).
 */
export function filterTreeByQuery(nodes: FileTreeNode[], query: string): FileTreeNode[] {
  if (!query.trim()) return nodes;

  const lowerQuery = query.toLowerCase();

  function matches(node: FileTreeNode): boolean {
    if (node.name.toLowerCase().includes(lowerQuery)) return true;
    if (node.path.toLowerCase().includes(lowerQuery)) return true;
    return false;
  }

  function filterNode(node: FileTreeNode): FileTreeNode | null {
    if (node.type === 'file') {
      return matches(node) ? node : null;
    }

    // Folder: include if it matches, or if any descendant matches
    const filteredChildren = node.children
      ?.map(filterNode)
      .filter((n): n is FileTreeNode => n !== null) ?? [];

    if (matches(node) || filteredChildren.length > 0) {
      return { ...node, children: filteredChildren };
    }

    return null;
  }

  return nodes.map(filterNode).filter((n): n is FileTreeNode => n !== null);
}
