'use client';

interface Props<T extends string | number> {
  label: string;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}
/** A row of choices where exactly one is on. */
export function Chips<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-sm font-medium" aria-hidden="true">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={option.disabled}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className="btn btn-secondary aria-pressed:bg-primary aria-pressed:text-primary-contrast px-4!"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
