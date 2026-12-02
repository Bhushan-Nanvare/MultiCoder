/**
 * Maps file extensions to Monaco editor language identifiers.
 * Falls back to 'plaintext' for unknown extensions.
 */

const EXTENSION_TO_MONACO_LANGUAGE: Record<string, string> = {
  // JavaScript / TypeScript
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  
  // Web
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  
  // JSON / Config
  json: 'json',
  jsonc: 'json',
  
  // Markdown
  md: 'markdown',
  markdown: 'markdown',
  
  // Python
  py: 'python',
  pyi: 'python',
  
  // Java
  java: 'java',
  
  // C / C++
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hxx: 'cpp',
  
  // C#
  cs: 'csharp',
  
  // Go
  go: 'go',
  
  // Rust
  rs: 'rust',
  
  // Ruby
  rb: 'ruby',
  
  // PHP
  php: 'php',
  
  // Shell
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  
  // SQL
  sql: 'sql',
  
  // XML
  xml: 'xml',
  svg: 'xml',
  
  // YAML
  yaml: 'yaml',
  yml: 'yaml',
  
  // TOML
  toml: 'ini',
  
  // Dockerfile
  dockerfile: 'dockerfile',
  
  // Makefile
  makefile: 'makefile',
  
  // GraphQL
  graphql: 'graphql',
  gql: 'graphql',
  
  // Vue
  vue: 'vue',
  
  // R
  r: 'r',
  
  // Lua
  lua: 'lua',
  
  // Perl
  pl: 'perl',
  pm: 'perl',
  
  // Swift
  swift: 'swift',
  
  // Kotlin
  kt: 'kotlin',
  kts: 'kotlin',
  
  // Scala
  scala: 'scala',
  
  // Dart
  dart: 'dart',
  
  // Elixir
  ex: 'elixir',
  exs: 'elixir',
  
  // Clojure
  clj: 'clojure',
  cljs: 'clojure',
  
  // F#
  fs: 'fsharp',
  fsx: 'fsharp',
  
  // Haskell
  hs: 'haskell',
  
  // Erlang
  erl: 'erlang',
  
  // Powershell
  ps1: 'powershell',
  psm1: 'powershell',
  
  // Batch
  bat: 'bat',
  cmd: 'bat',
  
  // Ini
  ini: 'ini',
  cfg: 'ini',
  conf: 'ini',
  
  // Plain text
  txt: 'plaintext',
  text: 'plaintext',
  log: 'plaintext',
};

/**
 * Special case filenames that override extension-based detection
 */
const FILENAME_TO_MONACO_LANGUAGE: Record<string, string> = {
  'dockerfile': 'dockerfile',
  'Dockerfile': 'dockerfile',
  'makefile': 'makefile',
  'Makefile': 'makefile',
  'CMakeLists.txt': 'cmake',
  '.gitignore': 'plaintext',
  '.dockerignore': 'plaintext',
  '.env': 'plaintext',
  '.env.example': 'plaintext',
  '.env.local': 'plaintext',
  'package.json': 'json',
  'tsconfig.json': 'json',
  'composer.json': 'json',
  'README.md': 'markdown',
  'LICENSE': 'plaintext',
  'CHANGELOG.md': 'markdown',
};

/**
 * Detects Monaco editor language from file path.
 * 
 * @param filePath - Full file path (e.g., "src/components/App.tsx")
 * @returns Monaco language identifier (e.g., "typescript")
 */
export function detectMonacoLanguage(filePath: string): string {
  // Extract filename
  const fileName = filePath.includes('/') 
    ? filePath.slice(filePath.lastIndexOf('/') + 1) 
    : filePath;
  
  // Check for special filenames first
  const lowerFileName = fileName.toLowerCase();
  if (FILENAME_TO_MONACO_LANGUAGE[fileName]) {
    return FILENAME_TO_MONACO_LANGUAGE[fileName];
  }
  if (FILENAME_TO_MONACO_LANGUAGE[lowerFileName]) {
    return FILENAME_TO_MONACO_LANGUAGE[lowerFileName];
  }
  
  // Extract extension
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot === -1 || lastDot === 0) {
    // No extension or hidden file
    return 'plaintext';
  }
  
  const extension = fileName.slice(lastDot + 1).toLowerCase();
  
  // Look up language by extension
  return EXTENSION_TO_MONACO_LANGUAGE[extension] || 'plaintext';
}

/**
 * Returns a human-readable language name for display.
 */
export function getLanguageDisplayName(monacoLanguage: string): string {
  const displayNames: Record<string, string> = {
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    python: 'Python',
    java: 'Java',
    cpp: 'C++',
    c: 'C',
    csharp: 'C#',
    go: 'Go',
    rust: 'Rust',
    ruby: 'Ruby',
    php: 'PHP',
    shell: 'Shell',
    sql: 'SQL',
    html: 'HTML',
    css: 'CSS',
    scss: 'SCSS',
    sass: 'Sass',
    less: 'Less',
    json: 'JSON',
    xml: 'XML',
    yaml: 'YAML',
    markdown: 'Markdown',
    plaintext: 'Plain Text',
    dockerfile: 'Dockerfile',
    makefile: 'Makefile',
    vue: 'Vue',
    graphql: 'GraphQL',
  };
  
  return displayNames[monacoLanguage] || monacoLanguage;
}
