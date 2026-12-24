import { CardSkeleton } from '@/components/ui/card-boundary';

export default function Loading() {
  return (
    <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
      <CardSkeleton tall />
      <CardSkeleton />
    </div>
  );
}
