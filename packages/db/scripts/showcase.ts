/**
 * A SAMPLE school with half a year of history, to show the site to a visitor. Every person, sum and mark in it is invented.
 * It lives in a database of its own, whose name ends in `_showcase`, and is built again on the first start of every day, so that
 * “today” is always today. The new one is built next to the old one: when something fails, yesterday's school still opens.
 */
import { execFileSync } from 'node:child_process';
import { mock } from 'node:test';
import path from 'node:path';
import { dayKey, economyConfig, shiftMonth, weekdayIndex, type Cefr, type QuizSection } from '@voyage/shared';
import { Client } from 'pg';
import { seedContent } from '../prisma/content';
import { seedCampus } from '../prisma/content/campus';
import { seedCatalog } from '../prisma/content/catalog';
import { createAccount, dressStudents, lessonsOf, PARENT, PEOPLE, STAFF, studentAccount, studyLesson, type Person } from '../prisma/content/people';
import {
  createDb,
  createPost,
  markAttendance,
  questionsOf,
  recordManualPayment,
  requestExtraClass,
  reviewHomework,
  reviewWriting,
  saveWriting,
  setFlag,
  setParentConsent,
  submitAnswers,
  submitHomework,
  type Db,
  type Staff,
} from '../src';
import type { Group } from '../src/generated/prisma/client';

const root = path.resolve(import.meta.dirname, '..');
const url = new URL(process.env.DATABASE_URL ?? '');
const name = url.pathname.slice(1);
if (!/^\w+_showcase$/.test(name)) throw new Error('DATABASE_URL must point at a database whose name ends in _showcase');
const DAY = 86_400_000;
const HOUR = 3_600_000;
const MONTHLY = 600_000;

/** Always the same “random” numbers, so the school looks alike on every day. */
let seed = 20_261;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const between = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));

