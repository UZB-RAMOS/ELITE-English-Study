'use client';
import { useQuery } from '@tanstack/react-query';
import { dayKey, formatLongDate, formatMonth, formatNumber, shiftMonth } from '@voyage/shared';
import { ChevronLeft, ChevronRight, Coins, Sparkles, Zap } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Counter } from '@/components/ui/counter';
import { Dialog } from '@/components/ui/dialog';
import { QueryState } from '@/components/ui/query-state';
import { getJson } from '@/lib/client-api';
import type { LedgerReason } from '@/lib/message-keys';

const WALLETS = [
  { key: 'COIN', icon: Coins, tone: 'text-coin', shown: '' },
  { key: 'XP', icon: Sparkles, tone: 'text-xp', shown: 'max-sm:hidden' },
  { key: 'BATTLE_BOLT', icon: Zap, tone: 'text-bolt', shown: 'max-xl:hidden' },
] as const;
type Wallet = (typeof WALLETS)[number]['key'];
interface Month {
  total: number;
  entries: { id: string; amount: number; reason: LedgerReason; at: string; detail: string }[];
}
const signed = (amount: number) => (amount > 0 ? `+${formatNumber(amount)}` : formatNumber(amount));
const thisMonth = () => dayKey(new Date()).slice(0, 7);

function History({ wallet }: { wallet: Wallet }) {
  const t = useTranslations();
  const locale = useLocale();
  const [month, setMonth] = useState(thisMonth);
  const { data, error, refetch } = useQuery({
    queryKey: ['history', wallet, month],
    queryFn: () => getJson<Month>(`/api/me/history?currency=${wallet}&month=${month}`),
    staleTime: 0,
  });
  const days = Map.groupBy(data?.entries ?? [], (entry) => dayKey(new Date(entry.at)));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" aria-label={t('common.previousMonth')} onClick={() => setMonth(shiftMonth(month, -1))} className="btn btn-secondary px-3!">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <p className="text-center" aria-live="polite">
          <span className="block font-semibold">{formatMonth(month, locale)}</span>
          <span className="text-2xl font-bold tabular-nums">{data ? signed(data.total) : '…'}</span>
        </p>
        <button
          type="button"
          aria-label={t('common.nextMonth')}
          disabled={month >= thisMonth()}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="btn btn-secondary px-3!"
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>
      {!data && <QueryState error={error} onRetry={() => void refetch()} />}
      {data?.entries.length === 0 && <p className="text-muted py-6 text-center">{t('wallet.empty')}</p>}
      {[...days].map(([day, entries]) => (
        <section key={day} className="space-y-1">
          <h3 className="text-muted text-sm font-medium">{formatLongDate(new Date(`${day}T12:00:00+05:00`), locale)}</h3>
          <ul className="divide-border divide-y">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block">{t(`wallet.reason.${entry.reason}`)}</span>
                  {entry.detail && <span className="text-muted block truncate text-sm">{entry.detail}</span>}
                </span>
                <span className={`shrink-0 font-bold tabular-nums ${entry.amount > 0 ? 'text-success' : 'text-danger'}`}>{signed(entry.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Three wallets in the top bar. Narrow screens show fewer of them; the window behind any of them has all three. */
export function WalletChips({ balances }: { balances: Record<Wallet, number> }) {
  const t = useTranslations('wallet');
  const router = useRouter();
  const path = usePathname();
  const asked = useSearchParams().get('coins') === '1';
  const [open, setOpen] = useState(false);
  const [wallet, setWallet] = useState<Wallet>('COIN');
  const show = (value: boolean) => {
    setOpen(value);
    if (!value && asked) router.replace(path, { scroll: false });
  };
  return (
    <>
      {WALLETS.map(({ key, icon: Icon, tone, shown }) => (
        <button
          key={key}
          type="button"
          aria-haspopup="dialog"
          title={t(key)}
          onClick={(event) => {
            event.currentTarget.focus();
            setWallet(key);
            show(true);
          }}
          className={`bg-surface-2 rounded-control inline-flex min-h-11 items-center gap-1 px-2 font-bold sm:px-3 ${shown}`}
        >
          <Icon className={`size-4 ${tone}`} aria-hidden="true" />
          <span className="sr-only">{t(key)}: </span>
          <Counter value={balances[key]} />
        </button>
      ))}
      <Dialog title={t('title')} open={open || asked} onOpenChange={show}>
        <div className="space-y-4">
          <div role="group" aria-label={t('tabs')} className="bg-surface-2 rounded-control flex p-1">
            {WALLETS.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-pressed={wallet === key}
                aria-label={`${t(key)}: ${formatNumber(balances[key])}`}
                onClick={() => setWallet(key)}
                className="text-muted aria-pressed:bg-primary aria-pressed:text-primary-contrast rounded-control inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 px-2 font-semibold tabular-nums"
              >
                <Icon className="size-4" aria-hidden="true" />
                {formatNumber(balances[key])}
              </button>
            ))}
          </div>
          <p>
            <span className="font-semibold">{t(wallet)}.</span> <span className="text-muted">{t(`about.${wallet}`)}</span>
          </p>
          <History key={wallet} wallet={wallet} />
        </div>
      </Dialog>
    </>
  );
}
