import Docker from 'dockerode';
import * as pty from 'node-pty';
import { EventEmitter } from 'events';
import { logger } from '@/utils/logger.js';

interface DockerTerminalSession {
  containerId: string;
  ptyProcess: pty.IPty;
  roomId: string;
  userId: string;
  createdAt: Date;
}

/**
 * Docker Terminal Service - Manages containerized PTY sessions
 * Each user in each room gets their own isolated Docker container
 */
export class DockerTerminalService extends EventEmitter {
  private docker: Docker;
  private sessions: Map<string, DockerTerminalSession> = new Map();
  private readonly IMAGE_NAME = 'multicoder-terminal:latest';

  constructor() {
    super();
    this.docker = new Docker();
  }

  /**
   * Create a new containerized terminal session
   */
  async createSession(roomId: string, userId: string): Promise<string> {
    const sessionId = `${roomId}:${userId}`;

    // If session already exists, return it
    if (this.sessions.has(sessionId)) {
      logger.info({ sessionId }, 'Reusing existing terminal session');
      return sessionId;
    }

    try {
      // Create and start container
      logger.info({ sessionId }, 'Creating Docker container for terminal');
      
      const container = await this.docker.createContainer({
        Image: this.IMAGE_NAME,
        Cmd: ['/bin/bash'],
        Tty: true,
        OpenStdin: true,
        AttachStdin: true,
        AttachStdout: true,
        AttachStderr: true,
        WorkingDir: '/workspace',
        User: 'coder', // Run as non-root user
        // Resource limits for safety
        HostConfig: {
          Memory: 512 * 1024 * 1024, // 512 MB
          MemorySwap: 512 * 1024 * 1024, // No swap
          CpuQuota: 50000, // 50% of one CPU
          NetworkMode: 'none', // No network access for now
          ReadonlyRootfs: false, // Allow writes to container
        },
      });

      await container.start();
      const containerId = container.id;

      logger.info({ sessionId, containerId }, 'Container started');

      // Execute bash in the container using docker exec
      const exec = await container.exec({
        Cmd: ['/bin/bash'],
        AttachStdin: true,
        AttachStdout: true,
        AttachStderr: true,
        Tty: true,
        User: 'coder',
        WorkingDir: '/workspace',
      });

      const stream = await exec.start({ Tty: true, stdin: true });

      // Wrap the Docker stream as a PTY-like interface
      const ptyLike = this.createPtyWrapper(stream, sessionId, exec);

      // Store session
      this.sessions.set(sessionId, {
        containerId,
        ptyProcess: ptyLike,
        roomId,
        userId,
        createdAt: new Date(),
      });

      logger.info({ sessionId, containerId }, 'Terminal session created');
      return sessionId;
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to create Docker terminal session');
      throw new Error('Failed to create terminal session');
    }
  }

  /**
   * Create a PTY-like wrapper around Docker exec stream
   */
  private createPtyWrapper(stream: NodeJS.ReadWriteStream, sessionId: string, exec: any): any {
    const wrapper = {
      write: (data: string) => {
        stream.write(data);
      },
      resize: (cols: number, rows: number) => {
        // Docker exec resize
        exec.resize({ h: rows, w: cols }).catch((err: Error) => {
          logger.warn({ err, sessionId }, 'Failed to resize terminal');
        });
      },
      kill: () => {
        stream.end();
      },
      onData: (callback: (data: string) => void) => {
        stream.on('data', (chunk) => {
          callback(chunk.toString());
        });
        return {
          dispose: () => {
            stream.removeAllListeners('data');
          },
        };
      },
      onExit: (callback: (exitCode: { exitCode: number; signal?: number }) => void) => {
        stream.on('end', () => {
          callback({ exitCode: 0 });
        });
        return {
          dispose: () => {
            stream.removeAllListeners('end');
          },
        };
      },
    };

    // Forward data to event emitter
    stream.on('data', (chunk) => {
      this.emit('data', sessionId, chunk.toString());
    });

    stream.on('end', () => {
      logger.info({ sessionId }, 'Docker exec stream ended');
      this.destroySession(sessionId);
    });

    return wrapper;
  }

  /**
   * Write data to terminal session
   */
  writeToSession(sessionId: string, data: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      logger.error({ sessionId }, 'Session not found');
      return false;
    }

    session.ptyProcess.write(data);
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
   * Destroy terminal session and container
   */
  async destroySession(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    try {
      // Kill PTY
      session.ptyProcess.kill();

      // Stop and remove container
      const container = this.docker.getContainer(session.containerId);
      await container.stop({ t: 2 }); // 2 second timeout
      await container.remove();

      this.sessions.delete(sessionId);
      logger.info({ sessionId, containerId: session.containerId }, 'Terminal session destroyed');
      return true;
    } catch (err) {
      logger.error({ err, sessionId }, 'Error destroying terminal session');
      return false;
    }
  }

  /**
   * Cleanup all sessions
   */
  async cleanup(): Promise<void> {
    logger.info(`Cleaning up ${this.sessions.size} Docker terminal sessions`);
    const promises = Array.from(this.sessions.keys()).map((sessionId) =>
      this.destroySession(sessionId),
    );
    await Promise.all(promises);
  }

  /**
   * Get session count
   */
  getSessionCount(): number {
    return this.sessions.size;
  }
}

// Singleton instance
export const dockerTerminalService = new DockerTerminalService();
