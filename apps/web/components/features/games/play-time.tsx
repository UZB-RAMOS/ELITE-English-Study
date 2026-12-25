'use client';
import { Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import { Duo } from '@/components/ui/duo';
import { callApi } from '@/lib/client-api';

/** Counts minutes while a game page is visible and closes it when the student's lesson begins. */
export function PlayTime({ minutes, counting, locks = false }: { minutes: number; counting: boolean; locks?: boolean }) {
  const t = useTranslations('games');
  const router = useRouter();
  const [total, setTotal] = useState(minutes);
  const ping = useEffectEvent(async () => {
    if (document.hidden) return;
    const result = await callApi<{ minutes: number; lockedUntil: string | null }>('/api/games/ping');
    if (!result.ok) return;
    setTotal(result.data.minutes);
    if (locks && result.data.lockedUntil) router.refresh();
  });
  useEffect(() => {
    if (!counting) return;
    const first = setTimeout(() => void ping());
    const timer = setInterval(() => void ping(), 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [counting]);
  return (
    <p className="text-muted flex items-center gap-2 font-medium tabular-nums">
      <Duo icon={Clock} className="size-6" />
      {t('todayMinutes', { count: total })}
    </p>
  );
}
