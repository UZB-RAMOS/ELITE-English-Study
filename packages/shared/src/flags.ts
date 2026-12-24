/** Sections that a super admin can switch off without a deployment. A missing row means "on". */
export const FLAGS = ['battle', 'typing', 'games', 'blog', 'contests', 'events', 'tutor', 'speaking', 'payments'] as const;
export type Flag = (typeof FLAGS)[number];
export type Flags = Record<Flag, boolean>;
