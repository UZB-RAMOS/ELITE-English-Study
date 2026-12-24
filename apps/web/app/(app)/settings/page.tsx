import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { getThemes } from '@voyage/db';
import { ActionButton } from '@/components/features/action-button';
import { InstallApp } from '@/components/features/install-app';
import { PasswordForm } from '@/components/features/password-form';
import { PreferenceToggles } from '@/components/features/settings-form';
import { TelegramLink } from '@/components/features/telegram-link';
import { LanguageChoice } from '@/components/shell/language-choice';
import { ThemePicker } from '@/components/shell/theme-picker';
import { db } from '@/lib/db';
import { readMode, readTheme } from '@/lib/preferences';
import { requireUser } from '@/lib/session';
import { telegramReady } from '@/lib/telegram';

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations('settings'))('title') });

export default async function SettingsPage() {
  const user = await requireUser();
  const [t, tg, themes, locale, theme, mode, owned, { mutedTypes }, sessions] = await Promise.all([
    getTranslations('settings'),
    getTranslations('telegram'),
    getTranslations('themes'),
    getLocale(),
    readTheme(),
    readMode(),
    getThemes(db(), user.id),
    db().user.findUniqueOrThrow({ where: { id: user.id }, select: { mutedTypes: true } }),
    db().session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
  ]);
  return (
    <div className="max-w-2xl space-y-3">
      <h1 className="page-title">{t('title')}</h1>
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{themes('title')}</h2>
        <ThemePicker theme={theme} mode={mode} owned={owned} />
        <LanguageChoice current={locale} />
      </section>
      <PreferenceToggles reduceMotion={user.reduceMotion} mascot={user.mascot} mutedTypes={mutedTypes} />
      {telegramReady() && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">Telegram</h2>
          <p>{tg(user.telegramId ? 'linked' : 'linkText')}</p>
          {user.telegramId ? (
            <ActionButton label={tg('unlink')} path="/api/me/telegram" method="DELETE" confirm={{ title: tg('unlink'), text: tg('unlinkText') }} />
          ) : (
            <TelegramLink />
          )}
        </section>
      )}
      <InstallApp />
      <PasswordForm />
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">{t('devices')}</h2>
        <p>{t('devicesCount', { count: sessions })}</p>
        {sessions > 1 && (
          <ActionButton label={t('devicesOut')} path="/api/me/sessions" method="DELETE" confirm={{ title: t('devicesOut'), text: t('devicesText') }} />
        )}
      </section>
    </div>
  );
}
