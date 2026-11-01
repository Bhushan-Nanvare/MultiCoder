import {
  GITHUB_COMMIT_MESSAGE_MAX_LENGTH,
  GIT_BLOB_FILE_MODE,
} from '@/constants/index.js';
import type { BranchHead, NewTreeEntry } from '@/github/githubClient.js';
import type { ProjectDocument } from '@/realtime/types.js';
import { AppError, ValidationError } from '@/utils/errors.js';

export interface PushTarget {
  fullName: string;
  branch: string;
  /** Commit the room was last synced to; a different head means someone else pushed. */
  baseSha: string;
}

export interface PushOutcome {
  commitSha: string;
  changed: boolean;
  fileCount: number;
}

export interface GitWriter {
  getBranchHead(fullName: string, branch: string): Promise<BranchHead>;
  createBlob(fullName: string, content: string): Promise<string>;
  createTree(fullName: string, baseTree: string, entries: NewTreeEntry[]): Promise<string>;
  createCommit(
    fullName: string,
    input: { message: string; tree: string; parents: string[] },
  ): Promise<string>;
  updateRef(fullName: string, branch: string, commitSha: string): Promise<void>;
}

export function assertCommitMessage(message: string): string {
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    throw new ValidationError('A commit message is required');
  }
  if (trimmed.length > GITHUB_COMMIT_MESSAGE_MAX_LENGTH) {
    throw new ValidationError(
      `Commit messages cannot exceed ${GITHUB_COMMIT_MESSAGE_MAX_LENGTH} characters`,
    );
  }
  return trimmed;
}

export function toTreeEntries(files: Array<{ path: string; sha: string }>): NewTreeEntry[] {
  return files
    .map((file) => ({ path: file.path, mode: GIT_BLOB_FILE_MODE, type: 'blob' as const, sha: file.sha }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

export async function pushProject(
  git: GitWriter,
  target: PushTarget,
  project: ProjectDocument,
  message: string,
): Promise<PushOutcome> {
  const commitMessage = assertCommitMessage(message);
  const head = await git.getBranchHead(target.fullName, target.branch);

  if (head.commitSha !== target.baseSha) {
    throw new AppError(
      `${target.fullName}@${target.branch} has moved since this room was synced — import again before pushing`,
      409,
      'GITHUB_BRANCH_MOVED',
    );
  }

  const paths = Object.keys(project.files).sort();
  const blobs = await Promise.all(
    paths.map(async (path) => ({
      path,
      sha: await git.createBlob(target.fullName, project.files[path]?.content ?? ''),
    })),
  );

  const treeSha = await git.createTree(target.fullName, head.treeSha, toTreeEntries(blobs));
  if (treeSha === head.treeSha) {
    return { commitSha: head.commitSha, changed: false, fileCount: paths.length };
  }

  const commitSha = await git.createCommit(target.fullName, {
    message: commitMessage,
    tree: treeSha,
    parents: [head.commitSha],
  });
  await git.updateRef(target.fullName, target.branch, commitSha);

  return { commitSha, changed: true, fileCount: paths.length };
}
