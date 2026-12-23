export type PolicyDocument = {
  file_name: string;
  title: string;
  publisher: string;
  issued_on: string;
  topic: string;
  page_count: number;
};

export type Filters = {
  file_names: string[];
  topic: string | null;
  issued_from: string | null;
  issued_to: string | null;
};

/** What can be read on one page: the whole page, or the part of it that the assistant read. */
export type DocumentPage = {
  title: string;
  publisher: string;
  issued_on: string;
  page: number;
  section: string | null;
  text: string;
};

export type Source = DocumentPage & { number: number };

export type Outcome = "answered" | "weak_evidence" | "not_in_sources" | "not_supported";

export type Message =
  | { type: "sources"; sources: Source[] }
  | { type: "statement"; text: string; sources: number[] }
  | { type: "finished"; outcome: Outcome; removed: number }
  | { type: "error"; message: string };

export async function loadDocuments(): Promise<PolicyDocument[]> {
  const response = await fetch("/api/documents");
  if (!response.ok) throw new Error("Could not load the documents");
  return response.json();
}

/** Ask a question and receive each message as soon as the server sends it. */
export async function* ask(
  question: string,
  filters: Filters,
  signal: AbortSignal,
): AsyncGenerator<Message> {
  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, ...filters }),
    signal,
  });
  if (!response.ok || !response.body) throw new Error("The question was not accepted");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let waiting = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (waiting + value).split("\n");
    waiting = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as Message;
  }
}

export function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
