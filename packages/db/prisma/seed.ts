/** Fictional SAMPLE data. Safe to run again. Refuses to touch a production database unless FORCE_SEED=1. */
import { dayKey, economyConfig, weekdayIndex } from '@voyage/shared';
import { createDb, markAttendance, postLedger, recordManualPayment, type Staff } from '../src';
import { seedContent } from './content';
import { seedCampus } from './content/campus';
import { seedCatalog } from './content/catalog';
import { createAccount, dressStudents, lessonsOf, PARENT, PEOPLE, STAFF, studentAccount, studyLesson } from './content/people';

if (process.env.NODE_ENV === 'production' && process.env.FORCE_SEED !== '1') throw new Error('Seeding is disabled in production');
const db = createDb(process.env.DATABASE_URL ?? '');
const DAY = 86_400_000;

const branch = await db.branch.upsert({ where: { name: 'Namuna filiali' }, update: {}, create: { name: 'Namuna filiali', address: 'SAMPLE' } });
const staffRows = [];
for (const person of STAFF) staffRows.push(await createAccount(db, branch.id, person));
const [boss, , ...teachers] = staffRows as [(typeof staffRows)[number], ...typeof staffRows];
const parent = await createAccount(db, branch.id, PARENT);
const students = [];
for (const [index, person] of PEOPLE.entries()) students.push(await createAccount(db, branch.id, studentAccount(person, index)));
await db.parentLink.createMany({ data: [{ parentId: parent.id, childId: students[0]!.id }], skipDuplicates: true });

const [kidsId, everydayId] = (await seedContent(db)) as [string, string];
await seedCatalog(db);

// Three groups of four students with a timetable around today.
const today = Date.parse(`${dayKey(new Date())}T00:00:00+05:00`);
const plan = [
  { code: 'KIDS-1', courseId: kidsId, teacher: teachers[0]!, weekdays: [0, 2, 4], startTime: '15:00', minutes: 60 },
  { code: 'A1-1', courseId: everydayId, teacher: teachers[0]!, weekdays: [0, 2, 4], startTime: '17:00', minutes: 90 },
  { code: 'A1-2', courseId: everydayId, teacher: teachers[1]!, weekdays: [1, 3, 5], startTime: '17:00', minutes: 90 },
];
for (const [g, { teacher, ...row }] of plan.entries()) {
  const group = await db.group.upsert({
    where: { code: row.code },
    update: {},
    create: { ...row, branchId: branch.id, teacherId: teacher.id, monthlySom: 600_000 },
  });
  const members = students.slice(g * 4, g * 4 + 4);
  await db.enrollment.createMany({ data: members.map((member) => ({ userId: member.id, groupId: group.id })), skipDuplicates: true });
  if (await db.lessonSession.count({ where: { groupId: group.id } })) continue;

  const staff: Staff = { id: teacher.id, role: 'TEACHER', branchId: branch.id };
  const lessons = await lessonsOf(db, row.courseId);
  const days = Array.from({ length: 36 }, (_, index) => new Date(today + (index - 12) * DAY)).filter((day) => row.weekdays.includes(weekdayIndex(day)));
  for (const [index, day] of days.entries()) {
    const startsAt = new Date(`${dayKey(day)}T${row.startTime}:00+05:00`);
    const endsAt = new Date(startsAt.getTime() + row.minutes * 60_000);
    const session = await db.lessonSession.create({
      data: { groupId: group.id, lessonId: lessons[Math.min(index, lessons.length - 1)]!.id, startsAt, endsAt },
    });
    if (endsAt > new Date()) continue;
    for (const [i, member] of members.entries())
      await markAttendance(db, staff, { sessionId: session.id, userId: member.id, state: (i + index) % 7 === 3 ? 'ABSENT' : 'PRESENT' }, economyConfig);
  }
  // Every student has finished a different number of lessons.
  for (const [i, member] of members.entries()) {
    if (member.placement === 'NEEDED') continue;
    for (const lesson of lessons.slice(0, i + (g === 0 ? 0 : 1))) await studyLesson(db, member.id, lesson, i % 2);
  }
}
for (const [index, { id: userId }] of students.entries())
  await db.$transaction((tx) =>
    postLedger(tx, { userId, currency: 'COIN', amount: 60 + ((index * 37) % 90), reason: 'TEACHER', note: 'SAMPLE', key: `seed:coin:${userId}` }),
  );
// Some of the invented students have paid for this month, so the front desk shows both paid and open tuition.
for (const [index, number] of [2, 3, 6, 7, 9].entries()) {
  const userId = students[number - 1]!.id;
  const paidAt = new Date(Math.max(Date.parse(`${dayKey(new Date()).slice(0, 7)}-01T05:00:00Z`), today + 5 * 3_600_000 - index * 2 * DAY));
  await recordManualPayment(db, boss, { userId, amountSom: 600_000, note: 'SAMPLE', requestKey: `seed:${userId}` }, economyConfig, paidAt);
}

await seedCampus(
  db,
  branch.id,
  students.map((row) => row.id),
);
// The first and the last student keep the plain fox.
await dressStudents(
  db,
  students.slice(1, -1).map((row) => row.id),
);
console.log(
  `Seeded: ${await db.user.count()} accounts, ${await db.lesson.count()} lessons, ${await db.word.count()} words, ${await db.placementQuestion.count()} placement questions`,
);
await db.$disconnect();
