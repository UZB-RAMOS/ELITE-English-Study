# Assumptions

Everything the order did not say and that was decided to continue. The school can change each of them.

| No. | ASSUMPTION                                                                                                                                       | Where to change                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 1   | Tracks KIDS (Pre-A1 to A2) and GENERAL (A1 to C1); a course has modules, blocks and lessons                                                      | Staff panel, content                                          |
| 2   | Premium costs 49 000 / 129 000 / 449 000 soʻm for 1 / 3 / 12 months. The real price is unknown                                                   | `packages/shared/economy.config.ts`                           |
| 3   | The quiz opens after half of the study steps (theory, materials, audio). Tasks do not count, because a student does them after the quiz          | `quizOpensAt`, `packages/db/src/learning.ts`                  |
| 4   | The placement level only chooses which exercise is offered first. Every section stays open, and coins never unlock study (request of 2026-12-24) | `nearestTask`, `packages/db/src/practice.ts`                  |
| 5   | Leaderboard tabs: overall, season, group, branch, typing, battle                                                                                 | `apps/web/lib/rating.ts`                                      |
| 6   | Attendance: one coin when the student checks in, two when the teacher confirms                                                                   | Economy settings                                              |
| 7   | “Learned” means correct on three different review days                                                                                           | `srs.learnedAfter`                                            |
| 8   | Battle: 500 points for a correct answer plus up to 500 for speed. Leaving pays nothing                                                           | `apps/realtime/src`                                           |
| 9   | Grand Prix: 52 weekly stages, three tries a day, points 25-18-15-12-10-8-6-4-2-1                                                                 | `prix` in the economy settings                                |
| 10  | Teachers see how often a student uses the tutor, not the text                                                                                    | `TUTOR_TRANSCRIPTS=1`                                         |
| 11  | Contest pictures are public during voting. A contest voice is heard only by the team, its teachers and administrators                            | `packages/db/src/practice.ts`                                 |
| 12  | Public pages show the display name the student chose. The certificate has the full name                                                          | Profile, privacy                                              |
| 13  | One report hides a blog post until a teacher looks at it                                                                                         | `blog.reportsToHide`                                          |
| 14  | Parental consent is a mark that staff set after the school received the paper. The policy text comes from the school                             | Staff panel, user                                             |
| 15  | Recordings are erased after 90 days                                                                                                              | `recordings.keepDays`                                         |
| 16  | New lists of rooms, matches and races need only one realtime process                                                                             | [ARCHITECTURE.md](ARCHITECTURE.md)                            |
| 17  | MinIO in Docker Compose is the build of Chainguard, because the official images are no longer public                                             | `docker-compose.yml`                                          |
| 18  | Terms, privacy and contact texts are samples and need a lawyer before the launch                                                                 | Staff panel, site texts                                       |
| 19  | Prices, groups and times are not on the site, because the school has not given them. The front page asks visitors to write to Telegram           | `landing` in `apps/web/messages`                              |
| 20  | The school has not named a rule for student IDs. The front desk suggests `EL` and the next free number, and the administrator can change it      | `packages/db/src/office.ts`, `loginPrefix` in `brand.ts`      |
| 21  | Tuition is counted from the month a student joined the group; every started month costs the full fee of the group                                | `owed` in `packages/db/src/payments.ts`                       |
| 22  | A voice or a written text pays when it is sent, not when it is marked, so a student does not wait for the teacher. One text or voice pays once   | `saveRecording`, `saveWriting`, `packages/db/src/practice.ts` |
| 23  | “Certificate” is not a section, because there is nothing to exercise in it. Certificates come from finished courses                              | `PRACTICE_KINDS`, `packages/shared/src/learning.ts`           |
| 24  | Exercises in the nine sections are SAMPLE content written for this project. The school checks or replaces them                                   | `packages/db/prisma/content/sections.ts`, `practice.ts`       |
