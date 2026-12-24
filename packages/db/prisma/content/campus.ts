import { dayKey, weekdayIndex } from '@voyage/shared';
import type { Db } from '../../src';
import { descriptions, titles, type T3 } from './text';

const DAY = 86_400_000;
const legal: Record<string, T3> = {
  'legal-privacy': [
    [
      '## Nima saqlanadi',
      'Ism va familiya, oʻquvchi ID raqami, telefon (faqat maktab kiritsa), filial va guruh, darslar, testlar, davomat, ovozli javoblar, yozma ishlar, tangalar, xaridlar, toʻlovlar holati va siz yozgan xabarlar.',
      '## Nima uchun',
      'Faqat oʻqish, mukofotlar va hisob-kitob uchun. Reklama va tashqi kuzatuv yoʻq.',
      '## Kim koʻradi',
      'Boshqa oʻquvchilar faqat qisqa ismni yoki taxallusni koʻradi. Ovoz va yozma ishlarni faqat siz, oʻqituvchilaringiz va administratorlar koʻradi.',
      '## Qancha saqlanadi',
      'Ovozli javoblar 90 kundan keyin avtomatik oʻchiriladi, bahosi qoladi.',
      '## Sizning huquqingiz',
      'Profil sahifasida maʼlumotlaringizni olish yoki oʻchirishni soʻrashingiz mumkin.',
      '> Bu NAMUNA matn. Maktab uni oʻz qoidalariga moslab, yurist bilan tekshirishi kerak.',
    ].join('\n\n'),
    [
      '## Что хранится',
      'Имя и фамилия, номер ученика, телефон (если его внесла школа), филиал и группа, уроки, тесты, посещаемость, голосовые ответы, письменные работы, монеты, покупки, статусы платежей и ваши сообщения.',
      '## Зачем',
      'Только для учёбы, наград и расчётов. Рекламы и стороннего отслеживания нет.',
      '## Кто видит',
      'Другие ученики видят только короткое имя или псевдоним. Голос и письменные работы видите вы, ваши учителя и администраторы.',
      '## Сколько хранится',
      'Голосовые ответы удаляются автоматически через 90 дней, оценка остаётся.',
      '## Ваши права',
      'На странице профиля можно запросить копию или удаление своих данных.',
      '> Это ОБРАЗЕЦ текста. Школа должна адаптировать его и проверить с юристом.',
    ].join('\n\n'),
    [
      '## What is stored',
      'Your name, student ID, phone number (only if the school adds it), branch and group, lessons, quizzes, attendance, voice answers, written work, coins, purchases, payment states and the messages you write.',
      '## Why',
      'Only for learning, rewards and accounting. There are no ads and no third-party tracking.',
      '## Who can see it',
      'Other students see only a short name or a nickname. Your voice and written work are visible to you, your teachers and the administrators.',
      '## How long',
      'Voice answers are deleted automatically after 90 days; the grade stays.',
      '## Your rights',
      'On the profile page you can ask for a copy of your data or for its deletion.',
      '> This is a SAMPLE text. The school must adapt it and check it with a lawyer.',
    ].join('\n\n'),
  ],
  'legal-terms': [
    [
      '## Hisob',
      'Hisob shaxsiy. Parolni hech kimga bermang.',
      '## Tangalar va mukofotlar',
      'Tanga pul emas va pulga almashtirilmaydi. Qoidabuzarlik bilan toʻplangan tangalar bekor qilinishi mumkin.',
      '## Muloqot',
      'Haqorat, shaxsiy maʼlumot va begona havolalar taqiqlanadi. Bunday yozuvlar yashiriladi.',
      '> Bu NAMUNA matn. Maktab uni oʻz qoidalariga moslaydi.',
    ].join('\n\n'),
    [
      '## Учётная запись',
      'Учётная запись личная. Никому не сообщайте пароль.',
      '## Монеты и награды',
      'Монеты — не деньги и на деньги не обмениваются. Монеты, полученные с нарушением правил, могут быть отменены.',
      '## Общение',
      'Запрещены оскорбления, личные данные и посторонние ссылки. Такие записи скрываются.',
      '> Это ОБРАЗЕЦ текста. Школа адаптирует его под свои правила.',
    ].join('\n\n'),
    [
      '## Account',
      'An account is personal. Never share your password.',
      '## Coins and rewards',
      'Coins are not money and cannot be exchanged for money. Coins earned by breaking the rules can be cancelled.',
      '## Communication',
      'Insults, personal data and unknown links are not allowed. Such posts are hidden.',
      '> This is a SAMPLE text. The school adapts it to its own rules.',
    ].join('\n\n'),
  ],
  'school-contact': [
    'Savollar boʻlsa, filialingiz administratoriga murojaat qiling.',
    'По всем вопросам обращайтесь к администратору вашего филиала.',
    'If you have a question, please contact the administrator of your branch.',
  ],
  'blog-theme': ['Haftaning mavzusi: “My day in English”', 'Тема недели: “My day in English”', 'Theme of the week: “My day in English”'],
  news: [
    'Yangi mavsum boshlandi! Har kuni soʻz takrorlang va reytingda koʻtariling.',
    'Новый сезон начался! Повторяйте слова каждый день и поднимайтесь в рейтинге.',
    'A new season has started! Review your words every day and climb the leaderboard.',
  ],
  'blocked-words': ['', '', ''],
};

