interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** Two or three choices side by side, with one of them on. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: SegmentedProps<T>) {
  return (
    <fieldset className={`inline-flex bg-paper text-ink ink-frame ${className}`}>
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 flex-1 px-4 font-semibold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-paper"
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
