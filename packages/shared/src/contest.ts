/** Roles, kinds and phases are fixed keys; their names live in the messages. */
export const CONTEST_KINDS = ['SPEAKING', 'SPELLING_BEE', 'DEBATE', 'VIDEO'] as const;
export const TEAM_ROLES = ['CAPTAIN', 'SPEAKER', 'WRITER', 'RESEARCHER', 'EDITOR'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];
export const CONTEST_PHASES = ['REGISTRATION', 'EVENT_DAY', 'VOTING', 'RESULTS'] as const;
export const MAX_IMAGES = 4;
export type TeamState = 'GATHERING' | 'FULL' | 'CONFIRMED';
export const teamState = (team: { confirmed: boolean; members: number }, max: number): TeamState =>
  team.confirmed ? 'CONFIRMED' : team.members >= max ? 'FULL' : 'GATHERING';
