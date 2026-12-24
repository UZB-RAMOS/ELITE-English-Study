import type { Cefr } from '@voyage/shared';
import type { T3 } from './text';

/** SAMPLE vocabulary written for this project: lemma | IPA | part of speech | Uzbek | Russian | example. */
export interface DeckSeed {
  slug: string;
  title: T3;
  level: Cefr;
  track: 'KIDS' | 'GENERAL';
  words: string[];
}
export const decks: DeckSeed[] = [
  {
    slug: 'kids-first-words',
    title: ['Birinchi soʻzlarim', 'Мои первые слова', 'My first words'],
    level: 'PRE_A1',
    track: 'KIDS',
    words: [
      'apple|ˈæp.əl|noun|olma|яблоко|I eat a red apple.',
      'bread|bred|noun|non|хлеб|We buy warm bread every morning.',
      'milk|mɪlk|noun|sut|молоко|The cat drinks cold milk.',
      'water|ˈwɔː.tər|noun|suv|вода|Can I have some water?',
      'house|haʊs|noun|uy|дом|Our house has a blue door.',
      'door|dɔːr|noun|eshik|дверь|Please close the door.',
      'window|ˈwɪn.dəʊ|noun|deraza|окно|The bird is at the window.',
      'table|ˈteɪ.bəl|noun|stol|стол|The book is on the table.',
      'chair|tʃeər|noun|stul|стул|Sit on this green chair.',
      'school|skuːl|noun|maktab|школа|I walk to school with Ali.',
      'teacher|ˈtiː.tʃər|noun|oʻqituvchi|учитель|My teacher reads us a story.',
      'friend|frend|noun|doʻst|друг|She is my best friend.',
      'mother|ˈmʌð.ər|noun|ona|мама|My mother sings very well.',
      'father|ˈfɑː.ðər|noun|ota|папа|His father drives a bus.',
      'sister|ˈsɪs.tər|noun|opa, singil|сестра|My sister has a small dog.',
      'horse|hɔːs|noun|ot|лошадь|The white horse runs fast.',
      'bird|bɜːd|noun|qush|птица|A little bird sings outside.',
      'yellow|ˈjel.əʊ|adjective|sariq|жёлтый|The sun is big and yellow.',
      'happy|ˈhæp.i|adjective|xursand|счастливый|We are happy today.',
      'jump|dʒʌmp|verb|sakramoq|прыгать|The children jump and laugh.',
    ],
  },
  {
    slug: 'everyday-a1',
    title: ['Har kungi soʻzlar', 'Слова на каждый день', 'Everyday words'],
    level: 'A1',
    track: 'GENERAL',
    words: [
      'lesson|ˈles.ən|noun|dars|урок|Our lesson starts at nine.',
      'question|ˈkwes.tʃən|noun|savol|вопрос|May I ask a question?',
      'answer|ˈɑːn.sər|noun|javob|ответ|Your answer is right.',
      'word|wɜːd|noun|soʻz|слово|I learn a new word every day.',
      'letter|ˈlet.ər|noun|harf; xat|буква; письмо|Write the first letter here.',
      'notebook|ˈnəʊt.bʊk|noun|daftar|тетрадь|My notebook is on the desk.',
      'pencil|ˈpen.səl|noun|qalam|карандаш|Can I use your pencil?',
      'homework|ˈhəʊm.wɜːk|noun|uy vazifasi|домашнее задание|I do my homework after dinner.',
      'library|ˈlaɪ.brər.i|noun|kutubxona|библиотека|The library is quiet and warm.',
      'key|kiː|noun|kalit|ключ|Where is the key to the classroom?',
      'street|striːt|noun|koʻcha|улица|We live on this street.',
      'breakfast|ˈbrek.fəst|noun|nonushta|завтрак|I have eggs for breakfast.',
      'weekend|ˌwiːkˈend|noun|dam olish kunlari|выходные|What do you do at the weekend?',
      'music|ˈmjuː.zɪk|noun|musiqa|музыка|She listens to music in English.',
      'easy|ˈiː.zi|adjective|oson|лёгкий|The first exercise is easy.',
      'busy|ˈbɪz.i|adjective|band|занятый|My father is busy today.',
      'read|riːd|verb|oʻqimoq|читать|We read a short story in class.',
      'write|raɪt|verb|yozmoq|писать|Write your name here, please.',
      'listen|ˈlɪs.ən|verb|tinglamoq|слушать|Listen and repeat after me.',
      'speak|spiːk|verb|gapirmoq|говорить|I want to speak English well.',
    ],
  },
  {
    slug: 'daily-life-a2',
    title: ['Kundalik hayot', 'Повседневная жизнь', 'Everyday life'],
    level: 'A2',
    track: 'GENERAL',
    words: [
      'advice|ədˈvaɪs|noun|maslahat|совет|She gave me good advice.',
      'habit|ˈhæb.ɪt|noun|odat|привычка|Reading before bed is a good habit.',
      'weather|ˈweð.ər|noun|ob-havo|погода|The weather was warm in May.',
      'neighbour|ˈneɪ.bər|noun|qoʻshni|сосед|Our neighbour grows roses.',
      'appointment|əˈpɔɪnt.mənt|noun|uchrashuv, qabul|запись, встреча|I have an appointment at nine.',
      'receipt|rɪˈsiːt|noun|chek|чек|Keep the receipt for two weeks.',
      'mistake|mɪˈsteɪk|noun|xato|ошибка|Everyone can make a mistake.',
      'language|ˈlæŋ.ɡwɪdʒ|noun|til|язык|English is my third language.',
      'borrow|ˈbɒr.əʊ|verb|qarzga olmoq|брать взаймы|May I borrow your pen?',
      'explain|ɪkˈspleɪn|verb|tushuntirmoq|объяснять|Can you explain this rule?',
      'forget|fəˈɡet|verb|unutmoq|забывать|Do not forget your umbrella.',
      'improve|ɪmˈpruːv|verb|yaxshilamoq|улучшать|I want to improve my English.',
      'invite|ɪnˈvaɪt|verb|taklif qilmoq|приглашать|They invite us every summer.',
      'remember|rɪˈmem.bər|verb|eslamoq|помнить|I remember my first teacher.',
      'comfortable|ˈkʌm.fə.tə.bəl|adjective|qulay|удобный|These shoes are comfortable.',
      'dangerous|ˈdeɪn.dʒər.əs|adjective|xavfli|опасный|This road is dangerous at night.',
      'famous|ˈfeɪ.məs|adjective|mashhur|знаменитый|Samarkand is famous for its history.',
      'quiet|ˈkwaɪ.ət|adjective|sokin|тихий|We found a quiet café.',
      'usually|ˈjuː.ʒu.ə.li|adverb|odatda|обычно|He usually gets up at seven.',
      'together|təˈɡeð.ər|adverb|birga|вместе|We cook dinner together.',
    ],
  },
];
/** Neutral file names: the name must not tell the answer in a listening or spelling game. */
export const wordAudio = (deck: string, index: number): string => `/audio/words/${deck}-${String(index + 1).padStart(2, '0')}.wav`;
export const parseWord = (line: string) => {
  const [lemma, ipa, partOfSpeech, meaningUz, meaningRu, example] = line.split('|') as [string, string, string, string, string, string];
  return { lemma, ipa, partOfSpeech, meaningUz, meaningRu, example };
};
