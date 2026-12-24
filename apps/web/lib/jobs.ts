import { expiredEntryVoices, expiredRecordings, forgetEntryVoice, forgetRecording, runJobs } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import { db } from './db';
import { log } from './log';
import { storage } from './storage';
import { deliverNotifications, telegramReady } from './telegram';

const DELIVERY_EVERY = 10_000;
const JOBS_EVERY = 300_000;

/** Repeats a job without ever overlapping with itself. One failure is logged and the next turn runs as usual. */
const repeat = (name: string, every: number, job: () => Promise<unknown>) => {
  const turn = async () => {
    try {
      await job();
    } catch (error) {
      log.error('Background job failed', { name, error });
    }
    setTimeout(turn, every).unref();
  };
  setTimeout(turn, Math.min(every, 20_000)).unref();
};

/** The file goes first: if the process stops in between, the next run finds the row again and finishes the work. */
export const eraseOldRecordings = async (): Promise<number> => {
  const old = await expiredRecordings(db());
  for (const { id, fileKey } of old) {
    if (fileKey) await storage().remove(fileKey);
    await forgetRecording(db(), id);
  }
  const voices = await expiredEntryVoices(db(), economyConfig.recordings.keepDays);
  for (const { id, audioKey } of voices) {
    if (audioKey) await storage().remove(audioKey);
    await forgetEntryVoice(db(), id);
  }
  return old.length + voices.length;
};
const regular = async () => {
  const done = await runJobs(db(), economyConfig, { telegram: telegramReady() });
  const recordings = await eraseOldRecordings();
  if (done.length || recordings) log.info('Background jobs finished', { done, recordings });
};

/** Started once per web process by instrumentation.ts. Database claims keep several processes from doing the same work. */
export const startJobs = (): void => {
  repeat('regular', JOBS_EVERY, regular);
  if (telegramReady()) repeat('telegram', DELIVERY_EVERY, deliverNotifications);
};
