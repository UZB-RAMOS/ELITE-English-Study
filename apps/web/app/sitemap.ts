import type { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { env } from '@/lib/env';
import { features } from '@/lib/features';
import { languageLinks, PUBLIC_PATHS } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = new URL(env().APP_URL).origin;
  const flags = await features();
  const contests = flags.contests ? await db().contest.findMany({ where: { sample: false }, select: { slug: true, updatedAt: true }, take: 500 }) : [];
  const entry = (path: string, lastModified?: Date) => ({
    url: site + path,
    ...(lastModified && { lastModified }),
    alternates: { languages: Object.fromEntries(Object.entries(languageLinks(path)).map(([locale, address]) => [locale, site + address])) },
  });
  const open = PUBLIC_PATHS.filter((path) => (path !== '/events' || flags.events) && (path !== '/contests' || flags.contests));
  return [...open.map((path) => entry(path)), ...contests.map((contest) => entry(`/contests/${contest.slug}`, contest.updatedAt))];
}
