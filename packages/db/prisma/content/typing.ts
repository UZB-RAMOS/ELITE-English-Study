/** SAMPLE typing texts written for this project. */
/** Eight short stories, the longest words in the last ones. The names stand in the messages under `typing.story`. */
export const stories: Record<string, string[]> = {
  morning: [
    'I wake up at seven and open the window. The kitchen smells of fresh bread, and my English book is already on the table next to a cup of tea.',
    'Today I learn one new word: curious. I write it on a small card, put the card in my pocket and say the word to the cat.',
  ],
  lesson: [
    'The new classroom has big windows and ten chairs. I sit next to a girl with a green bag. She smiles and says that it is her first day, too.',
    'Our teacher writes a question on the board. Nobody answers at first. Then one hand goes up, and soon the whole class wants to speak.',
  ],
  family: [
    'On Sunday the whole family sits around one table. My uncle cooks rice, my aunt cuts the bread, and the children count the plates.',
    'After dinner grandfather tells an old story. We know the ending very well, but we always ask him to tell it one more time.',
  ],
  garden: [
    'My grandmother talks to her roses. She says that flowers understand every language, but they like slow and friendly words the most.',
    'The bees are never in a hurry. They visit one flower after another, and in the evening they all find the way back to their small house.',
  ],
  library: [
    'The library is the quietest room in town. You hear only turning pages, the old clock and sometimes a small laugh from the corner with the comics.',
    'I opened a book to look at the pictures and closed it three hours later. The rain had stopped, and I had been to the bottom of the sea.',
  ],
  match: [
    'There was one minute left, and nobody had scored. The captain looked at the youngest player, passed him the ball and shouted only one word: run!',
    'We lost the first match, the second and the third. After the fourth one we were tired, dirty and very happy, because this time we had won.',
  ],
  invention: [
    'Her first lamp did not work, and neither did the next twelve. The thirteenth gave a weak yellow light, and she wrote in her notebook: getting closer.',
    'Although people laughed at the strange machine, the boy kept improving it. Every mistake taught him something that no book had ever explained.',
  ],
  letter: [
    'Dear future me, I hope that you still ask questions when everybody else is silent, and that you have not forgotten how nervous you were on your first day.',
    'If you are reading this in English without a dictionary, then all those evenings were worth it. Please write back, and tell me what we should learn next.',
  ],
};
export const words: Record<string, string> = {
  A1: 'the and you are with for this have from they what your when can said there use each which she how their will other about out many then them these some her would make like him into time look two more write see number way could people my than first water been call who find long down day did get come made may part',
  A2: 'always around because before better between bring buy carry change children city clean close country different early enough every example family far fast father few follow food friend garden great happy help holiday hour house important keep kind language last late learn leave letter listen little live market money morning mother mountain music name near never next night often open',
  B1: 'achieve advice afford although amount appear argue arrange attention average avoid behaviour belong benefit borrow breathe character choice colleague comfortable community compare complain condition consider convenient decision delay describe develop difference discover discuss education effort encourage environment especially eventually experience explain familiar foreign frequently government improve increase independent influence knowledge',
};
/** One phrase per line. */
export const phrases: Record<string, string> = {
  friends: [
    'How was your weekend?',
    'Would you like to come with us?',
    'That sounds like a good idea.',
    'Sorry, I am a little late.',
    'Could you help me with my bag?',
    'What time shall we meet?',
    'I have not seen you for ages!',
    'Let us keep in touch.',
  ].join('\n'),
  cafe: [
    'Can I have the menu, please?',
    'A cup of green tea, please.',
    'Is this dish very spicy?',
    'Could we have the bill?',
    'Everything was delicious.',
    'I am allergic to nuts.',
    'Do you have anything without meat?',
    'Keep the change.',
  ].join('\n'),
  school: [
    'Could you repeat that, please?',
    'What does this word mean?',
    'How do you spell it?',
    'I do not understand the question.',
    'May I open the window?',
    'We have a test on Friday.',
    'Let us work in pairs.',
    'I have already finished.',
  ].join('\n'),
};
/** The file names say nothing about the text. */
export const dictations: { key: string; file: string; body: string }[] = [
  { key: 'A1', file: 'dictation-01', body: 'my brother lives in a small town near the sea' },
  { key: 'A1', file: 'dictation-02', body: 'we have lunch at one and dinner at seven' },
  { key: 'A2', file: 'dictation-03', body: 'the weather was cold so we stayed at home and played games' },
  { key: 'A2', file: 'dictation-04', body: 'she usually walks to work but today she took a taxi' },
  { key: 'B1', file: 'dictation-05', body: 'although the road was narrow the driver did not slow down' },
  { key: 'B1', file: 'dictation-06', body: 'if you practise every day you will notice the difference soon' },
];
/** Seven steps of touch typing, then full sentences. */
export const course: string[] = [
  'fff jjj fj jf fjf jfj ddd kkk dk kd dkd kdk fd jk fdk jkd',
  'sss lll sl ls aaa ask add fall salad flask lads sad all ask dad',
  'ggg hhh gh hg half glad hall flag flash dash gas had shall glass',
  'ttt yyy rrr uuu try rut tray hurry star duty first study thirsty rush',
  'eee iii www ooo ppp qqq we open power quiet require write people queue',
  'zzz xxx ccc vvv bbb nnn mmm cave blaze mixed cabin vivid zoom number',
  'Now use every finger: the quick fox jumps over a lazy dog, and nobody looks at the keys.',
];
export const races: string[] = [
  'The fingers are ready and the clock is waiting. Three, two, one: go! The student who types fast and clean finishes first.',
  'Speed matters in a race, but care matters more. Every wrong letter costs you a moment, so breathe, look ahead and keep going.',
  'A good sentence is like a good song. It has a rhythm, it has a rest, and after the last word you want to hear it again.',
];
export const prix: string[] = [
  'The bell rings and twelve pens start to move together. In the first minute the front row takes the lead, but the competition has only just begun.',
  'The lights went out during the concert, yet nobody was angry. The choir kept singing, the audience held up their phones and the song sounded even better.',
  'Our school newspaper has four pages and nine writers. We argue about every headline, drink too much tea and always finish one minute before the deadline.',
  'The book fair opens at eight. Within minutes the hall is full of voices, paper bags and friendly arguments about the best story of the year.',
  'Learning a language is like planting a tree. For a long time you see almost nothing, and then one spring morning there is suddenly some shade.',
  'The new boy did not speak much, so we taught him our favourite game. By the end of the week he was explaining the rules to everybody else.',
  'On the final day we count our results: nine tests, four poems, two plays and one very tired teacher. Tomorrow a new group begins.',
];
