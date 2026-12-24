import { getReview } from '@voyage/db';
import { economyConfig } from '@voyage/shared';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FlashcardSession } from '@/components/practice/flashcards';
import { Empty } from '@/components/ui/empty';
import { db } from '@/lib/db';
import { mediaUrl } from '@/lib/media';
import { requireStudent } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('cards'))('title') });

export default async function FlashcardsPage() {
  const user = await requireStudent();
  const [t, review] = await Promise.all([getTranslations('cards'), getReview(db(), user.id, economyConfig)]);
  return (
    <div className="max-w-4xl space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      {review.cards.length === 0 ? (
        <Empty text={t('none')} art="no-results" />
      ) : (
        <FlashcardSession
          cards={review.cards.map((card) => ({
            id: card.id,
            lemma: card.lemma,
            ipa: card.ipa,
            partOfSpeech: card.partOfSpeech,
            meaningUz: card.meaningUz,
            meaningRu: card.meaningRu,
            example: card.example,
            audio: mediaUrl(card.audioKey),
            box: card.box,
            answer: card.answer,
          }))}
        />
      )}
    </div>
  );
}
