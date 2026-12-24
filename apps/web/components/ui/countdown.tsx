'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

/** Time until `until`. `minutes` comes from the server, so the first paint is already right. */
export function Countdown({ until, minutes: initial }: { until: number; minutes: number }) {
  const t = useTranslations('time');
  const [minutes, setMinutes] = useState(initial);
  useEffect(() => {
    const timer = setInterval(() => setMinutes(Math.max(0, Math.ceil((until - Date.now()) / 60_000))), 10_000);
    return () => clearInterval(timer);
  }, [until]);
  const [days, hours] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60)];
  return (
    <span className="tabular-nums">
      {days > 0 ? t('days', { days, hours }) : hours > 0 ? t('hours', { hours, minutes: minutes % 60 }) : t('minutes', { minutes })}
    </span>
  );
}
