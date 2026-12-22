import { ask, type Filters, loadDocuments, type Message, type PolicyDocument } from "./api";

/** What the screen needs. The screen does not know if a server or the browser does the work. */
export interface Assistant {
  loadDocuments(): Promise<PolicyDocument[]>;
  ask(question: string, filters: Filters, signal: AbortSignal): AsyncIterable<Message>;
}

export const serverAssistant: Assistant = { loadDocuments, ask };
