/** A paper page flag. The same number and colour mark a sentence and the source it came from. */
const COLOURS = ["bg-flag-1", "bg-flag-2", "bg-flag-3", "bg-flag-4", "bg-flag-5"];

export function Flag({ number }: { number: number }) {
  return (
    <span className={`flag ${COLOURS[(number - 1) % COLOURS.length]}`} aria-hidden="true">
      {number}
    </span>
  );
}
