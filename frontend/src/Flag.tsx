type FlagProps = { page: number; number?: number; unused?: boolean };

/** A paper page flag. It points at the document and says on which page the line is. */
export function Flag({ page, number, unused }: FlagProps) {
  return (
    <span className={unused ? "flag flag-unused" : "flag"} aria-hidden="true">
      {number !== undefined && <span className="flag-number">{number}</span>}p. {page}
    </span>
  );
}

type ButtonProps = FlagProps & { label: string; current: boolean; onOpen: () => void };

export function FlagButton({ label, current, onOpen, ...flag }: ButtonProps) {
  return (
    <button
      type="button"
      className="flag-button"
      aria-label={label}
      aria-current={current || undefined}
      onClick={onOpen}
    >
      <Flag {...flag} />
    </button>
  );
}
