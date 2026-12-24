import { searchKey } from './uz';

/** Student texts are public inside the school, so contact details and links to unknown sites never pass silently. */
const PHONE = /(?:\+?\d[\s()-]*){9,}/;
const HANDLE = /(?:^|\s)@[a-z0-9_.]{3,}/i;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK = /\b(?:https?:\/\/|www\.|t\.me\/)\S+/gi;
/** Short starter list; the school extends it through the content block `blocked-words`. */
const WORDS = ['ahmoq', 'tentak', 'jinni', 'iflos', 'qashshoq', 'дурак', 'дура', 'идиот', 'тупой', 'stupid', 'idiot', 'dumb', 'moron', 'loser'];
export const LINK_HOSTS = ['youtube.com', 'youtu.be', 'drive.google.com', 'docs.google.com', 'vimeo.com'];

export const isAllowedLink = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && LINK_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
};

export type ModerationFlag = 'PHONE' | 'HANDLE' | 'LINK' | 'WORD';
export const moderateText = (text: string, extraWords: string[] = []): ModerationFlag[] => {
  const flags: ModerationFlag[] = [];
  const links = text.match(LINK) ?? [];
  const withoutLinks = text.replace(LINK, ' ');
  if (PHONE.test(withoutLinks)) flags.push('PHONE');
  if (HANDLE.test(withoutLinks) || EMAIL.test(withoutLinks)) flags.push('HANDLE');
  if (links.some((link) => !isAllowedLink(link))) flags.push('LINK');
  const words = new Set(searchKey(text).split(/[^\p{L}']+/u));
  if ([...WORDS, ...extraWords.map(searchKey)].some((word) => word && words.has(word))) flags.push('WORD');
  return flags;
};
