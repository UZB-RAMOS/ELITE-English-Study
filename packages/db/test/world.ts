import { randomUUID } from 'node:crypto';
import { createDb, type Db, type Role, type Staff } from '../src';

/** Fresh rows for every test, so files can share one database. */
export const factory = (db: Db) => {
  const branch = () => db.branch.create({ data: { name: randomUUID() } });
  const user = (role: Role = 'STUDENT', branchId: string | null = null, extra: { cefr?: 'A1' | 'B1'; placement?: 'DONE' | 'NEEDED' } = {}) => {
    const login = randomUUID();
    return db.user.create({
      data: {
        login,
        loginKey: login,
        passwordHash: 'x',
        role,
        surname: 'Demo',
        name: 'A',
        nameKey: login,
        publicName: `A ${login.slice(0, 6)}`,
        branchId,
        ...extra,
      },
    });
  };
  const titles = (text: string) => ({ titleUz: text, titleRu: text, titleEn: text });
  const question = (order: number) => ({ order, type: 'SINGLE' as const, prompt: '?', options: ['a', 'b'], answers: ['1'] });
  const step = (order: number) => ({ order, type: 'THEORY' as const, ...titles('T') });
  /** One course of three lessons: a quiz after two study steps, a reading lesson, a short quiz with two attempts. */
  const school = async (track: 'KIDS' | 'GENERAL' = 'GENERAL') => {
    const home = await branch();
    const [student, teacher] = [await user('STUDENT', home.id), await user('TEACHER', home.id)];
    const course = await db.course.create({
      data: {
        slug: randomUUID(),
        ...titles('Course'),
        track,
        level: 'A1',
        modules: {
          create: {
            order: 1,
            ...titles('M1'),
            lessons: {
              create: [
                {
                  order: 1,
                  ...titles('L1'),
                  elements: { create: [step(1), step(2)] },
                  quiz: { create: { questions: { create: [1, 2, 3, 4, 5].map(question) } } },
                },
                { order: 2, ...titles('L2'), elements: { create: [step(1)] }, assignments: { create: { ...titles('H'), type: 'UPLOAD' } } },
                { order: 3, ...titles('L3'), quiz: { create: { maxAttempts: 2, questions: { create: [question(1)] } } } },
              ],
            },
          },
        },
      },
      include: {
        modules: {
          include: {
            lessons: {
              orderBy: { order: 'asc' },
              include: { quiz: { include: { questions: true } }, elements: { orderBy: { order: 'asc' } }, assignments: true },
            },
          },
        },
      },
    });
    const group = await db.group.create({
      data: {
        code: randomUUID(),
        courseId: course.id,
        branchId: home.id,
        teacherId: teacher.id,
        weekdays: [0, 2],
        startTime: '16:20',
        monthlySom: 600_000,
        enrollments: { create: { userId: student.id } },
      },
    });
    const lessons = course.modules[0]!.lessons;
    const staff: Staff = { id: teacher.id, role: 'TEACHER', branchId: home.id };
    return { home, student, teacher, staff, course, group, lessons };
  };
  return { branch, user, titles, school };
};
export const open = (url: string) => {
  const db = createDb(url);
  return { db, ...factory(db) };
};
export const word = (lemma: string, order: number) => ({
  lemma,
  order,
  ipa: 'x',
  partOfSpeech: 'noun',
  meaningUz: lemma,
  meaningRu: lemma,
  example: `We see the ${lemma} again today.`,
  level: 'A1' as const,
});
