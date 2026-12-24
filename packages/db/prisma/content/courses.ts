import type { Cefr } from '@voyage/shared';
import type { T3 } from './text';
import { confidentEnglish, everydayEnglish } from './courses-general';

/** SAMPLE lessons written for this project. Text marks: "## " heading, "- " list item, "**bold**", "> " example. */
export interface QuizLine {
  type?: 'SINGLE' | 'MULTIPLE' | 'SHORT' | 'ORDER';
  prompt: string;
  /** SINGLE: the first option is right. MULTIPLE: the first `right` options are right. SHORT: every accepted answer. ORDER: the right sentence, then other accepted ones; the words are mixed for the student. */
  options: string[];
  right?: number;
  why: T3;
}
export interface LessonSeed {
  title: T3;
  theory: T3;
  materials?: T3;
  audio?: { file: string; title: T3; text: string };
  quiz?: QuizLine[];
  speaking?: { slug: string; title: T3; body: T3; seconds?: number };
  writing?: { slug: string; title: T3; body: T3; minWords: number; maxWords: number };
  upload?: { title: T3; body: T3; dueInDays?: number };
  project?: { title: T3; body: T3; dueInDays?: number };
}
export interface CourseSeed {
  slug: string;
  title: T3;
  description: T3;
  track: 'KIDS' | 'GENERAL';
  level: Cefr;
  cover: string;
  modules: { title: T3; lessons: LessonSeed[] }[];
}

