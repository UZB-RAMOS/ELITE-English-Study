-- The ten steps are gone. Every kind of exercise is an open section with its own tasks, and a finished task pays coins.
ALTER TYPE "PracticeKind" ADD VALUE 'LETTERS';
ALTER TYPE "PracticeKind" ADD VALUE 'WORDS';
ALTER TYPE "PracticeKind" ADD VALUE 'READING';
ALTER TYPE "PracticeKind" ADD VALUE 'GRAMMAR';
ALTER TYPE "PracticeKind" ADD VALUE 'DIALOGUE';
ALTER TYPE "PracticeKind" ADD VALUE 'EXAM';
ALTER TYPE "LedgerReason" ADD VALUE 'HOMEWORK';

-- One table of tries for every section that has questions.
ALTER TABLE "ListeningAttempt" RENAME TO "PracticeAttempt";
ALTER TABLE "PracticeAttempt" RENAME CONSTRAINT "ListeningAttempt_pkey" TO "PracticeAttempt_pkey";
ALTER TABLE "PracticeAttempt" RENAME CONSTRAINT "ListeningAttempt_taskId_fkey" TO "PracticeAttempt_taskId_fkey";
ALTER TABLE "PracticeAttempt" RENAME CONSTRAINT "ListeningAttempt_userId_fkey" TO "PracticeAttempt_userId_fkey";
ALTER INDEX "ListeningAttempt_userId_taskId_idx" RENAME TO "PracticeAttempt_userId_taskId_idx";

-- Nothing is locked behind a step any more. The ledger keeps the old LEVEL and LEVEL_SKIP rows, because its history is never rewritten.
ALTER TABLE "User" DROP COLUMN "level";
ALTER TABLE "Product" DROP COLUMN "minLevel";

-- Two badges counted steps. Their places in the catalogue go to finished tasks, and nobody keeps a badge for something else.
DELETE FROM "UserAchievement" WHERE "achievementId" IN (SELECT "id" FROM "Achievement" WHERE "metric" = 'step');
UPDATE "Achievement" SET "key" = 'twenty-tasks', "metric" = 'practice', "target" = 20 WHERE "key" = 'third-step';
UPDATE "Achievement" SET "key" = 'all-sections', "metric" = 'sections', "target" = 9 WHERE "key" = 'last-step';
-- Messages about a new step lead nowhere now.
DELETE FROM "Notification" WHERE "type" = 'LESSON' AND "params" ->> 'state' = 'STEP';
