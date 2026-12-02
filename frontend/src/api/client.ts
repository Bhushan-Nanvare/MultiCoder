import { env } from '@/config/env';
import { readSseFrames } from '@/api/sseClient';
import type { AuthUser } from '@/types/auth';
import type { ExecutionResult, ExecuteProjectRequest } from '@/types/execution';
import type {
  GithubConnection,
  GithubImportResult,
  GithubPushResult,
  GithubRepoSummary,
} from '@/types/github';
import type { PlagiarismRequest, PlagiarismResult } from '@/types/plagiarism';
import type {
  ReviewRequest,
  ReviewResult,
  ReviewStreamCallbacks,
  ReviewStreamEvent,
} from '@/types/review';
import type { ProjectTemplateId, ProjectTemplateSummary, Room, RoomMember, RoomMode, RoomVisibility, SupportedLanguage } from '@/types/room';
import type { SnapshotDetail, SnapshotSummary } from '@/types/snapshot';

interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown;

  constructor(status: number, body: ApiErrorBody | undefined, fallback: string) {
    super(body?.message ?? fallback);
    this.status = status;
    this.code = body?.code ?? 'UNKNOWN';
    this.details = body?.details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const hasBody = init.body !== undefined && init.body !== null;
  const response = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
    credentials: 'include',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    let payload: { error?: ApiErrorBody } | undefined;
    try {
      payload = (await response.json()) as { error?: ApiErrorBody };
    } catch {
      payload = undefined;
    }
    throw new ApiError(
      response.status,
      payload?.error,
      `Request failed: ${response.status} ${response.statusText}`,
    );
  }

  const raw = await response.text();
  if (!raw) {
    return undefined as T;
  }
  return JSON.parse(raw) as T;
}

export const api = {
  async createRoom(
    input: {
      name?: string;
      language?: SupportedLanguage;
      templateId?: ProjectTemplateId;
      visibility?: RoomVisibility;
      mode?: RoomMode;
    } = {},
  ): Promise<Room> {
    const json = await request<{ data: Room }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async listRoomTemplates(): Promise<ProjectTemplateSummary[]> {
    const json = await request<{ data: ProjectTemplateSummary[] }>('/api/rooms/templates');
    return json.data;
  },

  async listRooms(): Promise<Room[]> {
    const json = await request<{ data: Room[] }>('/api/rooms');
    return json.data;
  },

  async getRoom(id: string): Promise<Room> {
    const json = await request<{ data: Room }>(`/api/rooms/${encodeURIComponent(id)}`);
    return json.data;
  },

  async updateRoomVisibility(id: string, visibility: RoomVisibility): Promise<Room> {
    const json = await request<{ data: Room }>(`/api/rooms/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ visibility }),
    });
    return json.data;
  },

  async deleteRoom(id: string): Promise<void> {
    await request<void>(`/api/rooms/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async listRoomMembers(roomId: string): Promise<RoomMember[]> {
    const json = await request<{ data: RoomMember[] }>(
      `/api/rooms/${encodeURIComponent(roomId)}/members`,
    );
    return json.data;
  },

  async addRoomMember(roomId: string, username: string): Promise<RoomMember> {
    const json = await request<{ data: RoomMember }>(
      `/api/rooms/${encodeURIComponent(roomId)}/members`,
      { method: 'POST', body: JSON.stringify({ username }) },
    );
    return json.data;
  },

  async removeRoomMember(roomId: string, userId: string): Promise<void> {
    await request<void>(
      `/api/rooms/${encodeURIComponent(roomId)}/members/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
  },

  // A full-page redirect, because the consent round trip has to set cookies.
  githubConnectUrl(returnTo: string): string {
    return `${env.apiUrl}/api/github/connect?returnTo=${encodeURIComponent(returnTo)}`;
  },

  async githubStatus(): Promise<GithubConnection> {
    const json = await request<{ data: GithubConnection }>('/api/github/status');
    return json.data;
  },

  async listGithubRepos(): Promise<GithubRepoSummary[]> {
    const json = await request<{ data: GithubRepoSummary[] }>('/api/github/repos');
    return json.data;
  },

  async importGithubRepo(input: {
    roomId: string;
    fullName: string;
    branch?: string;
  }): Promise<GithubImportResult> {
    const json = await request<{ data: GithubImportResult }>('/api/github/import', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async pushGithubRepo(input: { roomId: string; message: string }): Promise<GithubPushResult> {
    const json = await request<{ data: GithubPushResult }>('/api/github/push', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async disconnectGithub(): Promise<void> {
    await request<void>('/api/github/connection', { method: 'DELETE' });
  },

  async me(): Promise<AuthUser> {
    const json = await request<{ data: AuthUser }>('/api/user/me');
    return json.data;
  },

  async logout(): Promise<void> {
    await request<void>('/auth/logout', { method: 'POST' });
  },

  async executeProject(input: ExecuteProjectRequest): Promise<ExecutionResult> {
    const json = await request<{ data: ExecutionResult }>('/api/execute', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async reviewCode(input: ReviewRequest): Promise<ReviewResult> {
    const json = await request<{ data: ReviewResult }>('/api/review', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async saveSnapshot(roomId: string): Promise<SnapshotDetail> {
    const json = await request<{ data: SnapshotDetail }>(
      `/api/rooms/${encodeURIComponent(roomId)}/snapshots`,
      { method: 'POST' },
    );
    return json.data;
  },

  async listSnapshots(roomId: string): Promise<SnapshotSummary[]> {
    const json = await request<{ data: SnapshotSummary[] }>(
      `/api/rooms/${encodeURIComponent(roomId)}/snapshots`,
    );
    return json.data;
  },

  async restoreSnapshot(roomId: string, snapshotId: string): Promise<SnapshotDetail> {
    const json = await request<{ data: SnapshotDetail }>(
      `/api/rooms/${encodeURIComponent(roomId)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      { method: 'POST' },
    );
    return json.data;
  },

  async deleteSnapshot(roomId: string, snapshotId: string): Promise<void> {
    await request<void>(
      `/api/rooms/${encodeURIComponent(roomId)}/snapshots/${encodeURIComponent(snapshotId)}`,
      { method: 'DELETE' },
    );
  },

  async checkPlagiarism(input: PlagiarismRequest): Promise<PlagiarismResult> {
    const json = await request<{ data: PlagiarismResult }>('/api/check-plagiarism', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return json.data;
  },

  async reviewCodeStream(
    input: ReviewRequest,
    callbacks: ReviewStreamCallbacks,
    signal?: AbortSignal,
  ): Promise<void> {
    const response = await fetch(`${env.apiUrl}/api/review/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      credentials: 'include',
      body: JSON.stringify(input),
      signal,
    });
    if (!response.ok) {
      let payload: { error?: { code: string; message: string } } | undefined;
      try {
        payload = (await response.json()) as { error?: { code: string; message: string } };
      } catch {
        payload = undefined;
      }
      throw new ApiError(
        response.status,
        payload?.error,
        `Stream request failed: ${response.status} ${response.statusText}`,
      );
    }

    for await (const frame of readSseFrames(response, signal)) {
      let event: ReviewStreamEvent;
      try {
        event = JSON.parse(frame.data) as ReviewStreamEvent;
      } catch {
        continue;
      }
      if (event.type === 'chunk') callbacks.onChunk?.(event.text);
      else if (event.type === 'result') callbacks.onResult?.(event.result);
      else if (event.type === 'error') callbacks.onError?.(event.message, event.code);
    }
  },
};

export function buildGithubLoginUrl(): string {
  return `${env.apiUrl}/auth/github`;
}
