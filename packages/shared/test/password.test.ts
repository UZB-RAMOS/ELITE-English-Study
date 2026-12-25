import { expect, it } from 'vitest';
import { HANDED_PASSWORD, temporaryPassword } from '../src';

it('a handed-out password is easy to copy by hand and never the same twice', () => {
  const made = Array.from({ length: 500 }, temporaryPassword);
  expect(new Set(made).size).toBe(made.length);
  for (const password of made) {
    expect(password).toMatch(HANDED_PASSWORD);
    expect(password).toMatch(/^[a-hj-km-np-z2-9]{10}$/);
  }
  for (const refused of ['qisqa', 'ikki soʻz bor', '']) expect(refused).not.toMatch(HANDED_PASSWORD);
});
