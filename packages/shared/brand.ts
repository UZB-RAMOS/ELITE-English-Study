/** The school's name lives only here. Change it once and every page, message, icon title and certificate follows. The drawn letters of the logo are in `components/brand.tsx` and `scripts/art/logo`. */
export const BRAND = {
  name: 'ELITE English Study Centre',
  short: 'ELITE',
  /** The second line of the logo. */
  line: 'English Study Centre',
  /** Name of the study helper in the chat panel. */
  tutor: 'English Tutor',
  /** Telegram username of the school, without the @. Every “write to us” button leads there. */
  telegram: 'Elite_language_centre',
  /** New student IDs start with it: EL1001, EL1002 and so on. */
  loginPrefix: 'EL',
} as const;
