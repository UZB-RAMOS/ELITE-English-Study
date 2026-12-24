import { getBalances, getLoadouts, getOwnedHeroSkus, SHIELD_SKU } from '@voyage/db';
import { dayKey, economyConfig, formatNumber, formatShortDate, formatTime, HERO_ITEMS, pick, titleOf, TITLES, type HeroSlot } from '@voyage/shared';
import { Coins } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ActionButton } from '@/components/features/action-button';
import { BuyButton } from '@/components/features/buy-button';
import { ProductArt } from '@/components/features/shop-art';
import type { StepNumber } from '@/lib/steps';
import { Empty } from '@/components/ui/empty';
import { LinkTabs } from '@/components/ui/link-tabs';
import { db } from '@/lib/db';
import { requireStudent, type SessionUser } from '@/lib/session';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('nav'))('shop') });
const SECTIONS = ['hero', 'style', 'digital', 'history'] as const;
const SLOTS: HeroSlot[] = ['CHARACTER', 'OUTFIT', 'FRAME', 'BACKGROUND'];
const TONE = { ACCEPTED: 'text-warning', READY: 'text-accent', HANDED_OVER: 'text-success', CANCELLED: 'text-muted' } as const;

export default async function ShopPage({ searchParams }: PageProps<'/shop'>) {
  const [user, query, t, nav] = [await requireStudent(), await searchParams, await getTranslations('shop'), await getTranslations('nav')];
  const section = SECTIONS.find((item) => item === query.section) ?? 'hero';
  const slot = SLOTS.find((item) => item.toLowerCase() === query.slot) ?? 'CHARACTER';
  return (
    <div className="space-y-3">
      <h1 className="page-title">{nav('shop')}</h1>
      <LinkTabs label={nav('shop')} tabs={SECTIONS.map((key) => ({ href: `/shop?section=${key}`, label: t(`tab.${key}`), active: key === section }))} />
      <p className="text-muted">{t(`tabText.${section}`)}</p>
      {section === 'hero' && (
        <LinkTabs
          label={t('slots')}
          tabs={SLOTS.map((key) => ({ href: `/shop?section=hero&slot=${key.toLowerCase()}`, label: t(`slot.${key}`), active: key === slot }))}
        />
      )}
      {section === 'history' ? <Purchases userId={user.id} /> : <Shelf user={user} section={section} slot={slot} />}
    </div>
  );
}

