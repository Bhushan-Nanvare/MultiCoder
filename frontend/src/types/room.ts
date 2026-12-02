export type SupportedLanguage =
  | 'javascript'
  | 'python'
  | 'typescript'
  | 'java'
  | 'cpp'
  | 'c'
  | 'go'
  | 'rust'
  | 'php'
  | 'ruby'
  | 'csharp'
  | 'swift'
  | 'kotlin';

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  'javascript',
  'python',
  'typescript',
  'java',
  'cpp',
  'c',
  'go',
  'rust',
  'php',
  'ruby',
  'csharp',
  'swift',
  'kotlin',
];

/** Plan B v2 — multi-file project document (Stage 1+). */
export interface ProjectFile {
  content: string;
  language?: SupportedLanguage;
}

export interface LastRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  signal: string | null;
  compileStderr: string | null;
  language: string;
  triggeredBy: string | null;
  triggeredByUsername: string | null;
  at: string;
}

export interface ProjectMeta {
  lastRun?: LastRunResult;
}

export interface ProjectDocument {
  version: 2;
  entryPoint: string;
  files: Record<string, ProjectFile>;
  meta?: ProjectMeta;
}

/**
 * Legacy single-file ShareDB document. Detected when `version` is absent and
 * root `content` is a string.
 */
export interface LegacyRoomDocument {
  content: string;
  language: SupportedLanguage;
}

export interface RoomGithubLink {
  repo: string;
  branch: string;
  headSha: string;
  syncedAt: string;
}

export interface Room {
  id: string;
  name: string;
  language: SupportedLanguage;
  visibility: RoomVisibility;
  mode: RoomMode;
  ownerId?: string | null;
  github: RoomGithubLink | null;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  isOwner: boolean;
  isEditor?: boolean;
  canDelete?: boolean;
  /** The server decides these from the room mode and the caller's role. */
  canUseAiReview: boolean;
  canUsePlagiarism: boolean;
}

export const ROOM_VISIBILITIES = ['private', 'link-edit', 'link-view'] as const;
export type RoomVisibility = (typeof ROOM_VISIBILITIES)[number];

/**
 * `collaborate` is a team project: AI review helps everyone, no plagiarism check.
 * `assessment` is someone being judged: both tools belong to the room owner.
 * Fixed when the room is created.
 */
export const ROOM_MODES = ['collaborate', 'assessment'] as const;
export type RoomMode = (typeof ROOM_MODES)[number];

/**
 * @deprecated Replaced by ProjectDocument after Stage 1 migration.
 */
export interface RoomDocument {
  content: string;
  language: SupportedLanguage;
}

/** Default entry file path when a room is created, keyed by room language. */
export const ENTRY_POINT_BY_LANGUAGE: Record<SupportedLanguage, string> = {
  javascript: 'main.js',
  python: 'main.py',
  typescript: 'main.ts',
  java: 'Main.java',
  cpp: 'main.cpp',
  c: 'main.c',
  go: 'main.go',
  rust: 'main.rs',
  php: 'main.php',
  ruby: 'main.rb',
  csharp: 'Program.cs',
  swift: 'main.swift',
  kotlin: 'Main.kt',
};

export const PROJECT_DOCUMENT_VERSION = 2 as const;

export const PROJECT_TEMPLATE_IDS = [
  'javascript-starter',
  'python-starter',
  'node-two-file',
  'cpp-starter',
] as const;

export type ProjectTemplateId = (typeof PROJECT_TEMPLATE_IDS)[number];

export interface ProjectTemplateSummary {
  id: ProjectTemplateId;
  name: string;
  description: string;
  language: SupportedLanguage;
  entryPoint: string;
  fileCount: number;
}
export interface RoomMember {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}
export const MAX_FILES_PER_ROOM = 200;
export const MAX_FILE_BYTES = 128 * 1024;
export const MAX_PROJECT_PATH_LENGTH = 256;
