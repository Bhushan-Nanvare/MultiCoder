-- Remembers which repository a room came from and the commit it matched, so a
-- push can refuse when the branch has moved underneath it.

ALTER TABLE "rooms" ADD COLUMN "githubRepo" TEXT;
ALTER TABLE "rooms" ADD COLUMN "githubBranch" TEXT;
ALTER TABLE "rooms" ADD COLUMN "githubHeadSha" TEXT;
ALTER TABLE "rooms" ADD COLUMN "githubSyncedAt" TIMESTAMP(3);