const MORE: Person[] = [
  ['Matnov', 'Aziz', 'PRE_A1'],
  ['Jumlayeva', 'Laylo', 'PRE_A1'],
  ['Kutubxonov', 'Doniyor', 'PRE_A1'],
  ['Inshoyeva', 'Madina', 'PRE_A1'],
  ['Ertakova', 'Soliha', 'PRE_A1'],
  ['Hikoyatov', 'Asad', 'PRE_A1'],
  ['Mashqov', 'Ibrohim', 'PRE_A1'],
  ['Sinfova', 'Robiya', 'PRE_A1'],
  ['Xaritayev', 'Samandar', 'PRE_A1'],
  ['Qogʻozova', 'Mubina', 'A1'],
  ['Tovushev', 'Kamron', 'A1'],
  ['Talaffuzova', 'Nozima', 'A1'],
  ['Nutqov', 'Shohruh', 'A1'],
  ['Imtihonov', 'Farrux', 'A1'],
  ['Natijayeva', 'Dildora', 'A1'],
  ['Alifboyev', 'Ulugʻbek', 'A1'],
  ['Doskayeva', 'Kamola', 'A1'],
  ['Ruchkayev', 'Jahongir', 'A1'],
  ['Partayev', 'Sanjar', 'A1'],
  ['Gazetayeva', 'Shahnoza', 'A1'],
  ['Jadvalov', 'Mirzo', 'A2'],
  ['Lavhayeva', 'Feruza', 'A2'],
  ['Sarlavhayev', 'Abror', 'A2'],
  ['Globusov', 'Humoyun', 'A2'],
  ['Nuqtayeva', 'Gulnoza', 'A2'],
  ['Imloyev', 'Rustam', 'A2'],
  ['Rasmova', 'Sabina', 'A2'],
  ['Topshiriqov', 'Behruz', 'A2'],
];
/** Course: 0 is for children, 1 is everyday English, 2 is speaking. The members are numbers of students. */
const GROUPS = [
  { code: 'KIDS-1', course: 0, teacher: 0, weekdays: [0, 2, 4], startTime: '09:00', minutes: 60, members: [1, 2, 3, 4, 13, 14, 15] },
  { code: 'KIDS-2', course: 0, teacher: 2, weekdays: [1, 3, 5], startTime: '09:00', minutes: 60, members: [16, 17, 18, 19, 20, 21] },
  { code: 'A1-1', course: 1, teacher: 0, weekdays: [0, 2, 4], startTime: '15:00', minutes: 90, members: [5, 6, 7, 8, 22, 23, 24] },
  { code: 'A1-2', course: 1, teacher: 1, weekdays: [1, 3, 5], startTime: '15:00', minutes: 90, members: [9, 10, 11, 12, 25, 26, 27] },
  { code: 'A1-3', course: 1, teacher: 2, weekdays: [0, 2, 4], startTime: '17:00', minutes: 90, members: [28, 29, 30, 31, 32] },
  { code: 'A2-1', course: 2, teacher: 1, weekdays: [1, 3, 5], startTime: '17:00', minutes: 90, members: [33, 34, 35, 36, 37, 38, 39, 40] },
];
/** How many students started in each of the last six months, the current one last. */
const STARTED = [14, 5, 8, 6, 4, 3];
/** Months that these students have not paid for, counted back from the current one. */
const UNPAID = new Map([
  [5, 2],
  [10, 1],
  [19, 1],
  [26, 1],
  [31, 1],
  [36, 1],
]);
/** Jasur stopped coming: the one student whom the director should call today. */
const LOST = 5;
/** An exercise student01 has never done, so there is always one that still pays coins when the site is shown. */
const UNTOUCHED = 'at-the-library';
/** Hardly ever practise at home. */
const QUIET = [19, 26, 31];
const WRITINGS: [student: number, slug: string, daysAgo: number, grade: number | null, text: string][] = [
  [
    6,
    'an-invitation',
    6,
    92,
    'Hi Nilufar! I invite you to my birthday party. It is on Saturday at four o’clock at my house. We will play games, eat a big cake and listen to music. Please come! Malika',
  ],
  [
    7,
    'last-weekend',
    4,
    84,
    'Last weekend I was at my grandparents’ house with my brother. On Saturday we helped my grandfather in the garden. On Sunday we watched a film and played chess. It was a good weekend.',
  ],
  [
    8,
    'last-weekend',
    1,
    null,
    'Last weekend I was in the park with my sister. We walked, took photos and ate ice cream. On Sunday I read my English book and learned ten new words. I was very happy.',
  ],
  [
    34,
    'a-missed-lesson',
    1,
    null,
    'Dear teacher, I am sorry that I missed the lesson on Tuesday. I had a cold and a high temperature, so I stayed at home. I feel better now and I will come to the next lesson. Could you please tell me what the homework is? Thank you for your help. Best regards, Feruza',
  ],
  [
    39,
    'a-place-to-eat',
    0,
    null,
    'There is a small café near my school and I like it very much. The food is fresh and simple: soup, salads and warm bread. It is not expensive, so many students go there after lessons. The people who work there are friendly and quick. My advice is to come before one o’clock, because later there are no free tables.',
  ],
];

/** Answers to the homework “My day”. */
const HOMEWORK: [student: number, grade: number | null, text: string][] = [
  [
    6,
    95,
    'I get up at half past six. I have breakfast at seven. My lessons start at eight. I come home at two o’clock. I do my homework at four. I go to bed at ten.',
  ],
  [
    22,
    88,
    'I wake up at seven o’clock. At eight I go to school by bus. I have lunch at one. At three I have my English lesson. I play football at six. At nine I read a book.',
  ],
  [
    9,
    null,
    'I get up at seven. I wash my face and eat breakfast at quarter past seven. School starts at half past eight. I finish at one. In the evening I help my mother. I sleep at ten.',
  ],
  [
    7,
    null,
    'I get up at six o’clock and run in the park. At eight I go to college. I have lunch at half past twelve. At three I have English. I cook dinner at seven. I go to bed at eleven.',
  ],
];

/** One thing that happens at the school. Everything runs in the order of time through the services that the site itself uses. */
interface Happening {
  at: number;
  run: () => Promise<unknown>;
}

