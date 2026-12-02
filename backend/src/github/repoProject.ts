import {
  BINARY_FILE_EXTENSIONS,
  ENTRY_POINT_BY_LANGUAGE,
  GITHUB_IMPORT_MAX_TOTAL_BYTES,
  GITHUB_IMPORT_MAX_FILES,
  GITHUB_IMPORT_MAX_FILE_BYTES,
  PROJECT_DOCUMENT_VERSION,
  type SupportedLanguage,
} from '@/constants/index.js';
import type { GithubTreeEntry } from '@/github/githubClient.js';
import { projectFilePathSchema } from '@/realtime/documentHelpers.js';
import type { ProjectDocument } from '@/realtime/types.js';
import { ValidationError } from '@/utils/errors.js';

export interface ImportedFile {
  path: string;
  content: string;
}

export interface SkippedFile {
  path: string;
  reason: 'binary' | 'too-large' | 'invalid-path' | 'not-text' | 'ignored' | 'download-failed';
  size?: number;
}

export interface ImportPreview {
  willImport: Array<{ path: string; size: number }>;
  willSkip: SkippedFile[];
  totalFiles: number;
  totalBytes: number;
  entryPoint: string;
}

const EXTENSION_BY_LANGUAGE: Record<SupportedLanguage, string[]> = {
  javascript: ['js', 'mjs', 'cjs', 'jsx'],
  python: ['py', 'pyi'],
  typescript: ['ts', 'tsx', 'mts', 'cts'],
  java: ['java'],
  cpp: ['cpp', 'cc', 'cxx', 'hpp', 'hh'],
  c: ['c', 'h'],
  go: ['go'],
  rust: ['rs'],
  php: ['php'],
  ruby: ['rb'],
  csharp: ['cs'],
  swift: ['swift'],
  kotlin: ['kt', 'kts'],
};

// Files and folders to ignore during import
const DEFAULT_IGNORE_PATTERNS = [
  // Dependencies
  'node_modules',
  '__pycache__',
  'venv',
  'env',
  '.venv',
  'vendor',
  'packages',
  
  // Build output
  'dist',
  'build',
  'out',
  'target',
  '.next',
  '.nuxt',
  '.output',
  
  // Lock files
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'poetry.lock',
  'Cargo.lock',
  'Gemfile.lock',
  'composer.lock',
  
  // Minified files
  '.min.js',
  '.min.css',
  '-min.js',
  '-min.css',
  '.bundle.js',
  
  // Images and media
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp', '.bmp',
  '.mp3', '.mp4', '.avi', '.mov', '.webm', '.wav', '.ogg',
  
  // Fonts
  '.ttf', '.otf', '.woff', '.woff2', '.eot',
  
  // Other binary/generated
  '.pdf', '.zip', '.tar', '.gz', '.rar', '.7z',
  '.exe', '.dll', '.so', '.dylib', '.class', '.pyc', '.o', '.a',
  '.db', '.sqlite', '.sqlite3',
  '.map', // Source maps
  
  // IDE/Editor
  '.vscode',
  '.idea',
  '.vs',
  '.settings',
  
  // Git
  '.git',
  
  // Misc
  '.DS_Store',
  'Thumbs.db',
  '.env',
  '.env.local',
  'coverage',
  '.coverage',
  '.pytest_cache',
  '.tox',
];

const binaryExtensions = new Set<string>(BINARY_FILE_EXTENSIONS);

function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

function shouldIgnorePath(path: string): boolean {
  const lowerPath = path.toLowerCase();
  return DEFAULT_IGNORE_PATTERNS.some(pattern => {
    // Check if path contains the pattern
    if (pattern.startsWith('.')) {
      // Extension or file pattern
      return lowerPath.endsWith(pattern) || lowerPath.includes(`/${pattern}`);
    }
    // Folder name
    const segments = path.split('/');
    return segments.some(seg => seg.toLowerCase() === pattern);
  });
}

function priorityScore(path: string): number {
  // Higher score = higher priority (will be imported first)
  const lowerPath = path.toLowerCase();
  
  // Source folders get highest priority
  if (lowerPath.startsWith('src/')) return 1000;
  if (lowerPath.startsWith('lib/')) return 900;
  if (lowerPath.startsWith('app/')) return 800;
  if (lowerPath.startsWith('components/')) return 700;
  if (lowerPath.startsWith('utils/') || lowerPath.startsWith('helpers/')) return 600;
  
  // Root-level source files
  if (!path.includes('/')) return 500;
  
  // Test/docs are lower priority
  if (lowerPath.includes('test') || lowerPath.includes('spec')) return 200;
  if (lowerPath.includes('docs') || lowerPath.includes('documentation')) return 100;
  
  // Config files lowest
  if (lowerPath.includes('config') || lowerPath.startsWith('.')) return 50;
  
  return 400; // Default
}

