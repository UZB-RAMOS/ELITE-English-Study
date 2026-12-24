import type messages from '@/messages/uz.json';

export type EmoteKey = keyof (typeof messages)['battle']['emote'];
export const EMOTE_FACES: Record<EmoteKey, string> = {
  smile: '😊',
  laugh: '😂',
  thinking: '🤔',
  bravo: '👏',
  great: '👍',
  oops: '🙈',
  wow: '😮',
  respect: '🫡',
  'lets-go': '🧳',
  calm: '😌',
  sleepy: '🥱',
  party: '🎉',
};
