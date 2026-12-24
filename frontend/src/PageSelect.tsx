import type { DocumentPage } from "./api";
import type { Place } from "./App";
import { foundPlace } from "./Strip";
import type { Turn } from "./useChat";

type Props = {
  turn: Turn | null;
  pages?: DocumentPage[];
  shown: DocumentPage | null;
  onOpen: (place: Place) => void;
};

/** The same choices as the strip, for a screen without room for it. */
export function PageSelect({ turn, pages = [], shown, onOpen }: Props) {
  const found = turn?.sources ?? [];
  if (found.length + pages.length === 0) return null;
  const places = new Map<string, { page: DocumentPage | null; place: Place }>([
    ["start", { page: null, place: "start" }],
    ...found.map((source) => [`found ${source.number}`, { page: source, place: foundPlace(turn!, source) }] as const),
    ...pages.map((page) => [`${page.title} ${page.page}`, { page, place: { page } }] as const),
  ]);
  const value = [...places].find(([, { page }]) => page === shown)?.[0];
  return (
    <select
      className="bar-select"
      aria-label="Page"
      value={value}
      onChange={(event) => onOpen(places.get(event.target.value)!.place)}
    >
      <option value="start">Start page</option>
      {found.length > 0 && (
        <optgroup label="Pages found, best first">
          {found.map((source) => (
            <option key={source.number} value={`found ${source.number}`}>
              {source.number}. {source.title}, page {source.page}
            </option>
          ))}
        </optgroup>
      )}
      {pages.length > 0 && (
        <optgroup label="All pages">
          {pages.map((page) => (
            <option key={`${page.title} ${page.page}`} value={`${page.title} ${page.page}`}>
              {page.title}, page {page.page}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