async function Shelf({ user, section, slot }: { user: SessionUser; section: 'hero' | 'style' | 'digital'; slot: HeroSlot }) {
  const monthStart = new Date(`${dayKey(new Date()).slice(0, 7)}-01T00:00:00+05:00`);
  const hero = section === 'hero';
  const [t, steps, locale, products, balances, owned, bought, loadouts, streak, shields] = await Promise.all([
    getTranslations('shop'),
    getTranslations('steps'),
    getLocale(),
    db().product.findMany({
      where: { active: true, ...(hero ? { kind: 'HERO_ITEM', slot } : { kind: section === 'style' ? 'STYLE' : { in: ['DIGITAL', 'PHYSICAL'] } }) },
      orderBy: [{ price: 'asc' }, { sku: 'asc' }],
    }),
    getBalances(db(), user.id),
    getOwnedHeroSkus(db(), user.id),
    db().purchase.findMany({
      where: { userId: user.id, state: { not: 'CANCELLED' }, product: { kind: 'STYLE' } },
      select: { product: { select: { sku: true } } },
    }),
    getLoadouts(db(), [user.id]),
    db().streakState.findUnique({ where: { userId: user.id }, select: { shields: true } }),
    db().purchase.count({ where: { userId: user.id, state: { not: 'CANCELLED' }, createdAt: { gte: monthStart }, product: { sku: SHIELD_SKU } } }),
  ]);
  const has = new Set([...owned, ...bought.map((row) => row.product.sku)]);
  const gifts = hero ? HERO_ITEMS.filter((item) => item.price === 0 && item.slot === slot) : [];
  const loadout = loadouts.get(user.id)!;
  const { shieldMonthlyLimit } = economyConfig.streak;
  if (products.length + gifts.length === 0) return <Empty text={t('nothing')} />;
  const card = 'card flex flex-col gap-3 p-3! sm:p-4!';
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 min-[1920px]:grid-cols-5">
      {gifts.map((item) => (
        <li key={item.sku} className={card}>
          <ProductArt kind="HERO_ITEM" art={item.sku} loadout={loadout} className="w-full" />
          <h2 className="font-semibold">{titleOf(item, locale)}</h2>
          <p className="mt-auto flex min-h-11 items-center font-medium">
            {item.premium && !has.has(item.sku) ? (
              <Link href="/payments?tab=premium" className="text-accent inline-flex min-h-11 items-center underline">
                {t('premiumOnly')}
              </Link>
            ) : (
              <span className="text-success">{t('owned')}</span>
            )}
          </p>
        </li>
      ))}
      {products.map((product) => {
        const title = titleOf(product, locale);
        const shield = product.sku === SHIELD_SKU;
        const soldOut = product.stock === 0 && !product.preorder;
        const locked = product.minLevel > user.level;
        const blocked = soldOut
          ? t('soldOut')
          : locked
            ? t('needLevel', { step: steps(`${product.minLevel as StepNumber}`) })
            : shield && shields >= shieldMonthlyLimit
              ? t('monthLimit')
              : null;
        return (
          <li key={product.id} className={card}>
            <ProductArt kind={product.kind} art={product.art} loadout={loadout} className="w-full" />
            <div className="space-y-1">
              <h2 className="font-semibold text-balance">{title}</h2>
              <p className="inline-flex items-center gap-1.5 font-bold tabular-nums">
                <Coins className="text-coin size-4" aria-hidden="true" />
                {formatNumber(product.price)}
                <span className="sr-only"> COIN</span>
              </p>
              <p className="text-muted text-sm empty:hidden">{pick(product, 'description', locale)}</p>
              {shield && <p className="text-sm">{t('shields', { count: streak?.shields ?? 0, left: Math.max(0, shieldMonthlyLimit - shields) })}</p>}
              {product.stock !== null && !soldOut && <p className="text-muted text-sm">{t('stock', { count: product.stock })}</p>}
            </div>
            <div className="mt-auto">
              {has.has(product.sku) ? (
                <p className="text-success flex min-h-11 items-center font-medium">{t('owned')}</p>
              ) : blocked ? (
                <button type="button" disabled className="btn btn-secondary w-full px-2!">
                  {blocked}
                </button>
              ) : (
                <BuyButton productId={product.id} title={title} price={product.price} balance={balances.COIN} kind={product.kind} />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

async function Purchases({ userId }: { userId: string }) {
  const [t, locale, rows] = await Promise.all([
    getTranslations('shop'),
    getLocale(),
    db().purchase.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { product: { select: { ...TITLES, kind: true, art: true } } },
    }),
  ]);
  if (!rows.length) return <Empty text={t('noHistory')} />;
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
      {rows.map(({ id, code, price, state, createdAt, product }) => (
        <li key={id} className="card flex gap-4">
          <ProductArt kind={product.kind} art={product.art} className="size-20 shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="font-semibold">{titleOf(product, locale)}</h2>
            <p className="text-muted text-sm tabular-nums">
              {formatShortDate(createdAt)} {formatTime(createdAt)}, {formatNumber(price)} COIN
            </p>
            {product.kind === 'PHYSICAL' && <p className="font-mono text-lg font-bold tracking-widest">{code}</p>}
            <p className={`text-sm font-semibold ${TONE[state]}`}>{t(`state.${state}`)}</p>
            {state === 'ACCEPTED' && (
              <ActionButton
                label={t('cancel')}
                path={`/api/shop/purchases/${id}/cancel`}
                confirm={{ title: t('cancelTitle'), text: t('cancelText', { price: formatNumber(price) }) }}
              />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