const events: {
  kind: 'SPEAKING_CLUB' | 'MOVIE_CLUB' | 'GRAMMAR_CLINIC' | 'OTHER';
  title: T3;
  text: T3;
  days: number;
  time: string;
  capacity: number | null;
}[] = [
  {
    kind: 'SPEAKING_CLUB',
    title: ['Suhbat klubi: mening mashgʻulotim', 'Разговорный клуб: моё хобби', 'Speaking club: my hobby'],
    text: [
      'Kichik guruhlarda gaplashamiz. Istalgan daraja uchun.',
      'Говорим в маленьких группах. Для любого уровня.',
      'We talk in small groups. All levels are welcome.',
    ],
    days: 2,
    time: '17:00',
    capacity: 12,
  },
  {
    kind: 'MOVIE_CLUB',
    title: ['Kino klubi: qisqa multfilm', 'Киноклуб: короткий мультфильм', 'Movie club: a short cartoon'],
    text: [
      'Inglizcha subtitr bilan koʻramiz va muhokama qilamiz.',
      'Смотрим с английскими субтитрами и обсуждаем.',
      'We watch with English subtitles and talk about it.',
    ],
    days: 5,
    time: '15:00',
    capacity: 20,
  },
  {
    kind: 'GRAMMAR_CLINIC',
    title: ['Grammatika klinikasi: artikllar', 'Грамматическая клиника: артикли', 'Grammar clinic: articles'],
    text: ['a, an, the boʻyicha savollaringizga javob beramiz.', 'Отвечаем на вопросы про a, an, the.', 'Bring your questions about a, an and the.'],
    days: 9,
    time: '16:00',
    capacity: 10,
  },
  {
    kind: 'OTHER',
    title: ['Ochiq eshiklar kuni', 'День открытых дверей', 'Open day'],
    text: ['Ota-onalar uchun namuna darslar.', 'Пробные уроки для родителей.', 'Sample lessons for parents.'],
    days: -6,
    time: '11:00',
    capacity: null,
  },
];
const posts: [body: string, title: string, themed: boolean][] = [
  ['I get up at seven, have breakfast with my family and walk to school. In the evening I learn ten new words.', 'My day in English', true],
  ['Today I ordered tea in English for the first time. My hands were shaking, but the waiter understood me!', '', false],
  ['My favourite new word is “curious”. It sounds like a question. What is yours?', '', false],
];