export function selectImportableEntries(
  entries: GithubTreeEntry[],
  options?: { maxFiles?: number; maxFileBytes?: number; subfolder?: string }
): { selected: GithubTreeEntry[]; skipped: SkippedFile[] } {
  const maxFiles = options?.maxFiles ?? GITHUB_IMPORT_MAX_FILES;
  const maxFileBytes = options?.maxFileBytes ?? GITHUB_IMPORT_MAX_FILE_BYTES;
  const subfolder = options?.subfolder;
  
  const skipped: SkippedFile[] = [];
  
  let candidates = entries.filter((entry) => entry.type === 'blob');
  
  // Filter by subfolder if specified
  if (subfolder) {
    const prefix = subfolder.endsWith('/') ? subfolder : `${subfolder}/`;
    candidates = candidates.filter(entry => entry.path.startsWith(prefix));
  }
  
  const selected: GithubTreeEntry[] = [];
  
  for (const entry of candidates) {
    // Check ignored patterns
    if (shouldIgnorePath(entry.path)) {
      skipped.push({ path: entry.path, reason: 'ignored', size: entry.size });
      continue;
    }
    
    // Check binary extensions
    if (binaryExtensions.has(extensionOf(entry.path))) {
      skipped.push({ path: entry.path, reason: 'binary', size: entry.size });
      continue;
    }
    
    // Check file size
    if ((entry.size ?? 0) > maxFileBytes) {
      skipped.push({ path: entry.path, reason: 'too-large', size: entry.size });
      continue;
    }
    
    // Check path validity
    if (!projectFilePathSchema.safeParse(entry.path).success) {
      skipped.push({ path: entry.path, reason: 'invalid-path', size: entry.size });
      continue;
    }
    
    selected.push(entry);
  }
  
  // Sort by priority (source folders first), then alphabetically
  selected.sort((a, b) => {
    const priorityDiff = priorityScore(b.path) - priorityScore(a.path);
    if (priorityDiff !== 0) return priorityDiff;
    return a.path.localeCompare(b.path);
  });
  
  // Take only the top maxFiles
  if (selected.length > maxFiles) {
    const extra = selected.splice(maxFiles);
    skipped.push(...extra.map(e => ({ path: e.path, reason: 'ignored' as const, size: e.size })));
  }
  
  return { selected, skipped };
}

export function isProbablyText(bytes: Buffer): boolean {
  // Check for null bytes (binary indicator)
  if (bytes.includes(0)) return false;
  
  // Check if most bytes are printable ASCII or valid UTF-8
  let printable = 0;
  for (let i = 0; i < Math.min(bytes.length, 1000); i++) {
    const byte = bytes[i];
    if (byte !== undefined && ((byte >= 32 && byte <= 126) || byte === 9 || byte === 10 || byte === 13 || byte >= 128)) {
      printable++;
    }
  }
  
  return printable / Math.min(bytes.length, 1000) > 0.9;
}

export function chooseEntryPoint(paths: string[], language: SupportedLanguage): string {
  const preferred = ENTRY_POINT_BY_LANGUAGE[language];
  const atRoot = paths.find((path) => path === preferred);
  if (atRoot) return atRoot;

  const byName = paths.find((path) => path.endsWith(`/${preferred}`));
  if (byName) return byName;

  const extensions = EXTENSION_BY_LANGUAGE[language];
  
  // Try to find index or main files first
  const mainFiles = ['index', 'main', 'app', 'server'];
  for (const mainFile of mainFiles) {
    const found = paths.find((path) => {
      const name = path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '');
      return name.toLowerCase() === mainFile && extensions.includes(extensionOf(path));
    });
    if (found) return found;
  }
  
  // Fall back to any file with the right extension
  const byExtension = paths.find((path) => extensions.includes(extensionOf(path)));
  return byExtension ?? paths[0] ?? '';
}

export function buildProjectFromFiles(
  files: ImportedFile[],
  language: SupportedLanguage,
): ProjectDocument {
  if (files.length === 0) {
    throw new ValidationError('That repository has no importable text files');
  }

  const totalBytes = files.reduce((sum, file) => sum + Buffer.byteLength(file.content, 'utf8'), 0);
  if (totalBytes > GITHUB_IMPORT_MAX_TOTAL_BYTES) {
    throw new ValidationError(
      `That repository exceeds the ${Math.round(GITHUB_IMPORT_MAX_TOTAL_BYTES / 1024)} KB import limit`,
    );
  }

  const paths = files.map((file) => file.path).sort((a, b) => a.localeCompare(b));
  return {
    version: PROJECT_DOCUMENT_VERSION,
    entryPoint: chooseEntryPoint(paths, language),
    files: Object.fromEntries(files.map((file) => [file.path, { content: file.content }])),
  };
}

export function buildImportPreview(
  selected: GithubTreeEntry[],
  skipped: SkippedFile[],
  language: SupportedLanguage,
): ImportPreview {
  const totalBytes = selected.reduce((sum, entry) => sum + (entry.size ?? 0), 0);
  const paths = selected.map(e => e.path);
  
  return {
    willImport: selected.map(e => ({ path: e.path, size: e.size ?? 0 })),
    willSkip: skipped,
    totalFiles: selected.length,
    totalBytes,
    entryPoint: chooseEntryPoint(paths, language),
  };
}
