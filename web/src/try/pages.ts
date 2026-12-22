import type { Filters, PolicyDocument } from "../api";
import data from "./documents.json";

export type Page = {
  document: PolicyDocument;
  number: number;
  section: string;
  text: string;
};

type Entry = {
  file_name: string;
  title: string;
  issued_on: string;
  topic: string;
  pages: string[][];
};

const entries: Entry[] = data;

export const pages: Page[] = entries.flatMap(({ pages: texts, ...entry }) => {
  const document = {
    ...entry,
    publisher: "Invented practice text, not a real rule",
    page_count: texts.length,
  };
  return texts.map(([section = "", text = ""], index) => ({
    document,
    number: index + 1,
    section,
    text,
  }));
});

export const documents: PolicyDocument[] = [...new Set(pages.map((page) => page.document))];

export function matches({ document }: Page, filters: Filters): boolean {
  return (
    (filters.file_names.length === 0 || filters.file_names.includes(document.file_name)) &&
    (filters.topic === null || filters.topic === document.topic) &&
    (filters.issued_from === null || document.issued_on >= filters.issued_from) &&
    (filters.issued_to === null || document.issued_on <= filters.issued_to)
  );
}
