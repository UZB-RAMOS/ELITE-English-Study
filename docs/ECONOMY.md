# Economy

All numbers are in [`packages/shared/economy.config.ts`](../packages/shared/economy.config.ts), checked by a schema at start. They change through code review; the staff panel shows them read-only.

| Currency      | Earned by                        | Spent on                                |
| ------------- | -------------------------------- | --------------------------------------- |
| `COIN`        | Attendance, lessons, daily goals | Shop, streak shield, opening a step     |
| `XP`          | Learning                         | Never spent. Opens steps, rates seasons |
| `BATTLE_BOLT` | Battle                           | Emotions in Battle                      |

## Rewards

| For                          | COIN                                                            | XP                                       |
| ---------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| Attendance                   | 1 for the check-in, 2 in all when the teacher confirms          |                                          |
| Lesson quiz                  | up to 15, by the best score                                     | up to 40, once, at the first pass (60%)  |
| Flashcard session            | 2 a day                                                         | 20 a day                                 |
| Listening, speaking, writing |                                                                 | 15, 15, 20 for a passed task             |
| Daily trio                   | 1 for each task and 2 more for all three                        |                                          |
| Streak                       | 1 a day from day 2, 2 from day 15, 3 from day 30                |                                          |
| Lesson survey                | 1                                                               |                                          |
| Telegram channel (once)      | 30                                                              |                                          |
| Season, places 1 to 3        | 300, 200, 70                                                    |                                          |
| Contest, places 1 to 3       | 200, 150, 100 for each member, or the prizes of the contest     |                                          |
| Word game, typed story       |                                                                 | 8 for 5 games a day; 5 for 5 texts a day |
| Battle                       | bolts: 15 win, 3 loss, 5 flawless, first win of the day doubled | 1 for each correct answer                |
| Teacher's bonus              | with a written reason, at most 100 a day for one student        |                                          |

Lessons pay at most 200 coins a day. Battle pays at most 300 bolts a day.

## Steps

Total XP that opens step 1 to 10: 0, 100, 250, 450, 790, 1 200, 1 800, 2 600, 3 600, 5 000. The next step can also be opened for 10 coins (`allowCoinLevelSkip`).

## Repetition of words

Boxes of 1, 2, 4, 8 and 16 days. “Know” moves a word one box up, “not sure” keeps it, “don't know” returns it to the first box. At most 30 cards a day (50 with Premium).

## How it stays honest

- Rewards are decided only on the server. The browser sends actions (answers, keystrokes), never results.
- Every entry has a reason, a source and a unique key, for example `lesson:<id>:<user>`. The same request sent twice pays once; this is tested with parallel requests.
- A balance cannot go below zero: the database refuses it.
- Corrections are new entries. Nothing is edited or deleted.
- A nightly job compares every balance with the sum of its entries and writes an error to the log when they differ.
- Premium gives cards, questions to the tutor, a monthly shield and clothes. It gives no coins, XP or places.
