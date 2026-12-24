/** Fictional SAMPLE data. Safe to run again. Refuses to touch a production database unless FORCE_SEED=1. */
import { dayKey, economyConfig, publicNameOf, searchKey, weekdayIndex, type Cefr } from '@voyage/shared';
import { hash } from '@node-rs/argon2';
import { createDb, finishReadingLesson, markAttendance, postLedger, recordManualPayment, submitQuiz, viewElement, type Role, type Staff } from '../src';
import { seedContent } from './content';
import { seedCampus } from './content/campus';
import { seedCatalog } from './content/catalog';

if (process.env.NODE_ENV === 'production' && process.env.FORCE_SEED !== '1') throw new Error('Seeding is disabled in production');
const db = createDb(process.env.DATABASE_URL ?? '');
/** Development only, documented in README.md. */
const DEMO_PASSWORD = 'voyage-demo-2026';
const DAY = 86_400_000;

const branch = await db.branch.upsert({ where: { name: 'Namuna filiali' }, update: {}, create: { name: 'Namuna filiali', address: 'SAMPLE' } });
const passwordHash = await hash(DEMO_PASSWORD);
interface Account {
  login: string;
  role: Role;
  surname: string;
  name: string;
  phone?: string;
  cefr?: Cefr;
}
/** Invented names: every surname is made from a word of the classroom. */
const account = ({ login, role, surname, name, phone, cefr }: Account) =>
  db.user.upsert({
    where: { loginKey: searchKey(login) },
    update: {},
    create: {
      login,
      loginKey: searchKey(login),
      role,
      surname,
      name,
      nameKey: searchKey(`${surname} ${name}`),
      publicName: publicNameOf({ surname, name, nameMode: 'INITIAL', nickname: null }),
      branchId: branch.id,
      passwordHash,
      phone,
      cefr,
      placement: role !== 'STUDENT' ? 'SKIPPED' : cefr ? 'DONE' : 'NEEDED',
    },
  });
const boss = await account({ login: 'admin', role: 'SUPER_ADMIN', surname: 'Namuna', name: 'Direktor' });
await account({ login: 'manager', role: 'BRANCH_ADMIN', surname: 'Namuna', name: 'Menejer' });
const teachers = [
  await account({ login: 'teacher', role: 'TEACHER', surname: 'Namuna', name: 'Ustoz' }),
  await account({ login: 'teacher2', role: 'TEACHER', surname: 'Namuna', name: 'Murabbiy' }),
];
const parent = await account({ login: 'parent', role: 'PARENT', surname: 'Kitobova', name: 'Namuna' });
const people: [surname: string, name: string, cefr?: Cefr][] = [
  ['Kitobova', 'Aziza', 'PRE_A1'],
  ['Daftarov', 'Bekzod', 'PRE_A1'],
  ['Qalamov', 'Diyor', 'A1'],
  ['Sahifayeva', 'Sevinch', 'PRE_A1'],
  ['Lugʻatov', 'Jasur', 'A1'],
  ['Darsova', 'Malika', 'A1'],
  ['Bilimov', 'Otabek', 'A2'],
  ['Harfiyeva', 'Nilufar', 'A1'],
  ['Savolov', 'Sardor', 'A1'],
  ['Javobova', 'Zarina', 'A2'],
  ['Maktabov', 'Temur', 'A1'],
  // The last one shows the first sign-in: the placement test is still ahead.
  ['Varaqov', 'Islom'],
];
const students = [];
for (const [index, [surname, name, cefr]] of people.entries()) {
  const login = `student${String(index + 1).padStart(2, '0')}`;
  // 00 is not a mobile code, so the number cannot belong to anybody.
  students.push(await account({ login, role: 'STUDENT', surname, name, cefr, ...(index === 0 && { phone: '+998000000001' }) }));
}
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
  const lessons = await db.lesson.findMany({
    where: { module: { courseId: row.courseId } },
    orderBy: [{ module: { order: 'asc' } }, { order: 'asc' }],
    include: { elements: { select: { id: true } }, quiz: { include: { questions: { orderBy: { order: 'asc' } } } } },
  });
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
  // Every student has finished a different number of lessons through the same services that the site uses.
  for (const [i, member] of members.entries()) {
    if (member.placement === 'NEEDED') continue;
    for (const lesson of lessons.slice(0, i + (g === 0 ? 0 : 1))) {
      for (const { id } of lesson.elements) await viewElement(db, member.id, id, economyConfig);
      if (!lesson.quiz) {
        await finishReadingLesson(db, member.id, lesson.id, economyConfig);
        continue;
      }
      const wrong = i % 2;
      // A written answer is one text, even when the question accepts several.
      const right = ({ type, answers }: { type: string; answers: string[] }) => (type === 'SHORT' || type === 'ORDER' ? answers.slice(0, 1) : answers);
      const answers = Object.fromEntries(lesson.quiz.questions.map((question, n) => [question.id, n < wrong ? ['9'] : right(question)]));
      await submitQuiz(db, member.id, lesson.id, answers, economyConfig);
    }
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
// The invented students look different, so the ratings and the lists show what a hero can be. The first and the last one keep the plain fox.
// What costs coins is entered as a present, because only owned things can be worn. A hero that somebody has already dressed stays as it is.
const looks: [character: string, background: string, ...outfit: string[]][] = [
  ['explorer', 'classroom', 'cap', 'backpack'],
  ['guide', 'library', 'glasses', 'book'],
  ['robot', 'city', 'headphones'],
  ['owl', 'classroom', 'glasses', 'scarf'],
  ['cat', 'mountains', 'beanie'],
  ['explorer', 'market', 'doppi', 'jacket'],
  ['guide', 'beach', 'sunhat'],
  ['robot', 'beach', 'partyhat', 'scarf'],
  ['guide', 'sunset', 'cape', 'medal'],
  ['fox', 'mountains', 'headphones', 'hoodie'],
];
for (const [index, [character, background, ...outfit]] of looks.entries()) {
  const userId = students[index + 1]!.id;
  if (await db.heroLoadout.findUnique({ where: { userId } })) continue;
  const look = { characterSku: `char-${character}`, backgroundSku: `bg-${background}`, outfitSkus: outfit.map((key) => `fit-${key}`) };
  const products = await db.product.findMany({
    where: { sku: { in: [look.characterSku, look.backgroundSku, ...look.outfitSkus] } },
    select: { id: true, sku: true },
  });
  await db.purchase.createMany({
    data: products.map(({ id, sku }) => ({
      code: `S${String(index + 2).padStart(2, '0')}-${sku}`,
      requestKey: `seed:${userId}:${sku}`,
      userId,
      productId: id,
      price: 0,
    })),
    skipDuplicates: true,
  });
  await db.heroLoadout.create({ data: { userId, ...look } });
}
console.log(
  `Seeded: ${await db.user.count()} accounts, ${await db.lesson.count()} lessons, ${await db.word.count()} words, ${await db.placementQuestion.count()} placement questions`,
);
await db.$disconnect();
