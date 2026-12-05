export const ROOM_ID_LENGTH = 10;

export const SHAREDB_COLLECTION = 'rooms';

export const CHAT_COLLECTION = 'chat';

export const CHAT_DOCUMENT_VERSION = 1 as const;
export const CHAT_MAX_MESSAGE_LENGTH = 2_000;
export const CHAT_MAX_MESSAGES = 200;

export const SHAREDB_WS_PATH = '/sharedb';

export const TERMINAL_WS_PATH = '/terminal';

export const DEFAULT_ROOM_LANGUAGE = 'javascript';

export const SUPPORTED_LANGUAGES = [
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
] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** Default preserves today's invite-link editing behavior. */
export const ROOM_VISIBILITIES = ['private', 'link-edit', 'link-view'] as const;
export type RoomVisibility = (typeof ROOM_VISIBILITIES)[number];
export const DEFAULT_ROOM_VISIBILITY: RoomVisibility = 'link-edit';

/**
 * `collaborate` is a team project: AI review helps everyone, plagiarism is off.
 * `assessment` is someone being judged: both tools belong to the room owner.
 * Fixed when the room is created.
 */
export const ROOM_MODES = ['collaborate', 'assessment'] as const;
export type RoomMode = (typeof ROOM_MODES)[number];
export const DEFAULT_ROOM_MODE: RoomMode = 'collaborate';

export const HTTP_BODY_LIMIT = '256kb';

export const WS_HEARTBEAT_INTERVAL_MS = 30_000;

/** Largest single message a ShareDB client may send (a full-file paste is ~64 KB). */
export const WS_MAX_PAYLOAD_BYTES = 1024 * 1024;

/** Room presence channels are `${prefix}${roomId}` (see frontend realtime/shareDbPresence.ts). */
export const ROOM_PRESENCE_CHANNEL_PREFIX = 'room-presence:';

export const SESSION_COOKIE_NAME = 'multicoder_session';

export const OAUTH_STATE_COOKIE_NAME = 'multicoder_oauth_state';

// GitHub registers one callback URL, but it also accepts subdirectories of it,
// which is how the repository consent gets its own landing route.
export const GITHUB_CONNECT_CALLBACK_PATH = '/auth/github/callback/connect';
export const GITHUB_CONNECT_SCOPE = 'public_repo';
export const GITHUB_STATE_COOKIE_NAME = 'multicoder_github_state';
export const GITHUB_RETURN_COOKIE_NAME = 'multicoder_github_return';
export const GITHUB_API_BASE = 'https://api.github.com';
export const GITHUB_REQUEST_TIMEOUT_MS = 15_000;
export const GITHUB_REPO_PAGE_SIZE = 50;
export const GITHUB_IMPORT_MAX_TOTAL_BYTES = 2 * 1024 * 1024; // 2 MB (raised from 512 KB)
export const GITHUB_IMPORT_MAX_FILES = 200; // Raised from 50
export const GITHUB_IMPORT_MAX_FILE_BYTES = 128 * 1024; // 128 KB per file (raised from 64 KB)
export const GITHUB_COMMIT_MESSAGE_MAX_LENGTH = 1_000;
export const GIT_BLOB_FILE_MODE = '100644';
export const GITHUB_RATE_LIMIT_MAX = 20;
export const GITHUB_RATE_LIMIT_WINDOW_MS = 60 * 1000;

export const BINARY_FILE_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico', 'icns',
  'pdf', 'zip', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar', 'jar', 'war',
  'exe', 'dll', 'so', 'dylib', 'bin', 'class', 'pyc', 'o', 'a', 'wasm',
  'mp3', 'wav', 'ogg', 'mp4', 'mov', 'avi', 'webm',
  'ttf', 'otf', 'woff', 'woff2', 'eot',
  'db', 'sqlite', 'sqlite3', 'psd', 'ai', 'sketch',
] as const;

