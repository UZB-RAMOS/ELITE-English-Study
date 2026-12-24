import { expect, it } from 'vitest';
import { clientMessage } from '../src';

it('accepts only known, well-formed messages', () => {
  expect(clientMessage.safeParse({ t: 'battle.join', code: ' ab2cd ' }).data).toEqual({ t: 'battle.join', code: 'AB2CD' });
  expect(clientMessage.safeParse({ t: 'battle.room', track: 'KIDS', difficulty: 'EASY', seats: 9, scope: 'ALL' }).success).toBe(false);
  expect(clientMessage.safeParse({ t: 'battle.score', score: 999 }).success).toBe(false);
  expect(clientMessage.safeParse({ t: 'race.keys', keys: [[-5, 'a']] }).success).toBe(false);
});