export const courses: CourseSeed[] = [
  {
    slug: 'first-english',
    title: ['Ingliz tilida ilk qadamlar', 'Первые шаги в английском', 'First Steps in English'],
    description: [
      'Bolalar uchun birinchi darslar: salomlashish, ranglar, oila va hayvonlar.',
      'Первые уроки для детей: приветствия, цвета, семья и животные.',
      'The first lessons for children: greetings, colours, family and animals.',
    ],
    track: 'KIDS',
    level: 'PRE_A1',
    cover: 'kids',
    modules: [
      {
        title: ['Salom, dunyo!', 'Привет, мир!', 'Hello, world!'],
        lessons: [
          {
            title: ['Salom! Mening ismim…', 'Привет! Меня зовут…', 'Hello! My name is…'],
            theory: [
              '## Salomlashish\nInglizlar uchrashganda **Hello** yoki **Hi** deydi. Xayrlashganda **Goodbye** yoki **Bye** deydi.\n\n## Ismni aytish\n> My name is Laylo.\n> I am Laylo.\n\nIsm soʻrash uchun:\n> What is your name?\n\n- **my** — mening\n- **your** — sening, sizning',
              '## Приветствие\nПри встрече говорят **Hello** или **Hi**. На прощание — **Goodbye** или **Bye**.\n\n## Как назвать имя\n> My name is Laylo.\n> I am Laylo.\n\nЧтобы спросить имя:\n> What is your name?\n\n- **my** — мой, моё\n- **your** — твой, ваш',
              '## Saying hello\nWhen we meet, we say **Hello** or **Hi**. When we leave, we say **Goodbye** or **Bye**.\n\n## Saying your name\n> My name is Laylo.\n> I am Laylo.\n\nTo ask for a name:\n> What is your name?\n\n- **my** — belongs to me\n- **your** — belongs to you',
            ],
            audio: {
              file: 'lesson-01',
              title: ['Uchrashuv', 'Встреча', 'A meeting'],
              text: 'Hello! My name is Tom. What is your name? Hi, Tom! I am Laylo. Nice to meet you, Laylo. Nice to meet you too. Goodbye!',
            },
            quiz: [
              {
                prompt: 'You meet a friend. What do you say?',
                options: ['Hello!', 'Goodbye!', 'Good night!', 'Thank you!'],
                why: ['Uchrashganda Hello deymiz.', 'При встрече говорим Hello.', 'We say Hello when we meet.'],
              },
              {
                prompt: '“What is your ___?” — “My name is Tom.”',
                options: ['name', 'friend', 'colour', 'house'],
                why: ['Ism soʻralyapti: name.', 'Спрашивают имя: name.', 'The question asks for a name.'],
              },
              {
                prompt: 'I ___ Laylo.',
                options: ['am', 'is', 'are', 'be'],
                why: ['I bilan doim am keladi.', 'С I всегда am.', 'I always goes with am.'],
              },
              {
                type: 'MULTIPLE',
                prompt: 'Which words say goodbye?',
                options: ['Bye', 'Goodbye', 'Hi', 'Hello'],
                right: 2,
                why: ['Bye va Goodbye — xayrlashuv.', 'Bye и Goodbye — прощание.', 'Bye and Goodbye are for leaving.'],
              },
              {
                type: 'SHORT',
                prompt: 'Write one word: “___ to meet you.”',
                options: ['nice'],
                why: ['Nice to meet you — tanishganimdan xursandman.', 'Nice to meet you — приятно познакомиться.', 'The phrase is “Nice to meet you”.'],
              },
            ],
            speaking: {
              slug: 'kids-say-your-name',
              title: ['Ismingni ayt', 'Назови своё имя', 'Say your name'],
              body: [
                'Salomlash, ismingni va yoshingni ayt. Namuna: “Hello! My name is … I am nine.”',
                'Поздоровайся, назови имя и возраст. Пример: “Hello! My name is … I am nine.”',
                'Say hello, your name and your age. Example: “Hello! My name is … I am nine.”',
              ],
              seconds: 30,
            },
          },
          {
            title: ['Ranglar va buyumlar', 'Цвета и предметы', 'Colours and things'],
            theory: [
              '## Ranglar\n- **red** — qizil\n- **blue** — koʻk\n- **green** — yashil\n- **yellow** — sariq\n\nRang buyumdan **oldin** keladi:\n> a red bag\n> a blue pen\n\n## Bu nima?\n> What is this? — It is a green book.',
              '## Цвета\n- **red** — красный\n- **blue** — синий\n- **green** — зелёный\n- **yellow** — жёлтый\n\nЦвет стоит **перед** предметом:\n> a red bag\n> a blue pen\n\n## Что это?\n> What is this? — It is a green book.',
              '## Colours\n- **red**, **blue**, **green**, **yellow**\n\nThe colour goes **before** the thing:\n> a red bag\n> a blue pen\n\n## What is this?\n> What is this? — It is a green book.',
            ],
            materials: [
              'Xonangdan toʻrt xil rangli buyum top va inglizcha ayt: **It is a … …**',
              'Найди в комнате предметы четырёх цветов и назови их: **It is a … …**',
              'Find things of four colours in your room and say: **It is a … …**',
            ],
            quiz: [
              {
                prompt: 'Which one is right?',
                options: ['a red bag', 'a bag red', 'red a bag', 'bag a red'],
                why: ['Rang buyumdan oldin keladi.', 'Цвет стоит перед предметом.', 'The colour goes before the thing.'],
              },
              {
                prompt: 'The sun is ___.',
                options: ['yellow', 'blue', 'green', 'black'],
                why: ['Quyosh sariq: yellow.', 'Солнце жёлтое: yellow.', 'The sun is yellow.'],
              },
              {
                type: 'ORDER',
                prompt: 'Tap the words in the right order.',
                options: ['It is a green book.'],
                why: ['Avval It is, keyin rang, keyin buyum.', 'Сначала It is, потом цвет, потом предмет.', 'First “It is”, then the colour, then the thing.'],
              },
              {
                prompt: '“What ___ this?” — “It is a pen.”',
                options: ['is', 'are', 'am', 'do'],
                why: ['Bitta buyum haqida is ishlatamiz.', 'Об одном предмете говорим is.', 'We use “is” for one thing.'],
              },
            ],
            upload: {
              title: ['Rangli rasm', 'Цветной рисунок', 'A colourful picture'],
              body: [
                'Uchta buyum chiz va tagiga inglizcha yoz (masalan, a red apple). Rasmni yubor.',
                'Нарисуй три предмета и подпиши их по-английски (например, a red apple). Пришли рисунок.',
                'Draw three things and label them in English (for example, a red apple). Send the picture.',
              ],
              dueInDays: 5,
            },
          },
          {
            title: ['Mening oilam', 'Моя семья', 'My family'],
            theory: [
              '## Oila aʼzolari\n- **mother** — ona\n- **father** — ota\n- **brother** — aka, uka\n- **sister** — opa, singil\n\n## He va she\nErkak uchun **he**, ayol uchun **she**:\n> This is my father. He is kind.\n> This is my sister. She is seven.',
              '## Члены семьи\n- **mother** — мама\n- **father** — папа\n- **brother** — брат\n- **sister** — сестра\n\n## He и she\nО мужчине говорим **he**, о женщине — **she**:\n> This is my father. He is kind.\n> This is my sister. She is seven.',
              '## Family members\n- **mother**, **father**, **brother**, **sister**\n\n## He and she\nUse **he** for a man and **she** for a woman:\n> This is my father. He is kind.\n> This is my sister. She is seven.',
            ],
            quiz: [
              {
                prompt: 'This is my brother. ___ is ten.',
                options: ['He', 'She', 'It', 'They'],
                why: ['Aka, uka uchun he.', 'О брате говорим he.', 'We use “he” for a brother.'],
              },
              {
                prompt: 'My mother’s daughter is my ___.',
                options: ['sister', 'brother', 'father', 'friend'],
                why: ['Onamning qizi mening opam yoki singlim: sister.', 'Дочь моей мамы — моя сестра: sister.', 'Your mother’s daughter is your sister.'],
              },
              {
                type: 'ORDER',
                prompt: 'Tap the words in the right order.',
                options: ['She is my sister.'],
                why: ['Avval She, keyin is, keyin kimligi.', 'Сначала She, потом is, потом кто это.', 'First “She”, then “is”, then who she is.'],
              },
              {
                type: 'MULTIPLE',
                prompt: 'Which words are for a woman or a girl?',
                options: ['mother', 'sister', 'father', 'brother'],
                right: 2,
                why: ['Mother — ona, sister — opa yoki singil.', 'Mother — мама, sister — сестра.', 'A mother is a woman, a sister is a girl.'],
              },
            ],
          },
        ],
      },
      {
        title: ['Atrofimdagi dunyo', 'Мир вокруг меня', 'The world around me'],
        lessons: [
          {
            title: ['Fermadagi hayvonlar', 'Животные на ферме', 'Animals on the farm'],
            theory: [
              '## Nimani koʻryapmiz?\n> I can see a horse.\n> I can see two birds.\n\nBittadan koʻp boʻlsa, soʻz oxiriga **-s** qoʻshiladi: bird → bird**s**.\n\n- **horse** — ot\n- **cow** — sigir\n- **sheep** — qoʻy (koʻplikda ham sheep!)',
              '## Что мы видим?\n> I can see a horse.\n> I can see two birds.\n\nЕсли предметов больше одного, добавляем **-s**: bird → bird**s**.\n\n- **horse** — лошадь\n- **cow** — корова\n- **sheep** — овца (и во множественном числе sheep!)',
              '## What can we see?\n> I can see a horse.\n> I can see two birds.\n\nFor more than one we add **-s**: bird → bird**s**.\n\n- **horse**, **cow**\n- **sheep** (one sheep, two sheep!)',
            ],
            quiz: [
              {
                prompt: 'I can see two ___.',
                options: ['birds', 'bird', 'a bird', 'birdes'],
                why: ['Ikkita qush: birds.', 'Две птицы: birds.', 'Two birds: we add “-s”.'],
              },
              {
                prompt: 'One sheep, three ___.',
                options: ['sheep', 'sheeps', 'sheepes', 'ship'],
                why: ['Sheep koʻplikda oʻzgarmaydi.', 'Sheep во множественном числе не меняется.', '“Sheep” stays the same for many.'],
              },
              {
                prompt: 'It gives us milk.',
                options: ['cow', 'horse', 'bird', 'cat'],
                why: ['Sut beradigan hayvon: cow.', 'Молоко даёт корова: cow.', 'A cow gives us milk.'],
              },
              {
                type: 'ORDER',
                prompt: 'Tap the words in the right order.',
                options: ['I can see a horse.'],
                why: ['Avval I can see, keyin nimani koʻryapsan.', 'Сначала I can see, потом что ты видишь.', 'First “I can see”, then what you see.'],
              },
            ],
          },
          {
            title: ['Qayerda? in, on, under', 'Где? in, on, under', 'Where is it? in, on, under'],
            theory: [
              '## Uchta kichik soʻz\n- **in** — ichida: The cat is **in** the box.\n- **on** — ustida: The book is **on** the table.\n- **under** — tagida: The ball is **under** the chair.\n\nSavol:\n> Where is the ball?',
              '## Три маленьких слова\n- **in** — внутри: The cat is **in** the box.\n- **on** — на: The book is **on** the table.\n- **under** — под: The ball is **under** the chair.\n\nВопрос:\n> Where is the ball?',
              '## Three little words\n- **in**: The cat is **in** the box.\n- **on**: The book is **on** the table.\n- **under**: The ball is **under** the chair.\n\nThe question:\n> Where is the ball?',
            ],
            quiz: [
              {
                prompt: 'The fish is ___ the water.',
                options: ['in', 'on', 'under', 'at'],
                why: ['Suvning ichida: in.', 'В воде: in.', 'Inside the water: in.'],
              },
              {
                prompt: 'The cup is ___ the table. (You can see it on top.)',
                options: ['on', 'in', 'under', 'to'],
                why: ['Stolning ustida: on.', 'На столе: on.', 'On top of the table: on.'],
              },
              {
                type: 'ORDER',
                prompt: 'Tap the words in the right order.',
                options: ['Where is the ball?'],
                why: ['Savolda avval Where, keyin is.', 'В вопросе сначала Where, потом is.', 'A question starts with “Where”, then “is”.'],
              },
              {
                type: 'SHORT',
                prompt: 'Write one word: “The cat is ___ the chair.” (below it)',
                options: ['under'],
                why: ['Tagida — under.', 'Под — under.', 'Below the chair: under.'],
              },
            ],
          },
          {
            title: ['Menga yoqadi', 'Мне нравится', 'I like it!'],
            theory: [
              '## I like / I do not like\n> I like apples.\n> I do not like milk.\n\nQisqa shakli: **I don’t like**.\n\nSavol va javob:\n> Do you like bananas? — Yes, I do. / No, I don’t.',
              '## I like / I do not like\n> I like apples.\n> I do not like milk.\n\nКороткая форма: **I don’t like**.\n\nВопрос и ответ:\n> Do you like bananas? — Yes, I do. / No, I don’t.',
              '## I like / I do not like\n> I like apples.\n> I do not like milk.\n\nThe short form is **I don’t like**.\n\nQuestion and answer:\n> Do you like bananas? — Yes, I do. / No, I don’t.',
            ],
            quiz: [
              {
                prompt: '“Do you like apples?” — “Yes, I ___.”',
                options: ['do', 'am', 'like it', 'is'],
                why: ['Do bilan soʻralsa, do bilan javob beramiz.', 'На вопрос с do отвечаем do.', 'A question with “do” has an answer with “do”.'],
              },
              {
                prompt: 'I ___ like milk. (No!)',
                options: ['don’t', 'not', 'am not', 'no'],
                why: ['Inkorda don’t ishlatiladi.', 'В отрицании нужно don’t.', 'We say “I don’t like”.'],
              },
              {
                type: 'ORDER',
                prompt: 'Tap the words in the right order.',
                options: ['I do not like bananas.'],
                why: ['Avval I do not like, keyin nimani.', 'Сначала I do not like, потом что.', 'First “I do not like”, then what.'],
              },
            ],
            project: {
              title: ['Mening sevimli narsalarim', 'Мои любимые вещи', 'My favourite things'],
              body: [
                'Sevimli taoming, ranging va hayvoning haqida kichik plakat tayyorla. Har biriga bitta inglizcha gap yoz.',
                'Сделай небольшой плакат о любимой еде, цвете и животном. К каждому напиши одно предложение по-английски.',
                'Make a small poster about your favourite food, colour and animal. Write one English sentence for each.',
              ],
              dueInDays: 14,
            },
          },
        ],
      },
    ],
  },
  everydayEnglish,
  confidentEnglish,
];
