import type { Cefr } from '@voyage/shared';

/**
 * SAMPLE question bank of the placement test: eight questions per level. The first option is the right one; the seed moves it.
 * A school should replace it with a bank checked by its own methodologists.
 */
interface Level {
  grammar: string[];
  vocabulary: string[];
  reading: { passage: string; questions: string[] };
}
export const placementBank: Record<Cefr, Level> = {
  PRE_A1: {
    grammar: ['I ___ a boy.|am|is|are|be', 'This ___ a cat.|is|are|am|be', 'I have two ___.|apples|apple|an apple|a apples'],
    vocabulary: ['Which one is a colour?|green|chair|seven|bread', 'Which animal can fly?|bird|horse|cow|dog', 'You read it.|book|milk|shoe|door'],
    reading: {
      passage: 'Hi! I am Sara. I am eight. I have a dog. His name is Max. Max is brown.',
      questions: ['What is the dog’s name?|Max|Sara|Brown|Eight', 'How old is Sara?|eight|six|nine|ten'],
    },
  },
  A1: {
    grammar: ['She ___ to school every day.|goes|go|going|gone', '___ you like coffee?|Do|Does|Are|Is', 'There ___ three books on the desk.|are|is|be|has'],
    vocabulary: [
      'The day after Monday is ___.|Tuesday|Sunday|Thursday|Friday',
      'You sleep in a ___.|bedroom|kitchen|garden|bathroom',
      'My father’s brother is my ___.|uncle|aunt|cousin|grandfather',
    ],
    reading: {
      passage: 'Tom works in a hotel. He starts work at eight o’clock and finishes at four. He does not work on Sundays. On Sundays he plays football.',
      questions: [
        'When does Tom finish work?|at four|at eight|at noon|at five',
        'What does Tom do on Sundays?|He plays football.|He works in a hotel.|He cooks.|He studies.',
      ],
    },
  },
  A2: {
    grammar: [
      'We ___ to the cinema last night.|went|go|have gone|going',
      'This bag is ___ than that one.|cheaper|cheap|cheapest|more cheap',
      'I ___ dinner when you called.|was cooking|cook|am cooking|have cooked',
    ],
    vocabulary: [
      'Could you ___ me your pen for a minute?|lend|borrow|take|rent',
      'The film was so ___ that I fell asleep.|boring|bored|exciting|excited',
      'You need a ___ to show that you paid.|receipt|recipe|ticket office|menu',
    ],
    reading: {
      passage:
        'Dear guests, the swimming pool will be closed on Friday because of repairs. You can use the pool of the hotel across the street for free: just show your room key. We are sorry for any trouble.',
      questions: [
        'Why is the pool closed?|It is being repaired.|The weather is bad.|It is a holiday.|It is too small.',
        'What do guests need for the other pool?|a room key|money|a ticket|a passport',
      ],
    },
  },
  B1: {
    grammar: [
      'If it rains tomorrow, we ___ at home.|will stay|stayed|would stay|had stayed',
      'I have lived here ___ 2015.|since|for|from|during',
      'The letter ___ yesterday.|was sent|sent|has sent|is sending',
    ],
    vocabulary: [
      'I’m looking ___ to seeing you.|forward|after|for|up',
      'He apologised ___ being late.|for|about|of|to',
      'She decided to ___ up smoking.|give|take|make|put',
    ],
    reading: {
      passage:
        'When Dana moved to a smaller town, she expected to be bored. Instead, she found that shorter journeys to work gave her two extra hours a day, and she finally had time to learn the guitar. The only thing she misses is the variety of restaurants.',
      questions: [
        'What surprised Dana about the town?|She was not bored there.|It had many restaurants.|The work was harder.|The journeys were longer.',
        'What did she do with the extra time?|She learned an instrument.|She changed her job.|She opened a restaurant.|She travelled.',
      ],
    },
  },
  B2: {
    grammar: [
      'I wish I ___ more time yesterday.|had had|have|had|would have',
      'By next June she ___ here for ten years.|will have worked|will work|works|has worked',
      'He denied ___ the window.|breaking|to break|break|broke',
    ],
    vocabulary: [
      'The meeting was ___ off because of the storm.|called|put|turned|given',
      'Her explanation didn’t ___ sense.|make|do|have|take',
      'The new law will ___ into effect in May.|come|go out|get|bring',
    ],
    reading: {
      passage:
        'Remote work is often praised for its flexibility, yet several managers report an unexpected cost: newcomers learn more slowly. Much of what people pick up in an office is never written down, and questions that take ten seconds across a desk may wait hours in a chat.',
      questions: [
        'What problem do the managers describe?|New employees learn more slowly.|Offices cost too much.|People write too many reports.|Chats are not secure.',
        'Why does this happen?|Informal knowledge is harder to share online.|Newcomers are less qualified.|Managers do not answer at all.|Remote work has no flexibility.',
      ],
    },
  },
  C1: {
    grammar: [
      'Not until later ___ the mistake.|did we notice|we noticed|we did notice|have we noticed',
      '___ the traffic, we would have arrived on time.|Had it not been for|If not|Unless|Without being',
      'She insisted that he ___ present.|be|is|was being|will be',
    ],
    vocabulary: [
      'His argument was so ___ that no one could object.|compelling|compulsive|compulsory|complacent',
      'The evidence is ___; it supports neither side.|inconclusive|inconsiderate|incompatible|indifferent',
      'They tried to ___ over their differences before the visit.|paper|page|print|pencil',
    ],
    reading: {
      passage:
        'The critic’s enthusiasm for the novel is tempered by one reservation: its prose, for all its brilliance, keeps the reader at arm’s length. We admire the sentences without quite believing in the people they describe.',
      questions: [
        'What is the critic’s main reservation?|The characters feel distant.|The sentences are badly written.|The plot is too short.|The topic is out of date.',
        '“Tempered” in the text is closest in meaning to ___.|moderated|angered|hidden|increased',
      ],
    },
  },
};
