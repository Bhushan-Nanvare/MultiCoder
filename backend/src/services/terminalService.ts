import * as pty from 'node-pty';
import { EventEmitter } from 'events';
import type { TerminalFileSyncService } from './terminalFileSync.js';

interface TerminalSession {
  ptyProcess: pty.IPty;
  roomId: string;
  userId: string;
  workspaceDir: string;
  createdAt: Date;
  lastActivity: Date;
  timeoutHandle?: NodeJS.Timeout;
}

const SESSION_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes of inactivity

/**
 * Terminal Service - Manages PTY sessions for users
 * Each user in each room gets their own terminal session
 */
export class TerminalService extends EventEmitter {
  private sessions: Map<string, TerminalSession> = new Map();
  private fileSyncService: TerminalFileSyncService | null = null;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    // Start periodic cleanup check every 2 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupInactiveSessions();
    }, 2 * 60 * 1000);
  }

  /**
   * Set file sync service (optional, for workspace mounting)
   */
  setFileSyncService(service: TerminalFileSyncService): void {
    this.fileSyncService = service;
  }

  /**
   * Create a new terminal session for a user in a room
   */
  async createSession(roomId: string, userId: string): Promise<string> {
    const sessionId = `${roomId}:${userId}`;

    // If session already exists, refresh timeout and return it
    if (this.sessions.has(sessionId)) {
      this.refreshSessionTimeout(sessionId);
      console.log(`Reusing existing terminal session: ${sessionId}`);
      return sessionId;
    }

    // Create workspace directory and sync files
    let workspaceDir = process.cwd(); // Default to backend directory
    if (this.fileSyncService) {
      try {
        workspaceDir = await this.fileSyncService.createWorkspace(sessionId, roomId);
      } catch (err) {
        console.error('Failed to create workspace, using default directory:', err);
      }
    }

    // Determine shell based on platform
    const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash';
    
    // Create PTY process
    const ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-color',
      cols: 100,
      rows: 30,
      cwd: workspaceDir, // Start in workspace directory!
      env: process.env as { [key: string]: string },
    });

    // Store session
    const now = new Date();
    this.sessions.set(sessionId, {
      ptyProcess,
      roomId,
      userId,
      workspaceDir,
      createdAt: now,
      lastActivity: now,
    });

    // Set up automatic timeout
    this.refreshSessionTimeout(sessionId);

    // Forward PTY output to service event emitters
    ptyProcess.onData((data) => {
      this.emit('data', sessionId, data);
      this.refreshSessionTimeout(sessionId); // Reset timeout on activity
    });

    ptyProcess.onExit(({ exitCode, signal }) => {
      console.log(`Terminal session ${sessionId} exited: code=${exitCode}, signal=${signal}`);
      this.destroySession(sessionId);
    });

    console.log(`Created terminal session: ${sessionId} (shell: ${shell}, workspace: ${workspaceDir})`);
    return sessionId;
  }

  /**
   * Refresh the inactivity timeout for a session
   */
  private refreshSessionTimeout(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    // Clear existing timeout
    if (session.timeoutHandle) {
      clearTimeout(session.timeoutHandle);
    }

    // Update last activity
    session.lastActivity = new Date();

    // Set new timeout
    session.timeoutHandle = setTimeout(() => {
      console.log(`Terminal session ${sessionId} timed out due to inactivity`);
      this.destroySession(sessionId);
    }, SESSION_TIMEOUT_MS);
  }

  /**
   * Cleanup sessions that have been inactive for too long
   */
  private cleanupInactiveSessions(): void {
    const now = Date.now();
    for (const [sessionId, session] of this.sessions.entries()) {
      const inactiveMs = now - session.lastActivity.getTime();
      if (inactiveMs > SESSION_TIMEOUT_MS) {
        console.log(`Cleaning up inactive terminal session: ${sessionId} (inactive for ${Math.round(inactiveMs / 1000)}s)`);
        this.destroySession(sessionId);
      }
    }
  }

  /**
   * Write data (user input) to a terminal session
   */
  writeToSession(sessionId: string, data: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      console.error(`Session ${sessionId} not found`);
      return false;
    }

    session.ptyProcess.write(data);
    this.refreshSessionTimeout(sessionId); // Reset timeout on user input
    return true;
  }

  /**
   * Resize terminal
   */
  resizeSession(sessionId: string, cols: number, rows: number): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    session.ptyProcess.resize(cols, rows);
    return true;
  }

  /**
   * Destroy a terminal session
   */
  async destroySession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Clear timeout
    if (session.timeoutHandle) {
      clearTimeout(session.timeoutHandle);
    }

    try {
      session.ptyProcess.kill();
    } catch (err) {
      console.error(`Error killing PTY for ${sessionId}:`, err);
    }

    // Cleanup workspace
    if (this.fileSyncService) {
      await this.fileSyncService.destroyWorkspace(sessionId);
    }

    this.sessions.delete(sessionId);
    console.log(`Destroyed terminal session: ${sessionId}`);
    return true;
  }

  /**
   * Get session info
   */
  getSession(sessionId: string): TerminalSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Cleanup all sessions
   */
  async cleanup(): Promise<void> {
    console.log(`Cleaning up ${this.sessions.size} terminal sessions`);
    
    // Stop cleanup interval
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    const promises = Array.from(this.sessions.keys()).map((sessionId) =>
      this.destroySession(sessionId),
    );
    await Promise.all(promises);
  }

  /**
   * Get active session count
   */
  getSessionCount(): number {
    return this.sessions.size;
  }
}
