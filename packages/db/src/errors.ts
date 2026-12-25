export type DomainCode =
  | 'INSUFFICIENT_BALANCE'
  | 'OUT_OF_STOCK'
  | 'ALREADY_OWNED'
  | 'LEVEL_TOO_LOW'
  | 'MONTHLY_LIMIT'
  | 'NOT_FOUND'
  | 'INVALID_STATE'
  | 'LESSON_LOCKED'
  | 'QUIZ_LOCKED'
  | 'RETRY_LATER'
  | 'ATTEMPT_LIMIT'
  | 'ALREADY_DONE'
  | 'TOO_EARLY'
  | 'NOT_ALLOWED'
  | 'TIME_CONFLICT'
  | 'DAILY_LIMIT'
  | 'NO_PLACES'
  | 'TEXT_REJECTED'
  | 'WORD_LIMIT'
  | 'CONSENT_NEEDED'
  | 'NAME_TAKEN'
  | 'LOGIN_TAKEN'
  | 'TEAM_TOO_SMALL'
  | 'TOO_LATE'
  | 'TOPIC_NEEDED'
  | 'SCORES_MISSING'
  | 'MATERIAL_NEEDED'
  | 'NOT_ENOUGH_WORDS'
  | 'CLASS_TIME';

/** An expected refusal. The API maps the code to a translated message. */
export class DomainError extends Error {
  constructor(readonly code: DomainCode) {
    super(code);
    this.name = 'DomainError';
  }
}
