'use client';

export function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="bg-border-strong checked:bg-primary before:bg-surface relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:transition-transform checked:before:translate-x-5"
      />
    </label>
  );
}
