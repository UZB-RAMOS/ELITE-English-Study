# Economy

All numbers are in [`packages/shared/economy.config.ts`](../packages/shared/economy.config.ts), checked by a schema at start. They change through code review; the staff panel shows them read-only.

| Currency      | Earned by                                                                      | Spent on                                                                                       |
| ------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `COIN`        | Everything a student finishes: exercises, lessons, homework, games, attendance | Shop, streak shield                                                                            |
| `XP`          | Learning                                                                       | Never spent. Rates seasons                                                                     |
| `BATTLE_BOLT` | Battle                                                                         | 1 for each of 5 matches a day; bolts: 15 win, 3 loss, 5 flawless, first win of the day doubled | 1 for each correct answer |

## Rewards

| For                              | COIN                                                            | XP                                       |
| -------------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| Attendance                       | 1 for the check-in, 2 in all when the teacher confirms          |                                          |
| Lesson quiz                      | up to 15, by the best score                                     | up to 40, once, at the first pass (60%)  |
| Flashcard session                | 2 a day                                                         | 20 a day                                 |
| Exercise in a section, once each | 5; exam 10                                                      | 10 to 20; exam 30                        |
| Homework, once each              | 5, when the teacher accepts it                                  |                                          |
| Daily trio                       | 1 for each task and 2 more for all three                        |                                          |
| Streak                           | 1 a day from day 2, 2 from day 15, 3 from day 30                |                                          |
| Lesson survey                    | 1                                                               |                                          |
| Telegram channel (once)          | 30                                                              |                                          |
| Season, places 1 to 3            | 300, 200, 70                                                    |                                          |
| Contest, places 1 to 3           | 200, 150, 100 for each member, or the prizes of the contest     |                                          |
| Word game, typed story           | 1 for each of 5 games and 5 texts a day                         | 8 for 5 games a day; 5 for 5 texts a day |
| Battle                           | bolts: 15 win, 3 loss, 5 flawless, first win of the day doubled | 1 for each correct answer                |
| Teacher's bonus                  | with a written reason, at most 100 a day for one student        |                                          |

Lessons pay at most 200 coins a day. Battle pays at most 300 bolts a day.

## Sections

Until 2026-12-24 a student opened ten steps with XP or for 10 coins. The school asked to remove them. Now nine sections are open to everybody from the first day: letters, words, listening, speaking, reading, writing, grammar, dialogue and exam. Coins never unlock study.

- A section shows its own exercises only. The page, the list and the server all take the kind from the address, so a listening exercise does not exist inside speaking.
- An exercise with questions counts as finished from 60% (`practice.passPercent`) and can be repeated without limit. A voice or a text counts as finished when it is sent.
- Each exercise pays once. Its key in the ledger is made of the exercise and the student, so repeating it, or sending the same answers in parallel, pays nothing more.
- The level (Pre-A1 to C1) on an exercise is only a hint; it locks nothing.

## Repetition of words

Boxes of 1, 2, 4, 8 and 16 days. “Know” moves a word one box up, “not sure” keeps it, “don't know” returns it to the first box. At most 30 cards a day (50 with Premium).

## How it stays honest

- Rewards are decided only on the server. The browser sends actions (answers, keystrokes), never results.
- Every entry has a reason, a source and a unique key, for example `lesson:<id>:<user>`. The same request sent twice pays once; this is tested with parallel requests.
- A balance cannot go below zero: the database refuses it.
- Corrections are new entries. Nothing is edited or deleted.
- A nightly job compares every balance with the sum of its entries and writes an error to the log when they differ.
- Premium gives cards, questions to the tutor, a monthly shield and clothes. It gives no coins, XP or places.
