import type { CourseSeed } from './courses';

/** SAMPLE courses of the general track. The rules of the text are described in courses.ts. */
export const everydayEnglish: CourseSeed = {
  slug: 'everyday-english-a1',
  title: ['Har kungi ingliz tili', 'Английский на каждый день', 'Everyday English'],
  description: [
    'Tanishuv, darsdagi savollar, kafe va kechagi kun: A1 darajasidagi eng kerakli iboralar va grammatika.',
    'Знакомство, вопросы на уроке, кафе и вчерашний день: самые нужные фразы и грамматика уровня A1.',
    'Meeting people, asking in class, a café and yesterday: the phrases and grammar you need at A1.',
  ],
  track: 'GENERAL',
  level: 'A1',
  cover: 'a1',
  modules: [
    {
      title: ['Yangi tanishlar', 'Новые знакомые', 'Meeting people'],
      lessons: [
        {
          title: ['Tanishuv: am, is, are', 'Знакомство: am, is, are', 'Nice to meet you: am, is, are'],
          theory: [
            '## To be feʼli\nOʻzbekchada «Men talabaman» deymiz, inglizchada esa feʼl kerak: **I am** a student.\n\n- I **am** (I’m)\n- you / we / they **are** (you’re, we’re, they’re)\n- he / she / it **is** (he’s, she’s, it’s)\n\n## Inkor va savol\n> She is not late.\n> Are you from Tashkent? — Yes, I am.',
            '## Глагол to be\nПо-русски мы говорим «Я студент», а по-английски нужен глагол: **I am** a student.\n\n- I **am** (I’m)\n- you / we / they **are** (you’re, we’re, they’re)\n- he / she / it **is** (he’s, she’s, it’s)\n\n## Отрицание и вопрос\n> She is not late.\n> Are you from Tashkent? — Yes, I am.',
            '## The verb to be\nEvery English sentence needs a verb: **I am** a student.\n\n- I **am** (I’m)\n- you / we / they **are** (you’re, we’re, they’re)\n- he / she / it **is** (he’s, she’s, it’s)\n\n## Negatives and questions\n> She is not late.\n> Are you from Tashkent? — Yes, I am.',
          ],
          materials: [
            '## Guruhdagi birinchi kun\n- **Are you new here?** — Bu yerda yangimisiz?\n- **What do you do?** — Nima ish qilasiz?\n- **Is this seat free?** — Bu joy boʻshmi?\n- **See you on Friday!** — Juma kuni koʻrishguncha!',
            '## Первый день в группе\n- **Are you new here?** — Вы здесь новенький?\n- **What do you do?** — Чем вы занимаетесь?\n- **Is this seat free?** — Это место свободно?\n- **See you on Friday!** — До пятницы!',
            '## The first day in a group\n- **Are you new here?**\n- **What do you do?**\n- **Is this seat free?**\n- **See you on Friday!**',
          ],
          audio: {
            file: 'lesson-04',
            title: ['Yangi guruh', 'Новая группа', 'A new group'],
            text: 'Hi! Is this seat free? Yes, it is. Are you new here? Yes, I am. My name is Kamila. Nice to meet you, Kamila. I am Daniel. Are you a student? No, I am not. I am a nurse. And you? I am a student. Look, our teacher is here!',
          },
          quiz: [
            {
              prompt: 'They ___ from Italy.',
              options: ['are', 'is', 'am', 'be'],
              why: ['They bilan are keladi.', 'С they используется are.', 'They goes with are.'],
            },
            {
              prompt: '___ your sister at home?',
              options: ['Is', 'Are', 'Am', 'Do'],
              why: ['Your sister = she, shuning uchun is.', 'Your sister = she, поэтому is.', 'Your sister = she, so we use is.'],
            },
            {
              prompt: 'Choose the correct sentence.',
              options: ['He isn’t a doctor.', 'He aren’t a doctor.', 'He not is a doctor.', 'He no is a doctor.'],
              why: ['Inkorda is not yoki isn’t.', 'В отрицании is not или isn’t.', 'The negative is “is not” or “isn’t”.'],
            },
            {
              prompt: '“Are you a student?” — “Yes, ___.”',
              options: ['I am', 'I’m', 'you are', 'it is'],
              why: [
                'Qisqa tasdiq javobida am qisqarmaydi.',
                'В коротком утвердительном ответе am не сокращается.',
                'We do not shorten am in a positive short answer.',
              ],
            },
            {
              type: 'MULTIPLE',
              prompt: 'Which pronouns go with “are”?',
              options: ['we', 'they', 'she', 'I'],
              right: 2,
              why: ['We, you, they — are.', 'We, you, they — are.', 'We, you and they take are.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the question.',
              options: ['Are you new here?'],
              why: ['Savolda are oldinga chiqadi.', 'В вопросе are выходит вперёд.', 'In a question “are” moves to the front.'],
            },
          ],
          speaking: {
            slug: 'a1-introduce-yourself',
            title: ['Oʻzingizni tanishtiring', 'Представьтесь', 'Introduce yourself'],
            body: [
              'Ismingiz, qayerdan ekaningiz va kasbingiz haqida 4–5 gap ayting.',
              'Скажите 4–5 предложений: имя, откуда вы и чем занимаетесь.',
              'Say 4–5 sentences: your name, where you are from and what you do.',
            ],
            seconds: 60,
          },
        },
        {
          title: ['Davlatlar va tillar', 'Страны и языки', 'Countries and languages'],
          theory: [
            '## Davlat → millat va til\n- Uzbekistan → **Uzbek**\n- Russia → **Russian**\n- Japan → **Japanese**\n- Britain → **British**, til esa **English**\n\nDavlat, millat va til nomi doim **bosh harf** bilan yoziladi.\n> She is from Japan. She speaks Japanese.',
            '## Страна → национальность и язык\n- Uzbekistan → **Uzbek**\n- Russia → **Russian**\n- Japan → **Japanese**\n- Britain → **British**, а язык **English**\n\nСтраны, национальности и языки всегда пишутся с **большой буквы**.\n> She is from Japan. She speaks Japanese.',
            '## Country → nationality and language\n- Uzbekistan → **Uzbek**\n- Russia → **Russian**\n- Japan → **Japanese**\n- Britain → **British**, but the language is **English**\n\nCountries, nationalities and languages always start with a **capital letter**.\n> She is from Japan. She speaks Japanese.',
          ],
          quiz: [
            {
              prompt: 'Kenji is from Japan. He speaks ___.',
              options: ['Japanese', 'Japan', 'Japanish', 'japanese'],
              why: ['Til nomi: Japanese, bosh harf bilan.', 'Язык: Japanese, с большой буквы.', 'The language is Japanese, with a capital letter.'],
            },
            {
              prompt: 'My teacher is from Britain. She is ___.',
              options: ['British', 'Britain', 'Englandish', 'Britainian'],
              why: ['Britain → British.', 'Britain → British.', 'Britain → British.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the sentence.',
              options: ['I speak Uzbek and Russian.', 'I speak Russian and Uzbek.'],
              why: ['Avval kim, keyin speak, keyin tillar.', 'Сначала кто, потом speak, потом языки.', 'First who, then “speak”, then the languages.'],
            },
            {
              type: 'SHORT',
              prompt: 'Write one word: “Where are you ___?” — “Tashkent.”',
              options: ['from'],
              why: ['Where are you from? — Qayerdansiz?', 'Where are you from? — Откуда вы?', 'The question is “Where are you from?”'],
            },
          ],
          writing: {
            slug: 'a1-new-friend',
            title: ['Yangi doʻstga xat', 'Письмо новому другу', 'A note to a new friend'],
            body: [
              'Yangi doʻstingizga oʻzingiz haqingizda yozing: ismingiz, davlatingiz, qaysi tillarni bilasiz.',
              'Напишите новому другу о себе: имя, страна, какие языки вы знаете.',
              'Write to a new friend about yourself: your name, your country and the languages you speak.',
            ],
            minWords: 20,
            maxWords: 80,
          },
        },
        {
          title: ['Raqamlar va vaqt', 'Числа и время', 'Numbers and time'],
          theory: [
            '## Vaqtni aytish\n- 7:00 — seven **o’clock**\n- 7:15 — a quarter **past** seven\n- 7:30 — half **past** seven\n- 7:45 — a quarter **to** eight\n\nSoat bilan **at** ishlatiladi:\n> Our lesson starts at half past nine.',
            '## Как сказать время\n- 7:00 — seven **o’clock**\n- 7:15 — a quarter **past** seven\n- 7:30 — half **past** seven\n- 7:45 — a quarter **to** eight\n\nСо временем используем **at**:\n> Our lesson starts at half past nine.',
            '## Telling the time\n- 7:00 — seven **o’clock**\n- 7:15 — a quarter **past** seven\n- 7:30 — half **past** seven\n- 7:45 — a quarter **to** eight\n\nWe use **at** with a time:\n> Our lesson starts at half past nine.',
          ],
          audio: {
            file: 'lesson-05',
            title: ['Dars qachon?', 'Когда урок?', 'What time is the lesson?'],
            text: 'What time is our English lesson? It starts at half past four. And what time does it finish? At six o’clock. Is there a break? Yes, at a quarter past five. Great, see you at half past four!',
          },
          quiz: [
            {
              prompt: '4:30 is ___.',
              options: ['half past four', 'half four past', 'a quarter past four', 'half to four'],
              why: ['Yarim — half past.', 'Половина — half past.', 'Thirty minutes after four: half past four.'],
            },
            {
              prompt: '8:45 is a quarter ___ nine.',
              options: ['to', 'past', 'at', 'before'],
              why: ['Toʻqqizga oʻn besh daqiqa bor: to nine.', 'Без пятнадцати девять: to nine.', 'Fifteen minutes before nine: a quarter to nine.'],
            },
            {
              prompt: 'The lesson starts ___ six o’clock.',
              options: ['at', 'in', 'on', 'to'],
              why: ['Soat bilan at.', 'Со временем нужен at.', 'We use “at” with a time.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the sentence.',
              options: ['Our lesson starts at nine.'],
              why: ['Kim yoki nima, feʼl, keyin vaqt.', 'Кто или что, глагол, потом время.', 'What, then the verb, then the time.'],
            },
          ],
          upload: {
            title: ['Mening kunim', 'Мой день', 'My day'],
            body: [
              'Kuningiz haqida 6 ta gap yozing va har birida vaqtni koʻrsating. Matn yoki daftar rasmi boʻlishi mumkin.',
              'Напишите 6 предложений о своём дне и в каждом укажите время. Можно прислать текст или фото тетради.',
              'Write 6 sentences about your day with a time in each one. Send the text or a photo of your notebook.',
            ],
            dueInDays: 4,
          },
        },
      ],
    },
    {
      title: ['Har kuni inglizcha', 'Английский каждый день', 'English every day'],
      lessons: [
        {
          title: ['Darsda savol berish', 'Как спросить на уроке', 'Asking in class'],
          theory: [
            '## Do va does\nOdatiy ish-harakat haqida **do** yoki **does** bilan soʻraymiz:\n> What **does** this word mean?\n> How **do** you spell it?\n\nI / you / we / they — **do**, he / she / it — **does**.\n\n## Xushmuomala soʻrov\n- **Could you repeat that, please?** — Takrorlab bera olasizmi?\n- **Can you speak more slowly?** — Sekinroq gapira olasizmi?\n- **I don’t understand.** — Tushunmadim.',
            '## Do и does\nО том, что бывает обычно, спрашиваем с **do** или **does**:\n> What **does** this word mean?\n> How **do** you spell it?\n\nI / you / we / they — **do**, he / she / it — **does**.\n\n## Вежливая просьба\n- **Could you repeat that, please?** — Повторите, пожалуйста.\n- **Can you speak more slowly?** — Можете говорить медленнее?\n- **I don’t understand.** — Я не понимаю.',
            '## Do and does\nWe ask about usual things with **do** or **does**:\n> What **does** this word mean?\n> How **do** you spell it?\n\nI / you / we / they — **do**, he / she / it — **does**.\n\n## A polite request\n- **Could you repeat that, please?**\n- **Can you speak more slowly?**\n- **I don’t understand.**',
          ],
          audio: {
            file: 'lesson-06',
            title: ['Bu soʻz nimani anglatadi?', 'Что значит это слово?', 'What does this word mean?'],
            text: 'Excuse me, what does this word mean? Which one? Curious. A curious person wants to know many things. How do you spell it? C, U, R, I, O, U, S. Could you say it again, please? Curious. Thank you very much! You are welcome.',
          },
          quiz: [
            {
              prompt: 'What ___ this word mean?',
              options: ['does', 'do', 'is', 'are'],
              why: ['This word = it, shuning uchun does.', 'This word = it, поэтому does.', 'This word = it, so we use does.'],
            },
            {
              prompt: 'How ___ you spell your name?',
              options: ['do', 'does', 'are', 'is'],
              why: ['You bilan do.', 'С you нужен do.', 'You goes with do.'],
            },
            {
              prompt: 'You did not hear the teacher. What is the polite question?',
              options: ['Could you repeat that, please?', 'What?', 'Say again!', 'Why do you speak?'],
              why: [
                'Could you …, please? eng xushmuomala shakl.',
                'Could you …, please? — самая вежливая форма.',
                '“Could you …, please?” is the polite form.',
              ],
            },
            {
              type: 'ORDER',
              prompt: 'Build the question.',
              options: ['What does this word mean?'],
              why: ['Savol soʻzi, does, kim yoki nima, feʼl.', 'Вопросительное слово, does, кто или что, глагол.', 'Question word, does, subject, verb.'],
            },
            {
              type: 'SHORT',
              prompt: 'Write one word: “I don’t ___ this rule. Can you explain it?”',
              options: ['understand', 'know', 'get'],
              why: ['Understand — tushunmoq.', 'Understand — понимать.', 'We say “I don’t understand”.'],
            },
          ],
        },
        {
          title: ['Kafeda buyurtma', 'Заказ в кафе', 'Ordering in a café'],
          theory: [
            '## Can I have…?\n> Can I have a cup of tea, please?\n> I’d like a sandwich.\n\n**I’d like** (I would like) **I want** dan muloyimroq.\n\n## Narx\n> How much is it? — It’s three pounds fifty.\n> Can I have the bill, please?',
            '## Can I have…?\n> Can I have a cup of tea, please?\n> I’d like a sandwich.\n\n**I’d like** (I would like) вежливее, чем **I want**.\n\n## Цена\n> How much is it? — It’s three pounds fifty.\n> Can I have the bill, please?',
            '## Can I have…?\n> Can I have a cup of tea, please?\n> I’d like a sandwich.\n\n**I’d like** (I would like) is more polite than **I want**.\n\n## The price\n> How much is it? — It’s three pounds fifty.\n> Can I have the bill, please?',
          ],
          quiz: [
            {
              prompt: 'Which sentence is the most polite?',
              options: ['I’d like a coffee, please.', 'I want a coffee.', 'Give me a coffee.', 'Coffee!'],
              why: ['I’d like … please eng muloyim.', 'I’d like … please — самый вежливый вариант.', '“I’d like …, please” is the most polite.'],
            },
            {
              prompt: '“How ___ is it?” — “Two pounds.”',
              options: ['much', 'many', 'old', 'long'],
              why: ['Narxni How much bilan soʻraymiz.', 'Цену спрашиваем через How much.', 'We ask for a price with “How much”.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the question.',
              options: ['Can I have the bill, please?'],
              why: ['Can I have, keyin nima, oxirida please.', 'Can I have, потом что, в конце please.', '“Can I have”, then what, and “please” at the end.'],
            },
          ],
          speaking: {
            slug: 'a1-order-food',
            title: ['Taom buyurtma qiling', 'Сделайте заказ', 'Order some food'],
            body: [
              'Kafedasiz. Ichimlik va taom buyurtma qiling, narxini soʻrang.',
              'Вы в кафе. Закажите напиток и еду, спросите цену.',
              'You are in a café. Order a drink and some food, and ask for the price.',
            ],
            seconds: 45,
          },
        },
        {
          title: ['Kechagi kunim: was, were', 'Мой вчерашний день: was, were', 'My yesterday: was and were'],
          theory: [
            '## Oʻtgan zamonda to be\n- I / he / she / it **was**\n- you / we / they **were**\n\n> The lesson was easy.\n> My friends were at home.\n\n## Savol\n> Were you at school yesterday? — No, I wasn’t.',
            '## To be в прошедшем времени\n- I / he / she / it **was**\n- you / we / they **were**\n\n> The lesson was easy.\n> My friends were at home.\n\n## Вопрос\n> Were you at school yesterday? — No, I wasn’t.',
            '## The past of to be\n- I / he / she / it **was**\n- you / we / they **were**\n\n> The lesson was easy.\n> My friends were at home.\n\n## The question\n> Were you at school yesterday? — No, I wasn’t.',
          ],
          quiz: [
            {
              prompt: 'We ___ at the library yesterday.',
              options: ['were', 'was', 'are', 'is'],
              why: ['We bilan were.', 'С we нужно were.', 'We goes with were.'],
            },
            {
              prompt: 'The film ___ very funny.',
              options: ['was', 'were', 'are', 'be'],
              why: ['The film = it, shuning uchun was.', 'The film = it, поэтому was.', 'The film = it, so we use was.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the question.',
              options: ['Were you at home yesterday?'],
              why: ['Savolda were oldinga chiqadi.', 'В вопросе were выходит вперёд.', 'In a question “were” moves to the front.'],
            },
          ],
          project: {
            title: ['Mening haftam', 'Моя неделя', 'My week'],
            body: [
              'Oʻtgan haftangiz haqida 3 sahifalik kundalik tayyorlang: rasm, kun va har sahifada 3–4 gap.',
              'Сделайте дневник прошлой недели на 3 страницы: рисунок, день и по 3–4 предложения на странице.',
              'Make a three-page diary about your last week: a picture, the day and 3–4 sentences on each page.',
            ],
            dueInDays: 14,
          },
        },
      ],
    },
  ],
};

export const confidentEnglish: CourseSeed = {
  slug: 'confident-english-a2',
  title: ['Ishonch bilan gapiramiz', 'Говорим уверенно', 'Speak with Confidence'],
  description: [
    'Oʻz hikoyangizni aytish, narsalarni solishtirish va rejalar haqida gapirish: A2 darajasi.',
    'Рассказать свою историю, сравнить вещи и поговорить о планах: уровень A2.',
    'Tell your story, compare things and talk about your plans: level A2.',
  ],
  track: 'GENERAL',
  level: 'A2',
  cover: 'a2',
  modules: [
    {
      title: ['Mening hikoyam', 'Моя история', 'My story'],
      lessons: [
        {
          title: ['Nima boʻldi? Past simple', 'Что случилось? Past simple', 'What happened? The past simple'],
          theory: [
            '## Tugagan ish\nOʻtmishda tugagan ish uchun koʻp feʼllarga **-ed** qoʻshamiz:\n> I start**ed** English in May.\n\nBaʼzi feʼllar oʻzgaradi, ularni yodlaymiz:\n- go → **went**\n- see → **saw**\n- buy → **bought**\n- tell → **told**\n\n## Savol va inkor\n**Did** kelsa, feʼl asl holiga qaytadi:\n> Did you **see** the film? — No, I didn’t **go**.',
            '## Законченное действие\nК большинству глаголов в прошлом добавляем **-ed**:\n> I start**ed** English in May.\n\nНекоторые глаголы меняются, их запоминаем:\n- go → **went**\n- see → **saw**\n- buy → **bought**\n- tell → **told**\n\n## Вопрос и отрицание\nПосле **did** глагол возвращается к начальной форме:\n> Did you **see** the film? — No, I didn’t **go**.',
            '## A finished action\nMost verbs take **-ed** in the past:\n> I start**ed** English in May.\n\nSome verbs change, and we learn them by heart:\n- go → **went**\n- see → **saw**\n- buy → **bought**\n- tell → **told**\n\n## Questions and negatives\nAfter **did** the verb goes back to its first form:\n> Did you **see** the film? — No, I didn’t **go**.',
          ],
          audio: {
            file: 'lesson-07',
            title: ['Birinchi ingliz tilidagi suhbatim', 'Мой первый разговор на английском', 'My first talk in English'],
            text: 'Last summer a new neighbour moved into our house. She did not speak Uzbek, so I said hello in English. I was very nervous and I forgot the word for sugar. She laughed, went to her kitchen and came back with it. We drank tea and talked for an hour. That evening I told my mother that English really works!',
          },
          quiz: [
            {
              prompt: 'I ___ my English course last year.',
              options: ['started', 'start', 'starting', 'did started'],
              why: ['Last year — tugagan vaqt: started.', 'Last year — законченное время: started.', '“Last year” is finished, so we say started.'],
            },
            {
              prompt: 'Did you ___ the teacher?',
              options: ['see', 'saw', 'seen', 'sees'],
              why: ['Did dan keyin feʼl asl holida.', 'После did глагол в начальной форме.', 'After did we use the first form.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the sentence.',
              options: ['We talked for an hour.'],
              why: ['Kim, nima qildi, qancha vaqt.', 'Кто, что сделал, сколько времени.', 'Who, what they did, how long.'],
            },
            {
              type: 'SHORT',
              prompt: 'Write the past form of “go”.',
              options: ['went'],
              why: ['Go → went.', 'Go → went.', 'Go → went.'],
            },
          ],
          speaking: {
            slug: 'a2-funny-story',
            title: ['Kulgili voqea', 'Забавный случай', 'A funny story'],
            body: [
              'Sizga yoki doʻstingizga boʻlgan kulgili voqeani aytib bering: qachon boʻldi, nima boʻldi, qanday tugadi.',
              'Расскажите забавный случай из жизни: когда это было, что произошло и чем закончилось.',
              'Tell a funny story from your life: when it was, what happened and how it ended.',
            ],
            seconds: 90,
          },
        },
        {
          title: ['Qaysi biri yaxshiroq?', 'Что лучше?', 'Which one is better?'],
          theory: [
            '## Ikki narsani solishtirish\n- qisqa soʻz: cheap → **cheaper than**\n- uzun soʻz: interesting → **more interesting than**\n- alohida: good → **better**, bad → **worse**\n\n> This book is easier than that one.\n\n## Eng…\n> It is **the best** song in the film.\n> She is **the most** patient teacher.',
            '## Сравниваем два предмета\n- короткое слово: cheap → **cheaper than**\n- длинное слово: interesting → **more interesting than**\n- особые: good → **better**, bad → **worse**\n\n> This book is easier than that one.\n\n## Самый…\n> It is **the best** song in the film.\n> She is **the most** patient teacher.',
            '## Comparing two things\n- a short word: cheap → **cheaper than**\n- a long word: interesting → **more interesting than**\n- special ones: good → **better**, bad → **worse**\n\n> This book is easier than that one.\n\n## The top one\n> It is **the best** song in the film.\n> She is **the most** patient teacher.',
          ],
          quiz: [
            {
              prompt: 'Speaking is ___ than grammar for me.',
              options: ['easier', 'more easy', 'easyer', 'easiest'],
              why: ['Easy → easier.', 'Easy → easier.', 'Easy → easier.'],
            },
            {
              prompt: 'This film is ___ interesting than the book.',
              options: ['more', 'most', 'much', 'many'],
              why: ['Uzun sifat bilan more … than.', 'С длинным прилагательным more … than.', 'A long adjective takes “more … than”.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the sentence.',
              options: ['This song is better than that one.'],
              why: ['Good → better, keyin than.', 'Good → better, затем than.', 'Good → better, then “than”.'],
            },
          ],
          writing: {
            slug: 'a2-two-ways-to-learn',
            title: ['Ikki xil oʻqish', 'Два способа учиться', 'Two ways to learn'],
            body: [
              'Yolgʻiz oʻqish va guruhda oʻqishni solishtiring. Qaysi biri sizga yaxshiroq va nega?',
              'Сравните учёбу в одиночку и в группе. Что лучше для вас и почему?',
              'Compare learning alone and learning in a group. Which is better for you, and why?',
            ],
            minWords: 40,
            maxWords: 120,
          },
        },
        {
          title: ['Rejalarim: going to va will', 'Мои планы: going to и will', 'My plans: going to and will'],
          theory: [
            '## Oldindan qilingan reja\n> I am **going to** take an exam in June.\n\n## Hozir qabul qilingan qaror\n> The bag is heavy. — I**’ll** help you!\n\n## Inkor\n- I’m **not going to** give up.\n- I **won’t** be late.',
            '## Заранее решённый план\n> I am **going to** take an exam in June.\n\n## Решение прямо сейчас\n> The bag is heavy. — I**’ll** help you!\n\n## Отрицание\n- I’m **not going to** give up.\n- I **won’t** be late.',
            '## A plan you already have\n> I am **going to** take an exam in June.\n\n## A decision made right now\n> The bag is heavy. — I**’ll** help you!\n\n## Negatives\n- I’m **not going to** give up.\n- I **won’t** be late.',
          ],
          quiz: [
            {
              prompt: '“It’s cold in here.” — “I ___ close the window.”',
              options: ['’ll', 'am', 'going to', 'did'],
              why: ['Hozirgi qaror: I’ll.', 'Решение прямо сейчас: I’ll.', 'A decision made now: I’ll.'],
            },
            {
              prompt: 'We are ___ to study together on Sunday. It is our plan.',
              options: ['going', 'go', 'will', 'gone'],
              why: ['Reja: be going to.', 'План: be going to.', 'A plan: be going to.'],
            },
            {
              type: 'ORDER',
              prompt: 'Build the sentence.',
              options: ['I am going to learn ten new words.'],
              why: ['I am going to, keyin feʼl.', 'I am going to, затем глагол.', '“I am going to”, then the verb.'],
            },
          ],
          project: {
            title: ['Uch oylik reja', 'План на три месяца', 'A three-month plan'],
            body: [
              'Ingliz tili boʻyicha uch oylik rejangizni bir sahifada yozing: maqsad, har haftalik ish va oʻzingizni qanday tekshirasiz.',
              'Опишите на одной странице свой план по английскому на три месяца: цель, работа на каждую неделю и как вы себя проверите.',
              'Write a one-page plan for three months of English: your goal, the work for each week and how you will check yourself.',
            ],
            dueInDays: 14,
          },
        },
      ],
    },
  ],
};
