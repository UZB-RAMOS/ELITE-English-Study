import { z } from 'zod';
import { BATTLE_TRACKS, DIFFICULTIES, EMOTE_SLOTS, ROOM_SCOPES, ROOM_SEATS } from './battle';
import type { Loadout } from './hero';
import type { CLOSED_ELSEWHERE, CLOSED_FLOOD } from './realtime-names';
import type { TableView } from './tables';

const subject = { track: z.enum(BATTLE_TRACKS), difficulty: z.enum(DIFFICULTIES) };
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[2-9A-HJ-NP-Z]{5}$/);

export const clientMessage = z.discriminatedUnion('t', [
  z.object({ t: z.literal('battle.queue'), ...subject, branchOnly: z.boolean() }),
  z.object({ t: z.literal('battle.unqueue') }),
  z.object({ t: z.literal('battle.bot'), ...subject }),
  z.object({ t: z.literal('battle.room'), ...subject, seats: z.literal([2, ...ROOM_SEATS]), scope: z.enum(ROOM_SCOPES) }),
  z.object({ t: z.literal('battle.join'), code }),
  z.object({ t: z.literal('battle.start') }),
  z.object({ t: z.literal('battle.leave') }),
  z.object({ t: z.literal('battle.answer'), index: z.number().int().min(0).max(100), option: z.number().int().min(0).max(5) }),
  z.object({
    t: z.literal('battle.emote'),
    slot: z
      .number()
      .int()
      .min(0)
      .max(EMOTE_SLOTS - 1),
  }),
  z.object({ t: z.literal('battle.rematch') }),
  z.object({ t: z.literal('battle.looking'), on: z.boolean(), ...subject }),
  z.object({ t: z.literal('battle.invite'), userId: z.string().max(40), ...subject }),
  z.object({ t: z.literal('battle.decline'), code }),
  /** Teachers only. `deckId` takes the questions from a vocabulary deck instead of the battle bank. */
  z.object({ t: z.literal('table.create'), ...subject, deckId: z.string().max(40).optional() }),
  z.object({ t: z.literal('table.join'), code }),
  z.object({ t: z.literal('table.start') }),
  /** A chosen answer from a student or `next` from the teacher. */
  z.object({ t: z.literal('table.act'), action: z.string().regex(/^(next|[0-5])$/) }),
  z.object({ t: z.literal('table.leave') }),
  z.object({ t: z.literal('race.queue') }),
  z.object({ t: z.literal('race.leave') }),
  z.object({
    t: z.literal('race.keys'),
    keys: z
      .array(z.tuple([z.number().int().min(0).max(600_000), z.string().min(1).max(8)]))
      .min(1)
      .max(60),
  }),
]);
export type ClientMessage = z.infer<typeof clientMessage>;
export type BattleTrack = (typeof BATTLE_TRACKS)[number];
export type BattleDifficulty = (typeof DIFFICULTIES)[number];
export type RoomScope = (typeof ROOM_SCOPES)[number];

export interface BattlePlayerView {
  id: string;
  name: string;
  loadout: Loadout | null;
  score: number;
  correct: number;
  answered: boolean;
  online: boolean;
  left: boolean;
  again: boolean;
}
export interface BattleResult {
  id: string;
  rank: number;
  won: boolean;
  flawless: boolean;
  firstWin: boolean;
  bolts: number;
  xp: number;
  coins: number;
}
export type BattlePhase = 'LOBBY' | 'COUNTDOWN' | 'QUESTION' | 'REVEAL' | 'DONE';
export interface BattleView {
  code: string;
  phase: BattlePhase;
  track: BattleTrack;
  difficulty: BattleDifficulty;
  seats: number;
  scope: RoomScope;
  bot: boolean;
  hostId: string;
  players: BattlePlayerView[];
  /** Milliseconds left in this phase when the message was sent, so the clocks of both sides need not agree. */
  leftMs: number | null;
  /** `answer` is sent only after everyone has answered or the time is over. */
  question: { index: number; total: number; prompt: string; options: string[]; chosen: number | null; answer: number | null } | null;
  results: BattleResult[] | null;
}
export interface Rival {
  id: string;
  name: string;
  loadout: Loadout | null;
  branchId: string | null;
  groupmate: boolean;
  track: BattleTrack;
  difficulty: BattleDifficulty;
}
export interface RaceView {
  phase: 'WAITING' | 'COUNTDOWN' | 'RUNNING' | 'DONE';
  text: string | null;
  leftMs: number | null;
  racers: { id: string; name: string; share: number; wpm: number | null; place: number | null; left: boolean }[];
}
export type RealtimeError = 'INVALID' | 'INVALID_STATE' | 'NOT_FOUND' | 'NOT_ALLOWED' | 'FULL' | 'CLASS_TIME' | 'SERVER';
export type ServerMessage =
  | { t: 'hello'; userId: string }
  | { t: 'closed'; reason: typeof CLOSED_ELSEWHERE | typeof CLOSED_FLOOD }
  | { t: 'lobby'; online: number; today: number; looking: Rival[]; lookingUntil: number | null }
  | { t: 'battle'; room: BattleView | null }
  | { t: 'battle.queue'; leftMs: number | null; timedOut: boolean }
  | { t: 'battle.emote'; userId: string; key: string }
  | { t: 'battle.invited'; code: string; name: string; track: BattleTrack; difficulty: BattleDifficulty }
  | { t: 'battle.declined'; name: string }
  /** `closed` means that the room itself has ended, not only the reader's part in it. */
  | { t: 'table'; table: TableView | null; closed: boolean }
  | { t: 'race'; race: RaceView | null }
  | { t: 'race.timeout' }
  | { t: 'error'; code: RealtimeError };
