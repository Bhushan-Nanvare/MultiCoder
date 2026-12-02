/**
 * File type icon mapping for the file tree.
 * Returns emoji/unicode icons based on file extension or name.
 */

const EXTENSION_ICONS: Record<string, string> = {
  // JavaScript/TypeScript
  js: '📜',
  jsx: '⚛️',
  ts: '📘',
  tsx: '⚛️',
  mjs: '📜',
  cjs: '📜',

  // Web
  html: '🌐',
  htm: '🌐',
  css: '🎨',
  scss: '🎨',
  sass: '🎨',
  less: '🎨',

  // Python
  py: '🐍',
  pyc: '🐍',
  pyw: '🐍',
  pyx: '🐍',

  // Java
  java: '☕',
  class: '☕',
  jar: '☕',

  // C/C++
  c: '🔧',
  cpp: '🔧',
  cc: '🔧',
  cxx: '🔧',
  h: '🔧',
  hpp: '🔧',

  // Other languages
  go: '🐹',
  rs: '🦀',
  rb: '💎',
  php: '🐘',
  swift: '🕊️',
  kt: '🟣',
  scala: '🔴',
  r: '📊',

  // Data
  json: '📋',
  xml: '📋',
  yaml: '📋',
  yml: '📋',
  toml: '📋',
  csv: '📊',
  sql: '🗄️',

  // Docs
  md: '📝',
  txt: '📄',
  pdf: '📕',
  doc: '📘',
  docx: '📘',

  // Config
  env: '⚙️',
  config: '⚙️',
  conf: '⚙️',
  ini: '⚙️',
  gitignore: '🙈',
  dockerignore: '🙈',

  // Images
  png: '🖼️',
  jpg: '🖼️',
  jpeg: '🖼️',
  gif: '🖼️',
  svg: '🖼️',
  ico: '🖼️',
  webp: '🖼️',

  // Archives
  zip: '📦',
  tar: '📦',
  gz: '📦',
  rar: '📦',

  // Shell
  sh: '🔨',
  bash: '🔨',
  zsh: '🔨',
  fish: '🔨',

  // Build
  lock: '🔒',
  
  // Docker
  dockerfile: '🐳',
};

const FILENAME_ICONS: Record<string, string> = {
  'package.json': '📦',
  'package-lock.json': '🔒',
  'tsconfig.json': '📘',
  'webpack.config.js': '📦',
  'vite.config.js': '⚡',
  'vite.config.ts': '⚡',
  'readme.md': '📖',
  'license': '📜',
  'license.md': '📜',
  'dockerfile': '🐳',
  'docker-compose.yml': '🐳',
  'makefile': '🔨',
  '.gitignore': '🙈',
  '.env': '🔐',
  '.env.example': '⚙️',
  '.gitkeep': '📌',
  'cargo.toml': '🦀',
  'go.mod': '🐹',
  'go.sum': '🐹',
  'requirements.txt': '🐍',
  'gemfile': '💎',
  'build.gradle': '☕',
  'pom.xml': '☕',
};

/**
 * Returns an icon for a file based on its name and extension.
 */
export function getFileIcon(fileName: string): string {
  const lowerName = fileName.toLowerCase();

  // Check exact filename matches first
  if (FILENAME_ICONS[lowerName]) {
    return FILENAME_ICONS[lowerName];
  }

  // Check extension
  const lastDot = fileName.lastIndexOf('.');
  if (lastDot !== -1) {
    const ext = fileName.slice(lastDot + 1).toLowerCase();
    if (EXTENSION_ICONS[ext]) {
      return EXTENSION_ICONS[ext];
    }
  }

  // Default file icon
  return '📄';
}

/**
 * Returns an icon for a folder (collapsed or expanded).
 */
export function getFolderIcon(isExpanded: boolean): string {
  return isExpanded ? '📂' : '📁';
}
