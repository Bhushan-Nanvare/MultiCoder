/**
 * Runtime environments supported by MultiCoder
 * Maps to execution backend (Piston) runtimes
 */

export const RUNTIMES = [
  { id: 'javascript', name: 'Node.js', icon: '🟢', defaultFile: 'main.js', description: 'JavaScript runtime' },
  { id: 'python', name: 'Python', icon: '🐍', defaultFile: 'main.py', description: 'Python 3 interpreter' },
  { id: 'typescript', name: 'TypeScript', icon: '🔷', defaultFile: 'main.ts', description: 'TypeScript with Node.js' },
  { id: 'java', name: 'Java', icon: '☕', defaultFile: 'Main.java', description: 'Java JDK' },
  { id: 'cpp', name: 'C++', icon: '⚡', defaultFile: 'main.cpp', description: 'C++ compiler (g++)' },
  { id: 'c', name: 'C', icon: '⚙️', defaultFile: 'main.c', description: 'C compiler (gcc)' },
  { id: 'go', name: 'Go', icon: '🔵', defaultFile: 'main.go', description: 'Go compiler' },
  { id: 'rust', name: 'Rust', icon: '🦀', defaultFile: 'main.rs', description: 'Rust compiler' },
  { id: 'php', name: 'PHP', icon: '🐘', defaultFile: 'main.php', description: 'PHP interpreter' },
  { id: 'ruby', name: 'Ruby', icon: '💎', defaultFile: 'main.rb', description: 'Ruby interpreter' },
  { id: 'csharp', name: 'C#', icon: '💜', defaultFile: 'Program.cs', description: '.NET runtime' },
  { id: 'swift', name: 'Swift', icon: '🧡', defaultFile: 'main.swift', description: 'Swift compiler' },
  { id: 'kotlin', name: 'Kotlin', icon: '🟣', defaultFile: 'Main.kt', description: 'Kotlin JVM' },
] as const;

export type RuntimeId = typeof RUNTIMES[number]['id'];

export function getRuntimeById(id: string) {
  return RUNTIMES.find(r => r.id === id) || RUNTIMES[0];
}

export function getDefaultRuntime() {
  return RUNTIMES[0]; // Node.js
}