const fill = async (db: Db) => {
  const now = Date.now();
  const today = Date.parse(`${dayKey(new Date(now))}T00:00:00+05:00`);
  const courses = await seedContent(db);
  await seedCatalog(db);
  mock.timers.enable({ apis: ['Date'], now });
  const at = (day: number, clock: string) => Date.parse(`${dayKey(new Date(day))}T${clock}:00+05:00`);
  /** Some minute between two hours of the day. */
  const clock = (from: number, to: number) => `${String(between(from, to)).padStart(2, '0')}:${between(10, 59)}`;
  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(dayKey(new Date(now)).slice(0, 7), index - 5));
  const opening = Date.parse(`${months[0]}-01T09:00:00+05:00`);

  mock.timers.setTime(opening);
  const branch = await db.branch.create({ data: { name: 'Namuna filiali', address: 'SAMPLE' } });
  const staff = [];
  for (const person of [...STAFF, { login: 'teacher3', role: 'TEACHER' as const, surname: 'Namuna', name: 'Muallima' }])
    staff.push(await createAccount(db, branch.id, person));
  const [boss, manager, ...teachers] = staff as [(typeof staff)[number], (typeof staff)[number], ...typeof staff];
  const parent = await createAccount(db, branch.id, PARENT);
  // The unfinished parts of the product stay out of sight: a visitor should not take a placeholder for a working helper.
  await setFlag(db, boss, 'tutor', false);

  const people = [...PEOPLE, ...MORE];
  const groups: (Group & { members: number[]; lessons: Awaited<ReturnType<typeof lessonsOf>> })[] = [];
  for (const { course, teacher, members, ...row } of GROUPS) {
    const data = { ...row, courseId: courses[course]!, teacherId: teachers[teacher]!.id, branchId: branch.id, monthlySom: MONTHLY };
    groups.push({ ...(await db.group.create({ data })), members, lessons: await lessonsOf(db, data.courseId) });
  }
  const groupOf = (number: number) => groups.find((group) => group.members.includes(number))!;

  // The groups fill up side by side, so every month has beginners in every group. The first student keeps the oldest account.
  const queue = Array.from({ length: 8 }, (_, place) => GROUPS.flatMap((group) => group.members[place] ?? [])).flat();
  const newest = queue.splice(queue.indexOf(12), 1);
  queue.push(...newest);
  const joined = new Map<number, number>();
  let next = 0;
  for (const [month, count] of STARTED.entries())
    for (let i = 0; i < count; i += 1) {
      const first = Date.parse(`${months[month]}-01T00:00:00+05:00`);
      const last = month === 5 ? Math.max(0, Math.floor((today - first) / DAY) - 1) : 24;
      joined.set(queue[next++]!, at(first + between(0, Math.min(24, last)) * DAY, clock(10, 17)));
    }
  if (next !== people.length) throw new Error('The numbers of STARTED must add up to the number of students');

  const happenings: Happening[] = [];
  const plan = (when: number, run: Happening['run']) => {
    if (Number.isNaN(when)) throw new Error('A happening needs a real time');
    if (when < now) happenings.push({ at: when, run });
  };
  const ids = new Map<number, string>();
  const id = (number: number) => ids.get(number)!;
  for (const [index, person] of people.entries()) {
    const number = index + 1;
    const start = joined.get(number)!;
    const pay = (when: number, key: string) =>
      plan(when, () =>
        recordManualPayment(db, manager, { userId: id(number), amountSom: MONTHLY, note: 'SAMPLE', requestKey: `${key}:${number}` }, economyConfig, new Date()),
      );
    plan(start, async () => {
      const user = await createAccount(db, branch.id, studentAccount(person, index));
      ids.set(number, user.id);
      await db.enrollment.create({ data: { userId: user.id, groupId: groupOf(number).id } });
      if (groupOf(number).code.startsWith('KIDS')) await setParentConsent(db, manager, user.id, true);
    });
    const from = months.indexOf(dayKey(new Date(start)).slice(0, 7));
    for (const [month, key] of months.entries()) {
      if (month < from || month > 5 - (UNPAID.get(number) ?? 0)) continue;
      const first = Date.parse(`${key}-01T00:00:00+05:00`);
      // Two people have just been at the front desk, so the day has an income from the first minute.
      const late = month === 5 && month > from ? [17, 29].indexOf(number) : -1;
      if (late >= 0) pay(Math.max(today + 60_000, now - (25 + late * 50) * 60_000), key);
      else pay(month === from ? start + 10 * 60_000 : at(first + between(0, 9) * DAY, clock(9, 18)), key);
    }

    // Three weeks of practice at home. Some do it nearly every day, some now and then.
    const levels: Cefr[] = person[2] === 'PRE_A1' ? ['PRE_A1', 'A1'] : person[2] === 'A2' ? ['A2', 'A1', 'B1'] : ['A1', 'PRE_A1', 'A2'];
    const effort = number === 1 ? 1 : number === LOST ? 0 : QUIET.includes(number) ? 0.06 : 0.2 + random() * 0.5;
    if (!person[2]) continue;
    const tasks = (
      await db.practiceTask.findMany({ where: { active: true, lessonId: null, kind: { notIn: ['SPEAKING', 'WRITING'] } }, orderBy: { slug: 'asc' } })
    )
      .filter((task) => levels.includes(task.level))
      .map((task) => ({ task, place: levels.indexOf(task.level) + random() }))
      .filter(({ task }) => number !== 1 || task.slug !== UNTOUCHED)
      .sort((a, b) => a.place - b.place);
    let taken = 0;
    for (let day = 20; day >= 0; day -= 1)
      if (random() < effort)
        for (let i = number === 1 ? 1 : between(1, 2); i > 0 && taken < tasks.length; i -= 1) {
          const { task } = tasks[taken++]!;
          const when = at(today - day * DAY, clock(7, 20));
          if (when < start + DAY) continue;
          const answers = questionsOf(task).map(({ answer, options }) => (random() < 0.82 ? answer : (answer + 1) % options.length));
          plan(when, () => submitAnswers(db, id(number), task.kind as QuizSection, task.slug, answers, economyConfig, new Date()));
        }
  }
  plan(joined.get(1)! + HOUR, () => db.parentLink.create({ data: { parentId: parent.id, childId: id(1) } }));

  for (const [index, group] of groups.entries()) {
    const teacher: Staff = { id: group.teacherId!, role: 'TEACHER', branchId: branch.id };
    const days = Array.from({ length: 56 }, (_, day) => today + (day - 35) * DAY).filter((day) => group.weekdays.includes(weekdayIndex(new Date(day))));
    for (const [lesson, day] of days.entries()) {
      const startsAt = at(day, group.startTime);
      const endsAt = startsAt + group.minutes * 60_000;
      const session = await db.lessonSession.create({
        data: {
          groupId: group.id,
          lessonId: group.lessons[Math.floor((lesson + index) / 2) % group.lessons.length]!.id,
          startsAt: new Date(startsAt),
          endsAt: new Date(endsAt),
        },
      });
      for (const number of group.members) {
        if (joined.get(number)! > startsAt) continue;
        const away = number === LOST ? day > today - 14 * DAY : random() < [0.05, 0.12, 0.08, 0.1, 0.18, 0.06][index]!;
        const state = away ? (number !== LOST && random() < 0.3 ? 'EXCUSED' : 'ABSENT') : 'PRESENT';
        plan(endsAt - 5 * 60_000, () => markAttendance(db, teacher, { sessionId: session.id, userId: id(number), state }, economyConfig));
      }
    }
    // One lesson of the course after another, a few days apart.
    for (const [place, number] of group.members.entries()) {
      if (!people[number - 1]![2] || number === LOST) continue;
      const done = number === 1 || HOMEWORK.some(([student]) => student === number) ? group.lessons.length - 1 : between(1, Math.min(5, group.lessons.length));
      for (const [step, lesson] of group.lessons.slice(0, done).entries()) {
        const when = Math.max(joined.get(number)! + HOUR, today - ((done - step) * 4 - (number % 4)) * DAY + (19 * 60 + place) * 60_000);
        plan(when + step * 60_000, () => studyLesson(db, id(number), lesson, step % 2));
      }
    }
  }

  for (const [number, slug, daysAgo, grade, text] of WRITINGS) {
    const sent = daysAgo ? at(today - daysAgo * DAY, '19:20') : Math.max(today + 60_000, now - 70 * 60_000);
    let writing = '';
    plan(sent, async () => (writing = (await saveWriting(db, id(number), slug, text, economyConfig, new Date())).id));
    if (grade === null) continue;
    const teacher: Staff = { id: groupOf(number).teacherId!, role: 'TEACHER', branchId: branch.id };
    const review = { state: 'GRADED' as const, grade, comment: 'Yaxshi ish! Fikrlar aniq, gaplar toʻgʻri tuzilgan.', rubric: {}, remarks: [], replyKey: null };
    plan(sent + 20 * HOUR, () => reviewWriting(db, teacher, writing, review));
  }
  const { id: assignmentId } = await db.assignment.findFirstOrThrow({ where: { titleEn: 'My day' } });
  for (const [index, [number, grade, text]] of HOMEWORK.entries()) {
    const sent = at(today - Math.max(1, 3 - index) * DAY, `20:${15 + index}`);
    let work = '';
    plan(sent, async () => (work = (await submitHomework(db, id(number), { assignmentId, text, link: null, file: null }, economyConfig, new Date())).id));
    if (grade === null) continue;
    const teacher: Staff = { id: groupOf(number).teacherId!, role: 'TEACHER', branchId: branch.id };
    const review = { state: 'GRADED' as const, grade, comment: 'Vaqtlar toʻgʻri yozilgan. Barakalla!', rubric: {}, audioKey: null };
    plan(sent + 14 * HOUR, () => reviewHomework(db, teacher, work, review, economyConfig));
  }
  plan(now - 3 * HOUR, () => requestExtraClass(db, id(24), { topic: 'Past Simple', startsAt: new Date(at(today + 2 * DAY, '16:00')) }, new Date()));
  plan(now - 2 * HOUR, () => {
    const body = 'My cat is white and small. Her name is Snow. She likes milk and my bed!';
    return createPost(db, id(14), { title: 'My cat', body, themed: false, link: null, files: [] }, economyConfig, new Date());
  });

  for (const { at: when, run } of happenings.sort((a, b) => a.at - b.at)) {
    mock.timers.setTime(when);
    await run();
  }
  mock.timers.setTime(now);
  const students = people.map((_, index) => id(index + 1));
  // The posts of the campus come from the end of the list.
  await seedCampus(db, branch.id, students);
  await dressStudents(db, students.slice(1));
  await db.notification.updateMany({ where: { createdAt: { lt: new Date(today - DAY) } }, data: { readAt: new Date(now) } });
  mock.timers.reset();
  return { students: students.length, happenings: happenings.length };
};

