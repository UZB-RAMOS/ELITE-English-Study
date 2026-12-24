/** Values that the browser needs. They live apart from the message schema, so that pages do not load Zod. */
export const BATTLE_TRACKS = ['VOCABULARY', 'GRAMMAR', 'KIDS'] as const;
export const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export const ROOM_SCOPES = ['ALL', 'BRANCH', 'GROUP'] as const;
export const ROOM_SEATS = [3, 4, 5, 6, 7, 8] as const;
export const EMOTE_SLOTS = 4;
