import type { WebSocket } from 'ws';
import type { TerminalService } from '../services/terminalService.js';
// import { dockerTerminalService } from '../services/dockerTerminalService.js';

interface TerminalMessage {
  type: 'init' | 'input' | 'resize';
  roomId?: string;
  userId?: string;
  data?: string;
  cols?: number;
  rows?: number;
}

/**
 * Handle WebSocket connection for terminal
 * Using basic PTY for now (Docker commented out due to Windows compatibility)
 */
export function handleTerminalConnection(
  ws: WebSocket,
  roomId: string,
  userId: string,
  terminalService: TerminalService,
): void {
  console.log(`Terminal WebSocket connected: room=${roomId}, user=${userId}`);

  let sessionId: string | null = null;

  // Handle incoming messages from client
  ws.on('message', (message: Buffer) => {
    try {
      const msg: TerminalMessage = JSON.parse(message.toString());

      switch (msg.type) {
        case 'init': {
          // Using basic PTY (not Docker) for Windows compatibility
          terminalService.createSession(roomId, userId).then((sessionIdResult) => {
            sessionId = sessionIdResult;

            // Send initial connection success
            ws.send(JSON.stringify({
              type: 'connected',
              sessionId,
            }));

            // Listen for PTY output and send to client
            const handleData = (sid: string, data: string) => {
              if (sid === sessionId && ws.readyState === ws.OPEN) {
                ws.send(JSON.stringify({
                  type: 'output',
                  data,
                }));
              }
            };

            terminalService.on('data', handleData);

            // Cleanup listener when connection closes
            ws.on('close', () => {
              terminalService.off('data', handleData);
            });
          }).catch((err) => {
            console.error('Failed to create terminal session:', err);
            ws.send(JSON.stringify({
              type: 'error',
              message: 'Failed to create terminal session',
            }));
          });

          break;
        }

        case 'input': {
          // User typed something, send to PTY
          if (sessionId && msg.data) {
            terminalService.writeToSession(sessionId, msg.data);
          }
          break;
        }

        case 'resize': {
          // Terminal window resized
          if (sessionId && msg.cols && msg.rows) {
            terminalService.resizeSession(sessionId, msg.cols, msg.rows);
          }
          break;
        }

        default:
          console.warn('Unknown terminal message type:', msg);
      }
    } catch (err) {
      console.error('Error handling terminal message:', err);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Failed to process terminal message',
      }));
    }
  });

  // Handle disconnection
  ws.on('close', () => {
    console.log(`Terminal WebSocket closed: room=${roomId}, user=${userId}`);
    if (sessionId) {
      // Keep session alive for reconnection (destroy after timeout if needed)
      // For now, we'll keep it alive
      // terminalService.destroySession(sessionId);
    }
  });

  // Handle errors
  ws.on('error', (err) => {
    console.error('Terminal WebSocket error:', err);
  });
}
