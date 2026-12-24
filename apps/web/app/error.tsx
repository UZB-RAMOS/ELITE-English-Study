'use client';
import { ErrorCard, type ErrorProps } from '@/components/ui/error-card';

export default function RootError(props: ErrorProps) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <ErrorCard {...props} />
    </main>
  );
}
