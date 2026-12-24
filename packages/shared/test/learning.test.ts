import { expect, it } from 'vitest';
import { climb, fitsWords, gradeQuiz, isCorrect, LADDER, TASTER } from '../src';
import { questionSchema } from '../src/content';

it('grades every question type', () => {
  const single = { id: 'a', type: 'SINGLE' as const, answers: ['1'] };
  const multiple = { id: 'b', type: 'MULTIPLE' as const, answers: ['0', '2'] };
  const short = { id: 'c', type: 'SHORT' as const, answers: ['soʻz'] };
  expect([isCorrect(single, ['1']), isCorrect(single, ['0']), isCorrect(single, ['0', '1']), isCorrect(single)]).toEqual([true, false, false, false]);
  expect([isCorrect(multiple, ['2', '0']), isCorrect(multiple, ['0']), isCorrect(multiple, ['0', '1', '2']), isCorrect(multiple, ['0', '0'])]).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect([isCorrect(short, [" SO'Z "]), isCorrect(short, ['soz'])]).toEqual([true, false]);
  expect(gradeQuiz([single, multiple, short], { a: ['1'], b: ['0'], c: ['so`z'] })).toEqual({ correct: 2, total: 3, percent: 67 });
  expect(gradeQuiz([], {}).percent).toBe(0);
});

it('grades a sentence built from words, wherever its marks end up', () => {
  const order = { id: 'd', type: 'ORDER' as const, answers: ['I speak Uzbek and Russian.', 'I speak Russian and Uzbek.'] };
  expect(
    [['I speak Uzbek and Russian.'], ['I speak Russian. and Uzbek'], ['speak I Uzbek and Russian.'], [''], order.answers].map((given) =>
      isCorrect(order, given),
    ),
  ).toEqual([true, true, false, false, false]);
  const words = ['and', 'I', 'Russian.', 'speak', 'Uzbek'];
  expect([fitsWords(words, order.answers), fitsWords(words, ['I speak Uzbek.']), fitsWords(words, []), fitsWords(['Go!'], ['Go!'])]).toEqual([
    true,
    false,
    false,
    false,
  ]);
  const line = { order: 1, type: 'ORDER', prompt: 'Build it.', options: words, answers: order.answers };
  expect([questionSchema.safeParse(line).success, questionSchema.safeParse({ ...line, answers: ['0'] }).success]).toEqual([true, false]);
});

it('gives the front page a lesson that can be solved and a level check that stops at the first miss', () => {
  expect(fitsWords([...TASTER.order.words], [...TASTER.order.answers])).toBe(true);
  expect(LADDER.map(({ items }) => items.length)).toEqual([2, 2, 2, 2, 2]);
  expect(climb([])).toEqual({ level: 'PRE_A1', over: false });
  expect(climb([true])).toEqual({ level: 'PRE_A1', over: false });
  expect(climb([true, true, true])).toEqual({ level: 'A1', over: false });
  expect(climb([true, true, true, false])).toEqual({ level: 'A1', over: true });
  expect(climb([false])).toEqual({ level: 'PRE_A1', over: true });
  expect(climb(LADDER.flatMap(() => [true, true]))).toEqual({ level: 'C1', over: true });
});
