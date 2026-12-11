import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { parse as parseCookies } from 'cookie';
import { WebSocketServer, type WebSocket } from 'ws';
import { verifySessionToken } from '@/auth/jwt.js';
import { config } from '@/config/index.js';
import { SESSION_COOKIE_NAME, TERMINAL_WS_PATH, WS_MAX_PAYLOAD_BYTES } from '@/constants/index.js';
import { logger } from '@/utils/logger.js';
import { handleTerminalConnection } from './terminalHandler.js';
import type { RoomService } from '@/rooms/roomService.js';
import type { TerminalService } from '@/services/terminalService.js';

interface AttachOptions {
  server: HttpServer;
  terminalService: TerminalService;
  roomService: RoomService;
}

function refuse(socket: { write: (chunk: string) => void; destroy: () => void }, status: string): void {
  socket.write(`HTTP/1.1 ${status}\r\n\r\n`);
  socket.destroy();
}

function extractSessionToken(request: IncomingMessage): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  const cookies = parseCookies(header);
  const token = cookies[SESSION_COOKIE_NAME];
  return typeof token === 'string' && token.length > 0 ? token : null;
}

function extractUserFromToken(token: string): { userId: string; username: string } | null {
  try {
    const payload = verifySessionToken(token);
    return { userId: payload.sub, username: payload.username };
  } catch (err) {
    logger.debug({ err }, 'Invalid session token for terminal connection');
    return null;
  }
}

function extractRoomIdFromUrl(url: string): string | null {
  // URL format: /terminal?roomId=abc123
  const match = url.match(/roomId=([^&]+)/);
  return match?.[1] ?? null;
}

/**
 * Attach WebSocket server for terminal connections
 * URL: /terminal?roomId=<roomId>
 * Requires authentication
 */
export function attachTerminalWebSocket({
  server,
  terminalService,
  roomService,
}: AttachOptions): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true, maxPayload: WS_MAX_PAYLOAD_BYTES });

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    const url = request.url ?? '';
    
    if (!url.startsWith(TERMINAL_WS_PATH)) {
      return; // Let other handlers process
    }

    // Check origin (CORS)
    const origin = request.headers.origin;
    if (origin && !config.corsOrigins.includes(origin)) {
      logger.warn({ origin }, 'Rejecting terminal WS upgrade: origin not allowed');
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    // Extract and verify session token
    const token = extractSessionToken(request);
    if (!token) {
      logger.warn('Rejecting terminal WS upgrade: no session cookie');
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const user = extractUserFromToken(token);
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    // Extract roomId from query params
    const roomId = extractRoomIdFromUrl(url);
    if (!roomId) {
      logger.warn('Rejecting terminal WS upgrade: no roomId');
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    // A shell can rewrite the room's files, so read-only visitors are refused.
    roomService
      .userCanEdit(roomId, user.userId)
      .then((allowed) => {
        if (!allowed) {
          logger.warn({ userId: user.userId, roomId }, 'Rejecting terminal WS upgrade: no room access');
          refuse(socket, '403 Forbidden');
          return;
        }
        wss.handleUpgrade(request, socket, head, (ws) => {
          (request as IncomingMessage & { terminalContext: { userId: string; username: string; roomId: string } })
            .terminalContext = { ...user, roomId };
          wss.emit('connection', ws, request);
        });
      })
      .catch((err) => {
        logger.error({ err, roomId }, 'Terminal WS access check failed');
        refuse(socket, '500 Internal Server Error');
      });
  });

  wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
    const context = (request as IncomingMessage & { terminalContext?: { userId: string; username: string; roomId: string } })
      .terminalContext;

    if (!context) {
      logger.error('Terminal WS connection without context');
      ws.close();
      return;
    }

    logger.info(
      { userId: context.userId, username: context.username, roomId: context.roomId },
      'Terminal client connected',
    );

    // Handle terminal connection
    handleTerminalConnection(ws, context.roomId, context.userId, terminalService);

    ws.on('close', () => {
      logger.info({ userId: context.userId, roomId: context.roomId }, 'Terminal client disconnected');
    });
  });

  return wss;
}
