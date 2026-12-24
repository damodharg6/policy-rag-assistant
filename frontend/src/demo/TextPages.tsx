/** The pages that are only text. Every sentence inside <Line> can be the answer to a question. */
import { Fragment } from "react";
import film from "./film.json";
import { REPOSITORY, TRY } from "./links";
import { Line, Paragraph, Sheet } from "./Sheet";
import { Film } from "./Film";
import results from "./results.json";
import { percent } from "./numbers";

export function About() {
  const { right_answers: answered } = results;
  return (
    <Sheet id="about">
      <dl className="memo">
        <dt>From</dt>
        <dd>
          <Line>Giddaluru Damodhar, as a student project</Line>
        </dd>
        <dt>To</dt>
        <dd>Anyone who has to find one rule in a long document</dd>
        <dt>Subject</dt>
        <dd>
          <h1 id="about-title" className="subject">
            Answers about RBI rules that show their page
          </h1>
        </dd>
      </dl>
      <Paragraph number={1} note="Ask this document a question. It marks the line that answers.">
        <Line>
          The assistant searches the real documents and lets a language model answer only from what it
          found.
        </Line>{" "}
        <Line>It removes every sentence that has no real source.</Line>{" "}
        <Line>If nothing is left, it says “I don’t know”.</Line>
      </Paragraph>
      <Paragraph number={2}>
        <Line>
          It is for people who need one time limit or one fee from the rules of the Reserve Bank of
          India (RBI), and who want to see where it is written.
        </Line>
      </Paragraph>
      <Paragraph number={3} note="A small test. Page 5 has all the numbers.">
        <Line>
          In the first test, {answered.right} of {answered.of} questions got the right fact with the
          right page, which is {percent(answered.right, answered.of)}.
        </Line>{" "}
        <Line>
          These questions were also used to improve the system, so the score flatters it.
        </Line>
      </Paragraph>
      <Paragraph number={4}>
        <Line>You can try it in your browser, free and with no account.</Line>{" "}
        <Line>The public version answers from invented practice rules, not from real RBI rules.</Line>
      </Paragraph>
      <p className="actions">
        <a href={TRY} className="paper-key paper-key-full">
          Try the assistant
        </a>
        <a href="#film">Watch it work, 50 seconds</a>
      </p>
      <div className="para footnote mt-auto">
        <Line>
          For study only. Not legal or financial advice, and not connected to the Reserve Bank of
          India.
        </Line>
      </div>
    </Sheet>
  );
}

export function Why() {
  return (
    <Sheet id="why">
      <Paragraph>
        <Line>Reserve Bank of India rules are long documents that change over time.</Line>{" "}
        <Line>Finding one time limit or one fee can mean reading many pages.</Line>
      </Paragraph>
      <Paragraph note="The reason for the whole project.">
        <Line>
          A language model can read them quickly, but it can also write a rule that does not exist,
          in the same confident voice.
        </Line>{" "}
        <Line>For rules, a wrong number is worse than no answer.</Line>
      </Paragraph>
      <Paragraph>
        <Line>So the goal is not only an answer.</Line>{" "}
        <Line>It is an answer you can check in a few seconds.</Line>{" "}
        <Line>
          The steps are built without a RAG framework, so each one can be read, tested and
          explained.
        </Line>
      </Paragraph>
      <Film />
    </Sheet>
  );
}

export function Prepare() {
  const part = film.parts[0]!;
  return (
    <Sheet id="prepare">
      <ol>
        <li>
          <Paragraph number={1} title="Read.">
            <Line>Each PDF is read page by page.</Line>{" "}
            <Line>Repeated headers and page numbers are removed.</Line>
          </Paragraph>
        </li>
        <li>
          <Paragraph number={2} title="Split." note="A part never crosses a page, so its page number is exact.">
            <Line>Pages are cut into small parts at headings and full sentences.</Line>
          </Paragraph>
        </li>
        <li>
          <Paragraph number={3} title="Describe.">
            <Line>
              A small model turns each part into 384 numbers that stand for its meaning.
            </Line>
          </Paragraph>
        </li>
        <li>
          <Paragraph number={4} title="Store.">
            <Line>
              PostgreSQL keeps the text, the page, the words and the numbers together.
            </Line>
          </Paragraph>
        </li>
      </ol>
      <figure className="figure">
        <div className="part">
          <table>
            <tbody>
              <tr>
                <th scope="row">Document</th>
                <td>{part.title}</td>
              </tr>
              <tr>
                <th scope="row">Page</th>
                <td>{part.page}</td>
              </tr>
              <tr>
                <th scope="row">Text</th>
                <td>
                  {part.section}
                  <br />
                  {part.text}
                </td>
              </tr>
              <tr>
                <th scope="row">Meaning</th>
                <td>
                  <Numbers values={part.numbers} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <figcaption className="caption">
          <b>Figure 2.</b> One part as the database keeps it. The bars are the first{" "}
          {part.numbers.length} of its 384 numbers, up for more than zero and down for less. The text
          is invented practice text. The numbers are real output.
        </figcaption>
      </figure>
    </Sheet>
  );
}

