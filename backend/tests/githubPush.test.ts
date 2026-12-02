import { describe, expect, it } from 'vitest';
import { GITHUB_COMMIT_MESSAGE_MAX_LENGTH, GIT_BLOB_FILE_MODE } from '@/constants/index.js';
import {
  assertCommitMessage,
  pushProject,
  toTreeEntries,
  type GitWriter,
} from '@/github/commitService.js';
import type { ProjectDocument } from '@/realtime/types.js';

const project: ProjectDocument = {
  version: 2,
  entryPoint: 'main.js',
  files: { 'main.js': { content: 'run()' }, 'src/util.js': { content: 'export const a = 1;' } },
};

function stubGit(overrides: Partial<GitWriter> = {}) {
  const calls = { blobs: [] as string[], trees: 0, commits: 0, refs: 0 };
  const git: GitWriter = {
    async getBranchHead() {
      return { commitSha: 'base-commit', treeSha: 'base-tree' };
    },
    async createBlob(_fullName, content) {
      calls.blobs.push(content);
      return `blob-${calls.blobs.length}`;
    },
    async createTree() {
      calls.trees += 1;
      return 'new-tree';
    },
    async createCommit() {
      calls.commits += 1;
      return 'new-commit';
    },
    async updateRef() {
      calls.refs += 1;
    },
    ...overrides,
  };
  return { git, calls };
}

const target = { fullName: 'me/repo', branch: 'main', baseSha: 'base-commit' };

describe('assertCommitMessage', () => {
  it('trims a usable message', () => {
    expect(assertCommitMessage('  fix parser  ')).toBe('fix parser');
  });

  it('rejects an empty or blank message', () => {
    expect(() => assertCommitMessage('   ')).toThrow(/required/);
  });

  it('rejects a message over the limit', () => {
    expect(() => assertCommitMessage('x'.repeat(GITHUB_COMMIT_MESSAGE_MAX_LENGTH + 1))).toThrow(
      /exceed/,
    );
  });
});

describe('toTreeEntries', () => {
  it('marks every entry as a file blob and sorts by path', () => {
    const entries = toTreeEntries([
      { path: 'src/util.js', sha: 'b2' },
      { path: 'main.js', sha: 'b1' },
    ]);
    expect(entries.map((entry) => entry.path)).toEqual(['main.js', 'src/util.js']);
    expect(entries.every((entry) => entry.mode === GIT_BLOB_FILE_MODE)).toBe(true);
    expect(entries.every((entry) => entry.type === 'blob')).toBe(true);
  });
});

describe('pushProject', () => {
  it('writes blobs, a tree, a commit and moves the branch', async () => {
    const { git, calls } = stubGit();
    const outcome = await pushProject(git, target, project, 'add parser');

    expect(outcome).toMatchObject({ commitSha: 'new-commit', changed: true, fileCount: 2 });
    expect(calls.blobs).toEqual(['run()', 'export const a = 1;']);
    expect(calls.trees).toBe(1);
    expect(calls.commits).toBe(1);
    expect(calls.refs).toBe(1);
  });

  it('builds the commit on the current head', async () => {
    let parents: string[] = [];
    const { git } = stubGit({
      async createCommit(_fullName, input) {
        parents = input.parents;
        return 'new-commit';
      },
    });
    await pushProject(git, target, project, 'add parser');
    expect(parents).toEqual(['base-commit']);
  });

  it('extends the existing tree instead of replacing the repository', async () => {
    let baseTree = '';
    const { git } = stubGit({
      async createTree(_fullName, base) {
        baseTree = base;
        return 'new-tree';
      },
    });
    await pushProject(git, target, project, 'add parser');
    expect(baseTree).toBe('base-tree');
  });

  it('refuses and writes nothing when the branch has moved', async () => {
    const { git, calls } = stubGit({
      async getBranchHead() {
        return { commitSha: 'someone-elses-commit', treeSha: 'other-tree' };
      },
    });

    await expect(pushProject(git, target, project, 'add parser')).rejects.toThrow(/has moved/);
    expect(calls).toMatchObject({ trees: 0, commits: 0, refs: 0 });
    expect(calls.blobs).toHaveLength(0);
  });

  it('skips the commit when the tree is unchanged', async () => {
    const { git, calls } = stubGit({
      async createTree() {
        return 'base-tree';
      },
    });

    const outcome = await pushProject(git, target, project, 'no-op');
    expect(outcome).toMatchObject({ commitSha: 'base-commit', changed: false });
    expect(calls.commits).toBe(0);
    expect(calls.refs).toBe(0);
  });

  it('validates the message before touching GitHub', async () => {
    const { git, calls } = stubGit();
    await expect(pushProject(git, target, project, '  ')).rejects.toThrow(/required/);
    expect(calls.blobs).toHaveLength(0);
  });
});
