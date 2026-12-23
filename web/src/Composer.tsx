import { type FormEvent, type KeyboardEvent, useState } from "react";
import type { Filters, PolicyDocument } from "./api";

type Props = {
  documents: PolicyDocument[];
  busy: boolean;
  onAsk: (question: string, filters: Filters) => void;
  onStop: () => void;
};

export function Composer({ documents, busy, onAsk, onStop }: Props) {
  const [question, setQuestion] = useState("");
  const [fileName, setFileName] = useState("");
  const [topic, setTopic] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const ready = question.trim().length >= 3 && !busy && documents.length > 0;
  const datesWrong = from !== "" && to !== "" && from > to;
  const active = [fileName, topic, from, to].filter(Boolean).length;
  const topics = [...new Set(documents.map((item) => item.topic))].sort();

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!ready || datesWrong) return;
    onAsk(question.trim(), {
      file_names: fileName ? [fileName] : [],
      topic: topic || null,
      issued_from: from || null,
      issued_to: to || null,
    });
    setQuestion("");
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  function clear() {
    setFileName("");
    setTopic("");
    setFrom("");
    setTo("");
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="question" className="sr-only">
        Your question
      </label>
      <div className="ask-field">
        <textarea
          id="question"
          rows={2}
          maxLength={500}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="For example a time limit"
        />
        {busy ? (
          <button key="stop" type="button" onClick={onStop} className="key">
            Stop
          </button>
        ) : (
          <button key="ask" type="submit" disabled={!ready || datesWrong} className="key">
            Ask
          </button>
        )}
      </div>
      <details className="mt-1.5">
        <summary className="w-fit cursor-pointer py-1 text-sm font-medium">
          {active ? `Filters (${active} on)` : "Filters"}
        </summary>
        <div className="grid grid-cols-2 gap-3 py-2">
          <label className="filter">
            Document
            <select value={fileName} onChange={(event) => setFileName(event.target.value)}>
              <option value="">All documents</option>
              {documents.map((item) => (
                <option key={item.file_name} value={item.file_name}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="filter">
            Topic
            <select value={topic} onChange={(event) => setTopic(event.target.value)}>
              <option value="">All topics</option>
              {topics.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="filter">
            Issued from
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="filter">
            Issued up to
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
        </div>
        {datesWrong && (
          <p role="alert" className="pb-2 text-sm font-semibold text-[#ffc2bb]">
            The first date must not be after the last date.
          </p>
        )}
        {active > 0 && (
          <button type="button" onClick={clear} className="pane-link pb-2 text-sm">
            Clear filters
          </button>
        )}
      </details>
    </form>
  );
}
