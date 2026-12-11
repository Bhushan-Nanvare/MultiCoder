import cookieParser from 'cookie-parser';
import express, { type Express, type RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import type { AuthService } from '@/auth/authService.js';
import {
  EXECUTION_RATE_LIMIT_MAX,
  EXECUTION_RATE_LIMIT_WINDOW_MS,
  GITHUB_CONNECT_CALLBACK_PATH,
  GITHUB_RATE_LIMIT_MAX,
  GITHUB_RATE_LIMIT_WINDOW_MS,
  HTTP_BODY_LIMIT,
  SNAPSHOT_RATE_LIMIT_MAX,
  SNAPSHOT_RATE_LIMIT_WINDOW_MS,
} from '@/constants/index.js';
import type { ExecutionService } from '@/execution/executionService.js';
import type { GithubService } from '@/github/githubService.js';
import { buildAuthRouter } from '@/http/routes/auth.js';
import { buildConfigRouter } from '@/http/routes/config.js';
import { buildExecuteRouter } from '@/http/routes/execute.js';
import {
  buildGithubConnectCallbackRouter,
  buildGithubRouter,
} from '@/http/routes/github.js';
import { buildRoomRouter } from '@/http/routes/rooms.js';
import { buildSnapshotRouter } from '@/http/routes/snapshots.js';
import { buildUserRouter } from '@/http/routes/user.js';
import { errorHandler, notFoundHandler } from '@/http/middleware/errorHandler.js';
import { buildRateLimit } from '@/http/middleware/rateLimit.js';
import { buildCorsMiddleware, buildHelmetMiddleware } from '@/http/middleware/security.js';
import type { RealtimeDocumentService } from '@/realtime/documentService.js';
import type { RoomService } from '@/rooms/roomService.js';
import type { SnapshotService } from '@/snapshots/snapshotService.js';
import { logger } from '@/utils/logger.js';

interface BuildAppOptions {
  roomService: RoomService;
  documentService: RealtimeDocumentService;
  authService: AuthService;
  executionService: ExecutionService;
  snapshotService: SnapshotService;
  githubService: GithubService;
  requireAuth: RequestHandler;
  optionalAuth: RequestHandler;
}

export function buildApp({
  roomService,
  documentService,
  authService,
  executionService,
  snapshotService,
  githubService,
  requireAuth,
  optionalAuth,
}: BuildAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(buildHelmetMiddleware());
  app.use(buildCorsMiddleware());
  app.use(cookieParser());
  app.use(express.json({ limit: HTTP_BODY_LIMIT }));
  app.use(pinoHttp({ logger }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  const executeRateLimit = buildRateLimit({
    max: EXECUTION_RATE_LIMIT_MAX,
    windowMs: EXECUTION_RATE_LIMIT_WINDOW_MS,
  });
  const snapshotRateLimit = buildRateLimit({
    max: SNAPSHOT_RATE_LIMIT_MAX,
    windowMs: SNAPSHOT_RATE_LIMIT_WINDOW_MS,
  });

  const githubRateLimit = buildRateLimit({
    max: GITHUB_RATE_LIMIT_MAX,
    windowMs: GITHUB_RATE_LIMIT_WINDOW_MS,
  });

  app.use(
    GITHUB_CONNECT_CALLBACK_PATH,
    buildGithubConnectCallbackRouter({ githubService, optionalAuth }),
  );
  app.use('/api/config', buildConfigRouter());
  app.use('/auth', buildAuthRouter(authService));
  app.use(
    '/api/github',
    buildGithubRouter({ githubService, requireAuth, rateLimit: githubRateLimit }),
  );
  app.use('/api/user', buildUserRouter(requireAuth));
  app.use('/api/rooms', buildRoomRouter({ roomService, documentService, requireAuth, optionalAuth }));
  app.use(
    '/api/rooms/:roomId/snapshots',
    buildSnapshotRouter({
      snapshotService,
      requireAuth,
      rateLimit: snapshotRateLimit,
    }),
  );
  app.use(
    '/api/execute',
    buildExecuteRouter({ executionService, requireAuth, rateLimit: executeRateLimit }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
