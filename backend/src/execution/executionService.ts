import type { SupportedLanguage } from '@/constants/index.js';
import { EXECUTION_MAX_STDIN_BYTES } from '@/constants/index.js';
import { toPistonFiles } from '@/execution/pistonFiles.js';
import type {
  PistonClient,
  PistonExecuteResponse,
} from '@/execution/pistonClient.js';
import type {
  ExecuteProjectRequest,
  ExecuteRequest,
  ExecutionResult,
} from '@/execution/types.js';
import { AppError } from '@/utils/errors.js';
import { logger } from '@/utils/logger.js';

interface LanguageMapping {
  pistonLanguage: string;
  fileName: string;
}

const LANGUAGE_MAPPINGS: Record<SupportedLanguage, LanguageMapping> = {
  javascript: { pistonLanguage: 'javascript', fileName: 'main.js' },
  python: { pistonLanguage: 'python', fileName: 'main.py' },
  typescript: { pistonLanguage: 'typescript', fileName: 'main.ts' },
  java: { pistonLanguage: 'java', fileName: 'Main.java' },
  cpp: { pistonLanguage: 'cpp', fileName: 'main.cpp' },
  c: { pistonLanguage: 'c', fileName: 'main.c' },
  go: { pistonLanguage: 'go', fileName: 'main.go' },
  rust: { pistonLanguage: 'rust', fileName: 'main.rs' },
  php: { pistonLanguage: 'php', fileName: 'main.php' },
  ruby: { pistonLanguage: 'ruby', fileName: 'main.rb' },
  csharp: { pistonLanguage: 'csharp', fileName: 'Program.cs' },
  swift: { pistonLanguage: 'swift', fileName: 'main.swift' },
  kotlin: { pistonLanguage: 'kotlin', fileName: 'Main.kt' },
};

/**
 * Resolves the latest available Piston version per supported language at
 * startup, then runs user code against that runtime. Caching the version
 * mapping avoids a /runtimes hit on every execute call and protects us from
 * silent breakage when Piston rotates default versions.
 */
export class ExecutionService {
  private versions: Partial<Record<SupportedLanguage, string>> | null = null;
  private initPromise: Promise<void> | null = null;

  constructor(private readonly piston: PistonClient) {}

  async initialize(): Promise<void> {
    if (this.versions) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const runtimes = await this.piston.listRuntimes();
      const resolved: Partial<Record<SupportedLanguage, string>> = {};
      for (const [lang, mapping] of Object.entries(LANGUAGE_MAPPINGS) as Array<
        [SupportedLanguage, LanguageMapping]
      >) {
        const match = runtimes.find(
          (runtime) =>
            runtime.language === mapping.pistonLanguage ||
            (runtime.aliases ?? []).includes(mapping.pistonLanguage),
        );
        if (!match) {
          logger.warn(
            { lang, pistonLanguage: mapping.pistonLanguage },
            'Piston has no runtime for this language; Run will be unavailable until it is installed',
          );
          continue;
        }
        resolved[lang] = match.version;
      }
      if (Object.keys(resolved).length === 0) {
        throw new AppError(
          'Piston has no matching runtimes for any supported language',
          500,
          'EXECUTION_RUNTIME_MISSING',
        );
      }
      this.versions = resolved;
      logger.info({ versions: this.versions }, 'Resolved Piston runtime versions');
    })();

    return this.initPromise;
  }

  async execute(request: ExecuteRequest): Promise<ExecutionResult> {
    const mapping = LANGUAGE_MAPPINGS[request.language];
    return this.executeProject({
      language: request.language,
      entryPoint: mapping.fileName,
      files: [{ path: mapping.fileName, content: request.code }],
      stdin: request.stdin,
    });
  }

  async executeProject(request: ExecuteProjectRequest): Promise<ExecutionResult> {
    if (request.stdin && Buffer.byteLength(request.stdin, 'utf8') > EXECUTION_MAX_STDIN_BYTES) {
      throw new AppError(
        `stdin exceeds ${EXECUTION_MAX_STDIN_BYTES} bytes`,
        413,
        'EXECUTION_STDIN_TOO_LARGE',
      );
    }

    const pistonFiles = toPistonFiles(request);

    await this.initialize();
    if (!this.versions) {
      throw new AppError('Execution service not initialized', 500, 'EXECUTION_NOT_READY');
    }

    const mapping = LANGUAGE_MAPPINGS[request.language];
    const version = this.versions[request.language];
    if (!version) {
      throw new AppError(
        `Run is not available for ${request.language} on this Piston instance`,
        503,
        'EXECUTION_RUNTIME_MISSING',
      );
    }

    const startedAt = Date.now();
    const response = await this.piston.execute({
      language: mapping.pistonLanguage,
      version,
      files: pistonFiles,
      stdin: request.stdin,
    });
    const elapsedMs = Date.now() - startedAt;

    return this.toResult(request.language, response, elapsedMs);
  }

  private toResult(
    language: SupportedLanguage,
    response: PistonExecuteResponse,
    elapsedMs: number,
  ): ExecutionResult {
    return {
      language,
      runtime: response.runtime ?? response.language,
      version: response.version,
      stdout: response.run.stdout,
      stderr: response.run.stderr,
      exitCode: response.run.code,
      signal: response.run.signal,
      compileStderr: response.compile?.stderr?.length ? response.compile.stderr : null,
      executionTimeMs: elapsedMs,
    };
  }
}
