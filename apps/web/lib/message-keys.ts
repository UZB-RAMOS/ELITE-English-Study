import type messages from '@/messages/uz.json';

type Messages = typeof messages;
/** Keys that arrive as data (navigation items, ledger reasons, badge names) and are looked up in the messages. */
export type NavKey = Exclude<keyof Messages['nav'], 'short' | 'fold'>;
export type LedgerReason = keyof Messages['wallet']['reason'];
export type NotificationText = keyof Messages['notify']['text'];
export type AchievementName = keyof Messages['achievements'];
export type StoryKey = keyof Messages['typing']['story'];
export type AdminField = keyof Messages['admin']['field'];
export type AdminOption = keyof Messages['admin']['option'];
export type AdminResource = keyof Messages['admin']['resource'];
