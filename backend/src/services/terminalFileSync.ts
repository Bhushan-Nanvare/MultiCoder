import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { watch, type FSWatcher } from 'chokidar';
import { logger } from '@/utils/logger.js';
import type { RealtimeDocumentService } from '@/realtime/documentService.js';

interface FileSyncSession {
  sessionId: string;
  roomId: string;
  workspaceDir: string;
  watcher: FSWatcher | null;
}

/**
 * Terminal File Sync Service
 * Syncs room files to/from terminal workspace directory
 */
export class TerminalFileSyncService {
  private sessions: Map<string, FileSyncSession> = new Map();
  private readonly WORKSPACE_BASE = path.join(process.cwd(), '.terminal-workspaces');

  constructor(private documentService: RealtimeDocumentService) {}

  /**
   * Create workspace directory and sync room files into it
   */
  async createWorkspace(sessionId: string, roomId: string): Promise<string> {
    const workspaceDir = path.join(this.WORKSPACE_BASE, sessionId.replace(':', '_'));

    try {
      // Create workspace directory
      await fs.mkdir(workspaceDir, { recursive: true });
      logger.info({ sessionId, workspaceDir }, 'Created terminal workspace directory');

      // Get room document
      const projectData = await this.documentService.readDocument(roomId);
      if (!projectData || !projectData.files) {
        logger.warn({ roomId }, 'Room has no files');
      } else {
        // Write all room files to workspace
        const files = projectData.files as Record<string, { content: string }>;
        for (const [filePath, fileData] of Object.entries(files)) {
          await this.writeFile(workspaceDir, filePath, fileData.content);
        }
        logger.info({ sessionId, fileCount: Object.keys(files).length }, 'Synced room files to workspace');
      }

      // Start watching for changes (TODO: implement two-way sync)
      // const watcher = this.startWatching(workspaceDir, roomId);

      this.sessions.set(sessionId, {
        sessionId,
        roomId,
        workspaceDir,
        watcher: null, // Disabled for now
      });

      return workspaceDir;
    } catch (err) {
      logger.error({ err, sessionId, roomId }, 'Failed to create workspace');
      throw err;
    }
  }

  /**
   * Write a single file to workspace, creating directories as needed
   */
  private async writeFile(workspaceDir: string, filePath: string, content: string): Promise<void> {
    const fullPath = path.join(workspaceDir, filePath);
    const dir = path.dirname(fullPath);

    // Create parent directories
    await fs.mkdir(dir, { recursive: true });

    // Write file
    await fs.writeFile(fullPath, content, 'utf-8');
  }

  /**
   * Watch workspace for file changes and sync back to ShareDB
   * (Disabled for now - two-way sync is complex)
   */
  private startWatching(workspaceDir: string, roomId: string): FSWatcher {
    const watcher = watch(workspaceDir, {
      ignored: /(^|[\/\\])\../, // Ignore dotfiles
      persistent: true,
      ignoreInitial: true,
    });

    watcher.on('change', async (filePath) => {
      logger.info({ filePath, roomId }, 'File changed in terminal workspace');
      // TODO: Read file and update ShareDB document
    });

    watcher.on('add', async (filePath) => {
      logger.info({ filePath, roomId }, 'File added in terminal workspace');
      // TODO: Add file to ShareDB document
    });

    watcher.on('unlink', async (filePath) => {
      logger.info({ filePath, roomId }, 'File deleted in terminal workspace');
      // TODO: Remove file from ShareDB document
    });

    return watcher;
  }

  /**
   * Cleanup workspace directory
   */
  async destroyWorkspace(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }

    try {
      // Stop watcher
      if (session.watcher) {
        await session.watcher.close();
      }

      // Delete workspace directory
      await fs.rm(session.workspaceDir, { recursive: true, force: true });
      logger.info({ sessionId, workspaceDir: session.workspaceDir }, 'Cleaned up terminal workspace');

      this.sessions.delete(sessionId);
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to cleanup workspace');
    }
  }

  /**
   * Get workspace directory for a session
   */
  getWorkspaceDir(sessionId: string): string | null {
    const session = this.sessions.get(sessionId);
    return session ? session.workspaceDir : null;
  }

  /**
   * Cleanup all workspaces
   */
  async cleanup(): Promise<void> {
    logger.info(`Cleaning up ${this.sessions.size} terminal workspaces`);
    const promises = Array.from(this.sessions.keys()).map((sessionId) =>
      this.destroyWorkspace(sessionId),
    );
    await Promise.all(promises);
  }
}
