import { isStaff } from '@voyage/db';
import { BRAND, formatShortDate, titleOf } from '@voyage/shared';
import { getTranslations } from 'next-intl/server';
import { readCertificate } from '@/lib/certificate';
import { env } from '@/lib/env';
import { makeCertificate } from '@/lib/pdf';
import { currentUser } from '@/lib/session';

/** The file holds the full name, so only its owner and staff can download it. The public page shows the public name. */
export const GET = async (_request: Request, { params }: { params: Promise<{ code: string }> }) => {
  const [user, { code }] = await Promise.all([currentUser(), params]);
  const found = user && (await readCertificate(code));
  if (!found || (found.userId !== user.id && !isStaff(user.role))) return new Response(null, { status: 404 });
  // The built-in fonts have no Cyrillic, so the paper is always in Uzbek (Latin).
  const t = await getTranslations({ locale: 'uz', namespace: 'contest' });
  const pdf = await makeCertificate({
    brand: BRAND.name,
    title: t('certificate'),
    name: `${found.user.surname} ${found.user.name}`,
    lines: [
      t('certificateText', { contest: titleOf(found.contest, 'uz'), place: found.place }),
      ...(found.team ? [`${t('team')}: ${found.team}`] : []),
      ...(found.topic ? [`${t('topic')}: ${titleOf(found.topic, 'uz')}`] : []),
    ],
    footer: [`${t('date')}: ${formatShortDate(found.issuedAt)}`, `${t('verifyCode')}: ${found.code}`, new URL(`/verify/${found.code}`, env().APP_URL).href],
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="certificate-${found.code}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
