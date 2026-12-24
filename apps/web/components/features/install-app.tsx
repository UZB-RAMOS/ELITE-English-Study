'use client';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { installStore, setInstallOffer } from '@/lib/browser-state';

const never = () => () => undefined;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;

/** A button where the browser can install by itself, a short instruction on iPhones, nothing elsewhere. */
export function InstallApp() {
  const t = useTranslations('install');
  const offer = useSyncExternalStore(installStore.subscribe, installStore.read, () => null);
  const apple = useSyncExternalStore(never, isApple, () => false);
  const installed = useSyncExternalStore(never, isInstalled, () => true);
  if (installed || (!offer && !apple)) return null;
  const install = async () => {
    await offer?.prompt();
    setInstallOffer(null);
  };
  return (
    <section className="card space-y-3">
      <h2 className="text-lg font-bold">{t('title')}</h2>
      <p>{t(offer ? 'text' : 'apple')}</p>
      {offer && (
        <button type="button" className="btn btn-primary" onClick={install}>
          <Download className="size-5" aria-hidden="true" />
          {t('button')}
        </button>
      )}
    </section>
  );
}
