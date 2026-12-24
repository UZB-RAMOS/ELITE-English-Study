import type { Cefr } from '@voyage/shared';
import type { T3 } from './text';

/** SAMPLE tasks of the Practice Hub. In questions the first option is the right one. */
export const listening: { slug: string; level: Cefr; file: string; title: T3; text: string; questions: string[] }[] = [
  {
    slug: 'a-day-at-the-zoo',
    level: 'PRE_A1',
    file: 'listening-01',
    title: ['Hayvonot bogʻida bir kun', 'День в зоопарке', 'A day at the zoo'],
    text: 'Today we are at the zoo. I can see two big elephants and one small monkey. The monkey is eating a banana. My sister likes the birds. They are red and green. It is a sunny day.',
    questions: [
      'How many elephants are there?|two|one|three|four',
      'What is the monkey eating?|a banana|an apple|bread|a cake',
      'What does the sister like?|the birds|the monkey|the elephants|the sun',
    ],
  },
  {
    slug: 'at-the-library',
    level: 'A1',
    file: 'listening-05',
    title: ['Kutubxonada', 'В библиотеке', 'At the library'],
    text: 'Good afternoon. I would like to join the library. Of course. What is your name? My name is Anna Green. Thank you, Anna. You can take five books for two weeks. Where are the English books? They are on the second floor, next to the reading room. And what time do you close? We are open from nine to six. Here is your card.',
    questions: [
      'How many books can Anna take?|five|two|six|nine',
      'Where are the English books?|on the second floor|on the first floor|next to the door|in the garden',
      'What time does the library close?|at six|at nine|at five|at two',
      'What does Anna get at the end?|a card|a key|a pen|a map',
    ],
  },
  {
    slug: 'the-wrong-classroom',
    level: 'A2',
    file: 'listening-06',
    title: ['Notoʻgʻri sinfxona', 'Не тот класс', 'The wrong classroom'],
    text: 'On my first day at the language school I was late, so I ran upstairs and sat down in the nearest classroom. After ten minutes I asked a girl why the book was so difficult. She smiled and said that it was a Spanish lesson! I went out quietly and found my group. My teacher laughed and told me that somebody gets lost every year. So that morning I learned two words of Spanish, too.',
    questions: [
      'Why did the speaker run?|He was late.|He was afraid.|It was raining.|He wanted to win.',
      'What was wrong with the lesson?|It was a Spanish lesson.|It was too short.|There was no teacher.|There were no books.',
      'How did the teacher react?|She laughed.|She was angry.|She cried.|She did not answer.',
      'What did the speaker learn that morning?|two Spanish words|a new song|a long poem|nothing',
    ],
  },
  {
    slug: 'learning-with-songs',
    level: 'B1',
    file: 'listening-07',
    title: ['Qoʻshiq bilan oʻrganish', 'Учиться по песням', 'Learning with songs'],
    text: 'Two years ago Mia could read English quite well, but she was afraid to speak. Then a friend invited her to sing in a small choir. All the songs were in English, so she had to repeat every line until it sounded natural. Learning the words was easy; keeping up with the rhythm was harder, because English singers swallow many sounds. People often ask her if singing really helps. It does, she says. When you sing, you forget to worry about mistakes, and one day you notice that you have stopped worrying when you speak, too.',
    questions: [
      'What was Mia’s problem?|She was afraid to speak.|She could not read.|She had no friends.|She did not like music.',
      'Why did she repeat every line?|to make it sound natural|to teach her friend|to write it down|to translate it',
      'What was harder than the words?|the rhythm|the grammar|the spelling|the price',
      'What does singing help you to forget?|the fear of mistakes|the words|the time|your language',
    ],
  },
];
export const speaking: { slug: string; level: Cefr; title: T3; body: T3; seconds: number }[] = [
  {
    slug: 'my-room',
    level: 'PRE_A1',
    title: ['Mening xonam', 'Моя комната', 'My room'],
    body: [
      'Xonangda nimalar borligini ayt: “In my room there is a …”',
      'Скажи, что есть в твоей комнате: “In my room there is a …”',
      'Say what is in your room: “In my room there is a …”',
    ],
    seconds: 45,
  },
  {
    slug: 'a-place-i-like',
    level: 'A1',
    title: ['Menga yoqadigan joy', 'Место, которое мне нравится', 'A place I like'],
    body: [
      'Sevimli joyingiz haqida gapiring: qayerda, u yerda nima bor, nega yoqadi.',
      'Расскажите о любимом месте: где оно, что там есть, почему нравится.',
      'Talk about a place you like: where it is, what is there and why you like it.',
    ],
    seconds: 60,
  },
  {
    slug: 'a-day-i-remember',
    level: 'A2',
    title: ['Esda qolgan kun', 'День, который я помню', 'A day I remember'],
    body: [
      'Hayotingizdagi yaxshi bir kun haqida soʻzlab bering: qachon, kim bilan, nima boʻldi.',
      'Расскажите об одном хорошем дне: когда это было, с кем, что произошло.',
      'Tell us about one good day in your life: when it was, who was with you and what happened.',
    ],
    seconds: 90,
  },
  {
    slug: 'city-or-village',
    level: 'B1',
    title: ['Shahar yoki qishloq', 'Город или деревня', 'City or village'],
    body: [
      'Qayerda yashash yaxshiroq? Fikringizni ikkita sabab bilan asoslang va qarama-qarshi fikrga javob bering.',
      'Где лучше жить? Приведите две причины и ответьте на противоположное мнение.',
      'Where is it better to live? Give two reasons and answer the opposite opinion.',
    ],
    seconds: 120,
  },
];
export const writing: { slug: string; level: Cefr; title: T3; body: T3; minWords: number; maxWords: number }[] = [
  {
    slug: 'my-best-friend',
    level: 'PRE_A1',
    title: ['Eng yaxshi doʻstim', 'Мой лучший друг', 'My best friend'],
    body: [
      'Doʻsting haqida 4 ta gap yoz: ismi, yoshi, nimani yoqtiradi.',
      'Напиши 4 предложения о друге: имя, возраст, что он любит.',
      'Write 4 sentences about your friend: name, age and what they like.',
    ],
    minWords: 12,
    maxWords: 60,
  },
  {
    slug: 'an-invitation',
    level: 'A1',
    title: ['Taklifnoma', 'Приглашение', 'An invitation'],
    body: [
      'Doʻstingizni tugʻilgan kuningizga taklif qiling: kun, vaqt, joy va nimalar qilasiz.',
      'Пригласите друга на день рождения: день, время, место и что вы будете делать.',
      'Invite a friend to your birthday: the day, the time, the place and what you will do.',
    ],
    minWords: 25,
    maxWords: 80,
  },
  {
    slug: 'a-missed-lesson',
    level: 'A2',
    title: ['Qoldirilgan dars', 'Пропущенный урок', 'A missed lesson'],
    body: [
      'Siz darsga kela olmadingiz. Ustozga xushmuomala xat yozing: uzr soʻrang, sababini ayting va uy vazifasini soʻrang.',
      'Вы не смогли прийти на урок. Напишите учителю вежливое письмо: извинитесь, назовите причину и спросите о домашнем задании.',
      'You could not come to class. Write a polite email to your teacher: say sorry, give the reason and ask about the homework.',
    ],
    minWords: 40,
    maxWords: 120,
  },
  {
    slug: 'phones-in-class',
    level: 'B1',
    title: ['Darsda telefon kerakmi?', 'Нужен ли телефон на уроке?', 'Do we need phones in class?'],
    body: [
      'Fikringizni yozing: kirish, ikkita dalil va xulosa.',
      'Напишите своё мнение: вступление, два аргумента и вывод.',
      'Write your opinion: an introduction, two arguments and a conclusion.',
    ],
    minWords: 80,
    maxWords: 180,
  },
];