function Numbers({ values }: { values: number[] }) {
  const largest = Math.max(...values.map(Math.abs));
  return (
    <svg
      viewBox={`0 0 ${values.length * 16} 80`}
      role="img"
      aria-label={`${values.length} bars, some up and some down`}
      className="block w-full"
    >
      <line x1="0" x2={values.length * 16} y1="40" y2="40" stroke="currentColor" />
      {values.map((value, index) => {
        const height = Math.max(1, (Math.abs(value) / largest) * 38);
        return (
          <rect
            key={index}
            x={index * 16 + 3}
            y={value > 0 ? 40 - height : 40}
            width="9"
            height={height}
            fill={value > 0 ? "currentColor" : "white"}
            stroke="currentColor"
          />
        );
      })}
    </svg>
  );
}

const CHOICES = [
  {
    question: "Why not just ask a chatbot?",
    answer: [
      "A general chatbot answers from memory.",
      "It can mix old and new rules, or invent a page number, and you cannot see which sentence is safe.",
      "Here the answer comes only from documents you chose.",
    ],
  },
  {
    question: "Why use two searches?",
    answer: [
      "People ask about “old customer files”, but a rule says “preserve records”.",
      "Keyword search is good at exact terms, and meaning search is good at different words.",
      "Together they miss less.",
    ],
  },
  {
    question: "Why check sources in code?",
    note: "The main idea of the project.",
    answer: [
      "Asking a model to be honest is a request.",
      "Looking up a source number in a list is a fact.",
      "The check does not depend on the model behaving well, so it also helps when a document contains hidden orders.",
    ],
  },
  {
    question: "Why split each page on its own?",
    answer: [
      "A piece of text that covers two pages can only say “page 4 or 5”.",
      "Keeping every piece on one page makes the page number exact.",
    ],
  },
  {
    question: "Why a local model?",
    answer: [
      "It is free, works without an account, and no question leaves the computer.",
      "The cost is a smaller model, which makes the check even more important.",
    ],
  },
  {
    question: "Why one database?",
    answer: [
      "PostgreSQL holds the documents, the words and the vectors.",
      "One system is easier to run, and a document and its search data are always saved together.",
    ],
  },
];

export function Choices() {
  return (
    <Sheet id="choices">
      {CHOICES.map(({ question, note, answer }) => (
        <Paragraph key={question} title={question} note={note}>
          {answer.map((sentence) => (
            <Fragment key={sentence}>
              <Line>{sentence}</Line>{" "}
            </Fragment>
          ))}
        </Paragraph>
      ))}
    </Sheet>
  );
}

const LIMITS = [
  "Each question is answered on its own, so the assistant does not remember the question before it.",
  "Scanned PDFs are refused, because reading pictures (OCR) is not built.",
  "Tables are read as plain lines of text, so their columns are lost.",
  "It is a single-user app for your own computer, and it has no login.",
  "It has been tested on one Mac so far: Apple M2, 16 GB RAM.",
];

export function Limits() {
  return (
    <Sheet id="limits">
      <Paragraph title="The score.">
        <Line>The numbers on page 5 are a first look, not a final score.</Line>{" "}
        <Line>
          The plan is 100 questions checked by hand, with 30 kept aside for the final test.
        </Line>{" "}
        <Line>Results will be published even if they miss the goals.</Line>
      </Paragraph>
      <Paragraph title="The check." note="So read the source too.">
        <Line>The check proves that a source is real.</Line>{" "}
        <Line>It does not prove that the source supports the sentence.</Line>{" "}
        <Line>In one test the app cited the right page and still gave a wrong amount.</Line>{" "}
        <Line>That is why the app shows the source text beside the answer.</Line>
      </Paragraph>
      <Paragraph title="The public version.">
        <Line>The public version is smaller than the full one.</Line>{" "}
        <Line>
          It has practice documents only, and it shows the sentence it found instead of writing an
          answer.
        </Line>{" "}
        <Line>The scores on page 5 are from the full version.</Line>
      </Paragraph>
      <div className="para" data-about="Known limits of the full version">
        <h3 className="font-bold">Known limits of the full version</h3>
        <ul className="mt-1 list-disc pl-[1.2em]">
          {LIMITS.map((limit) => (
            <li key={limit}>
              <Line>{limit}</Line>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

export function Paper() {
  return (
    <Sheet id="paper">
      <div className="paper-entry">
        <a href="paper.pdf" target="_blank" rel="noopener" aria-label="Open the paper">
          <img src="paper.png" alt="First page of the paper" width="288" height="407" loading="lazy" />
        </a>
        <div data-about="The paper">
          <h3 className="text-[1.25em] leading-tight font-semibold text-balance">
            Checked Citations: A Local Question-Answering Assistant for Banking Regulations
          </h3>
          <p className="mt-[0.7em]">Giddaluru Damodhar</p>
          <p className="mt-[0.7em]">
            <Line>The paper is a technical report and is not peer reviewed.</Line>
          </p>
          <p className="mt-[0.7em]">
            <Line>
              It has the method, the first results, what broke on real documents, and what the
              system still gets wrong.
            </Line>
          </p>
          <p className="actions">
            <a href="paper.pdf" target="_blank" rel="noopener" className="paper-key paper-key-full">
              Read the paper
            </a>
            <a href="paper.pdf" download="checked-citations.pdf">
              Save the PDF
            </a>
          </p>
        </div>
      </div>
      <Paragraph>
        If you find a mistake in the paper, please{" "}
        <a href={`${REPOSITORY}/issues/new?title=Paper%20review:%20`}>send a review on GitHub</a>. The
        code, the tests and all answers from the first test are in{" "}
        <a href={REPOSITORY}>the same repository</a>.
      </Paragraph>
    </Sheet>
  );
}
