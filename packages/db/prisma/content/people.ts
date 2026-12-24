import { economyConfig, publicNameOf, searchKey, type Cefr } from '@voyage/shared';
import { hash } from '@node-rs/argon2';
import { finishReadingLesson, submitQuiz, viewElement, type Db, type Role } from '../../src';

/** Development only, documented in README.md. */
const DEMO_PASSWORD = 'voyage-demo-2026';

export interface Account {
  login: string;
  role: Role;
  surname: string;
  name: string;
  phone?: string;
  cefr?: Cefr;
}
/** Invented names: every surname is made from a word of the classroom. */
export const createAccount = async (db: Db, branchId: string, { login, role, surname, name, phone, cefr }: Account) => {
  const loginKey = searchKey(login);
  return (
    (await db.user.findUnique({ where: { loginKey } })) ??
    db.user.create({
      data: {
        login,
        loginKey,
        role,
        surname,
        name,
        nameKey: searchKey(`${surname} ${name}`),
        publicName: publicNameOf({ surname, name, nameMode: 'INITIAL', nickname: null }),
        branchId,
        passwordHash: await hash(DEMO_PASSWORD),
        phone,
        cefr,
        placement: role !== 'STUDENT' ? 'SKIPPED' : cefr ? 'DONE' : 'NEEDED',
      },
    })
  );
};
export const STAFF: Account[] = [
  { login: 'admin', role: 'SUPER_ADMIN', surname: 'Namuna', name: 'Direktor' },
  { login: 'manager', role: 'BRANCH_ADMIN', surname: 'Namuna', name: 'Menejer' },
  { login: 'teacher', role: 'TEACHER', surname: 'Namuna', name: 'Ustoz' },
  { login: 'teacher2', role: 'TEACHER', surname: 'Namuna', name: 'Murabbiy' },
];
export const PARENT: Account = { login: 'parent', role: 'PARENT', surname: 'Kitobova', name: 'Namuna' };
export type Person = [surname: string, name: string, cefr?: Cefr];
export const PEOPLE: Person[] = [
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
export const studentAccount = ([surname, name, cefr]: Person, index: number): Account => ({
  login: `student${String(index + 1).padStart(2, '0')}`,
  role: 'STUDENT',
  surname,
  name,
  cefr,
  // 00 is not a mobile code, so the number cannot belong to anybody.
  ...(index === 0 && { phone: '+998000000001' }),
});

export const lessonsOf = (db: Db, courseId: string) =>
  db.lesson.findMany({
    where: { module: { courseId } },
    orderBy: [{ module: { order: 'asc' } }, { order: 'asc' }],
    include: { elements: { select: { id: true } }, quiz: { include: { questions: { orderBy: { order: 'asc' } } } } },
  });
/** Goes through a lesson with the same services that the site uses. `wrong` is the number of quiz answers that miss. */
export const studyLesson = async (db: Db, userId: string, lesson: Awaited<ReturnType<typeof lessonsOf>>[number], wrong: number) => {
  for (const { id } of lesson.elements) await viewElement(db, userId, id, economyConfig);
  if (!lesson.quiz) return void (await finishReadingLesson(db, userId, lesson.id, economyConfig));
  // A written answer is one text, even when the question accepts several.
  const right = ({ type, answers }: { type: string; answers: string[] }) => (type === 'SHORT' || type === 'ORDER' ? answers.slice(0, 1) : answers);
  const answers = Object.fromEntries(lesson.quiz.questions.map((question, n) => [question.id, n < wrong ? ['9'] : right(question)]));
  await submitQuiz(db, userId, lesson.id, answers, economyConfig);
};

const LOOKS: [character: string, background: string, ...outfit: string[]][] = [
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
/**
 * The invented students look different, so the ratings and the lists show what a hero can be.
 * What costs coins is entered as a present, because only owned things can be worn. A hero that somebody has already dressed stays as it is.
 */
export const dressStudents = async (db: Db, userIds: string[]) => {
  for (const [index, userId] of userIds.entries()) {
    if (await db.heroLoadout.findUnique({ where: { userId } })) continue;
    const [character, background, ...outfit] = LOOKS[index % LOOKS.length]!;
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
};