const admin = new URL(url);
admin.pathname = '/postgres';
const client = new Client({ connectionString: admin.href });
await client.connect();
/** Raise the number when the school changes, so a school that was already built today is built again. */
// The day begins at six in the morning: a school built just after midnight would show a day in which nothing has happened yet.
const stamp = `${dayKey(new Date(Date.now() - 6 * HOUR))} v3`;
const { rows } = await client.query<{ comment: string | null }>("SELECT shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = $1", [
  name,
]);
const fresh = rows[0]?.comment === stamp;
if (process.argv.includes('--check')) process.exitCode = fresh ? 0 : 1;
else if (fresh && !process.argv.includes('--fresh')) console.log('The sample school is ready');
else {
  const started = performance.now();
  const draft = new URL(url);
  draft.pathname = `/${name}_next`;
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}_next" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}_next"`);
    // Invented data can be built again at any time, so nothing waits for the disk.
    await client.query(`ALTER DATABASE "${name}_next" SET synchronous_commit = off`);
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      cwd: root,
      env: { ...process.env, DATABASE_URL: draft.href },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const db = createDb(draft.href);
    const result = await fill(db).finally(() => db.$disconnect());
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`ALTER DATABASE "${name}_next" RENAME TO "${name}"`);
    await client.query(`COMMENT ON DATABASE "${name}" IS '${stamp}'`);
    console.log(`The sample school is ready: ${result.students} students, ${result.happenings} events, ${Math.round((performance.now() - started) / 1000)} s`);
  } catch (error) {
    if (!rows.length) throw error;
    console.error('The sample school could not be built again, so the previous one stays.', error);
  }
}
await client.end();