/** SAMPLE events, clubs, contests, texts and posts. Dates move with today. */
export const seedCampus = async (db: Db, branchId: string, studentIds: string[]) => {
  const today = Date.parse(`${dayKey(new Date())}T00:00:00+05:00`);
  const at = (days: number, time: string) => new Date(`${dayKey(new Date(today + days * DAY))}T${time}:00+05:00`);
  if (!(await db.event.count()))
    for (const { kind, title, text, days, time, capacity } of events) {
      const past = days < 0;
      await db.event.create({
        data: {
          ...titles(title),
          ...descriptions(text),
          kind,
          branchId: kind === 'OTHER' ? null : branchId,
          startsAt: at(days, time),
          capacity,
          sample: true,
          registrations: { create: studentIds.slice(0, past ? 6 : 3).map((userId) => ({ userId, attended: past })) },
        },
      });
    }
  if (!(await db.club.count()))
    await db.club.createMany({
      data: [
        {
          ...titles(['Suhbat klubi', 'Разговорный клуб', 'Speaking club']),
          kind: 'SPEAKING_CLUB',
          teacherName: 'Namuna Ustoz',
          branchId,
          weekday: 5,
          startTime: '17:00',
          place: '3',
          capacity: 12,
          sample: true,
        },
        {
          ...titles(['Kitobxonlar klubi', 'Книжный клуб', 'Book club']),
          kind: 'OTHER',
          teacherName: 'Namuna Murabbiy',
          branchId,
          weekday: weekdayIndex(new Date(today + 2 * DAY)),
          startTime: '18:00',
          place: '2',
          capacity: 8,
          sample: true,
        },
      ],
    });
  await db.contentBlock.createMany({
    data: Object.entries(legal).map(([key, [body, bodyRu, bodyEn]]) => ({ key, body, bodyRu, bodyEn })),
    skipDuplicates: true,
  });
  if (!(await db.post.count()))
    for (const [index, [body, title, themed]] of posts.entries()) {
      const likers = studentIds.slice(5, 7 + index);
      await db.post.create({
        data: {
          // The second half of the list belongs to the general track, whose posts do not wait for a teacher.
          userId: studentIds[studentIds.length - 2 - index]!,
          body,
          title,
          themed,
          state: 'VISIBLE',
          likeCount: likers.length,
          createdAt: new Date(Date.now() - (index + 1) * 5 * 3_600_000),
          likes: { create: likers.map((userId) => ({ userId })) },
        },
      });
    }
  await db.contest.upsert({
    where: { slug: 'sample-speaking' },
    update: {},
    create: {
      slug: 'sample-speaking',
      kind: 'SPEAKING',
      minTeam: 1,
      maxTeam: 1,
      prizes: [120, 80, 50],
      sample: true,
      ...titles(['Ikki daqiqalik nutq', 'Речь на две минуты', 'Two-minute speech']),
      ...descriptions([
        'Mavzuni tanlang, ikki daqiqagacha nutq yozib oling va yuboring. Namuna tanlov.',
        'Выберите тему, запишите речь до двух минут и отправьте. Образец конкурса.',
        'Choose a topic, record a speech of up to two minutes and send it. A sample contest.',
      ]),
      startsAt: at(10, '10:00'),
      endsAt: at(17, '20:00'),
      topics: {
        create: [
          { order: 1, level: 'A1', ...titles(['Mening oilam', 'Моя семья', 'My family']) },
          { order: 2, level: 'A2', ...titles(['Eng yaxshi sovgʻa', 'Лучший подарок', 'The best present']) },
          { order: 3, level: 'B1', ...titles(['Nega til oʻrganamiz?', 'Зачем мы учим языки?', 'Why do we learn languages?']) },
        ],
      },
    },
  });
  await db.contest.upsert({
    where: { slug: 'sample-video' },
    update: {},
    create: {
      slug: 'sample-video',
      kind: 'VIDEO',
      minTeam: 2,
      maxTeam: 4,
      prizes: [200, 150, 100],
      sample: true,
      ...titles(['Ingliz tilida video', 'Видео на английском', 'A video in English']),
      ...descriptions([
        'Jamoa boʻlib inglizcha qisqa video tayyorlang: suhbat, sahna yoki reportaj. Namuna tanlov.',
        'Командой снимите короткое видео на английском: диалог, сценку или репортаж. Образец конкурса.',
        'As a team, make a short video in English: a dialogue, a scene or a report. A sample contest.',
      ]),
      startsAt: at(20, '10:00'),
      endsAt: at(27, '20:00'),
      topics: {
        create: [
          { order: 1, level: 'A2', ...titles(['Maktabimizda bir kun', 'Один день в нашей школе', 'One day at our school']) },
          { order: 2, level: 'B1', ...titles(['Mahalliy taomlar', 'Местная кухня', 'Local food']) },
        ],
      },
    },
  });
  if (!(await db.season.count()))
    await db.season.create({
      data: {
        number: 1,
        ...titles(['Kitobxonlar mavsumi', 'Сезон читателей', 'Readers’ season']),
        startsAt: at(-9, '00:00'),
        endsAt: at(21, '00:00'),
        prizes: [300, 200, 70],
        sample: true,
      },
    });
};
