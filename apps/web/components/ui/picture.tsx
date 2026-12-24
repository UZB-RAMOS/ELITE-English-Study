'use client';
import { ImageOff } from 'lucide-react';
import Image, { type ImageProps } from 'next/image';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

const TRIES = 3;

/**
 * A picture that may be missing or slow to arrive: a course cover that the school sends later, or a photo in a post.
 * It asks again by itself, also when the connection returns; until then the place shows an icon and the description.
 * Files of students come from a signed address, so they pass `unoptimized`.
 */
export function Picture({ alt, className = '', ...props }: ImageProps & { alt: string }) {
  const t = useTranslations('common');
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  // The picture can fail before the page becomes interactive, and then no event reaches React.
  const check = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.currentSrc && image.naturalWidth === 0) setFailed(true);
  }, []);
  useEffect(() => {
    if (!failed) return;
    const again = () => {
      setFailed(false);
      setAttempt((value) => value + 1);
    };
    window.addEventListener('online', again);
    const timer = attempt < TRIES ? setTimeout(again, 1_500 * 2 ** attempt) : undefined;
    return () => {
      window.removeEventListener('online', again);
      clearTimeout(timer);
    };
  }, [failed, attempt]);
  if (failed)
    return (
      <span
        role="img"
        aria-label={alt || t('pictureMissing')}
        className={`bg-surface-2 text-muted flex flex-col items-center justify-center gap-2 p-3 text-center text-sm ${className}`}
      >
        <ImageOff className="size-8" aria-hidden="true" />
        <span aria-hidden="true">{t('pictureMissing')}</span>
      </span>
    );
  return <Image key={attempt} ref={check} alt={alt} className={className} onError={() => setFailed(true)} {...props} />;
}