export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const SESSION_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// --- Code execution (Piston) ---
export const EXECUTION_RUN_TIMEOUT_MS = 5_000;
export const EXECUTION_COMPILE_TIMEOUT_MS = 10_000;
/** HTTP deadline for one Piston execute call: compile + run budgets plus queueing headroom. */
export const EXECUTION_REQUEST_TIMEOUT_MS =
  EXECUTION_COMPILE_TIMEOUT_MS + EXECUTION_RUN_TIMEOUT_MS + 10_000;
export const PISTON_RUNTIMES_TIMEOUT_MS = 10_000;
export const EXECUTION_MAX_CODE_BYTES = 128 * 1024; // 128 KB source (raised)
export const EXECUTION_MAX_STDIN_BYTES = 8 * 1024;
export const EXECUTION_MAX_PROJECT_BYTES = 512 * 1024; // 512 KB (raised from 256 KB)

// --- Rate limiting ---
export const EXECUTION_RATE_LIMIT_MAX = 10;
export const EXECUTION_RATE_LIMIT_WINDOW_MS = 60 * 1000;

// --- AI review ---
export const AI_REVIEW_RATE_LIMIT_MAX = 5;
export const AI_REVIEW_RATE_LIMIT_WINDOW_MS = 60 * 1000;
export const AI_REVIEW_MAX_CODE_BYTES = 32 * 1024;
export const AI_REVIEW_TIMEOUT_MS = 30_000;

// --- Snapshots / room history ---
export const SNAPSHOT_MAX_PER_ROOM = 50;
export const SNAPSHOT_MAX_CONTENT_BYTES = 512 * 1024; // 512 KB (raised from 256 KB)
export const SNAPSHOT_RATE_LIMIT_MAX = 30;
export const SNAPSHOT_RATE_LIMIT_WINDOW_MS = 60 * 1000;

// --- Plagiarism detection (winnowing) ---
export const PLAGIARISM_KGRAM_SIZE = 5;
export const PLAGIARISM_WINDOW_SIZE = 4;
export const PLAGIARISM_MAX_CODE_BYTES = 32 * 1024;
export const PLAGIARISM_MAX_MATCHES_RETURNED = 5;
export const PLAGIARISM_RATE_LIMIT_MAX = 20;
export const PLAGIARISM_RATE_LIMIT_WINDOW_MS = 60 * 1000;

// --- Multi-file project (Plan B) ---
export const PROJECT_DOCUMENT_VERSION = 2 as const;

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

/** Seeded into a new room so Run works without an empty-file error. */
export const STARTER_CONTENT_BY_LANGUAGE: Record<SupportedLanguage, string> = {
  javascript: "console.log('hello');\n",
  python: "print('hello')\n",
  typescript: "console.log('hello');\n",
  java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("hello");\n  }\n}\n',
  cpp: '#include <iostream>\n\nint main() {\n  std::cout << "hello\\n";\n  return 0;\n}\n',
  c: '#include <stdio.h>\n\nint main(void) {\n  printf("hello\\n");\n  return 0;\n}\n',
  go: 'package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("hello")\n}\n',
  rust: 'fn main() {\n  println!("hello");\n}\n',
  php: "<?php\necho \"hello\\n\";\n",
  ruby: "puts 'hello'\n",
  csharp: 'using System;\n\nclass Program {\n  static void Main() {\n    Console.WriteLine("hello");\n  }\n}\n',
  swift: 'print("hello")\n',
  kotlin: 'fun main() {\n  println("hello")\n}\n',
};

export const MAX_FILES_PER_ROOM = 200; // Raised from 50
export const MAX_FILE_BYTES = 128 * 1024; // 128 KB per file (raised from 64 KB)
export const MAX_PROJECT_PATH_LENGTH = 256;
/** Cap on the shared `meta` object (last run output etc.) in a room document. */
export const MAX_PROJECT_META_BYTES = 256 * 1024;
