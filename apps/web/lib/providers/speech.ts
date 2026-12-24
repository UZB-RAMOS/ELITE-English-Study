import { createHash } from 'node:crypto';
import { env } from '../env';

export interface SpeechScore {
  value: number;
  /** True for every result that no real recogniser made. The page shows the word “demo” next to it. */
  demo: boolean;
}
export interface SpeechProvider {
  score: (audio: Buffer, expected: string) => Promise<SpeechScore>;
}
/** Always the same number for the same recording. It says nothing about pronunciation, so it is marked as a demo everywhere. */
const mock: SpeechProvider = {
  score: async (audio) => ({ value: 60 + (createHash('sha256').update(audio).digest().readUInt16BE(0) % 36), demo: true }),
};
/** null: automatic scores are off and only teachers grade. */
export const speech = (): SpeechProvider | null => (env().SPEECH_PROVIDER === 'mock' ? mock : null);
