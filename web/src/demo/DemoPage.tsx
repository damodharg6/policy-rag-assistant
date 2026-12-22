import { Film } from "./Film";
import { REPOSITORY, TRY } from "./links";
import { Results } from "./Results";
import { Start } from "./Start";
import { Walkthrough } from "./Walkthrough";


const CHOICES = [
  {
    question: "Why not just ask a chatbot?",
    answer:
      "A general chatbot answers from memory. It can mix old and new rules, or invent a page number, and you cannot see which sentence is safe. Here the answer comes only from documents you chose.",
  },
  {
    question: "Why use two searches?",
    answer:
      "People ask about “old customer files”, but a rule says “preserve records”. Keyword search is good at exact terms, and meaning search is good at different words. Together they miss less.",
  },
  {
    question: "Why check sources in code?",
    answer:
      "Asking a model to be honest is a request. Looking up a source number in a list is a fact. The check does not depend on the model behaving well, so it also helps when a document contains hidden orders.",
  },
  {
    question: "Why split each page on its own?",
    answer:
      "A piece of text that covers two pages can only say “page 4 or 5”. Keeping every piece on one page makes the page number exact.",
  },
  {
    question: "Why a local model?",
    answer:
      "It is free, needs no account, and no question leaves the computer. The cost is a smaller model, which makes the check even more important.",
  },
  {
    question: "Why one database?",
    answer:
      "PostgreSQL holds the documents, the words and the vectors. One system is easier to run, and a document and its search data are always saved together.",
  },
];

export function DemoPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-2 border-ink py-4">
        <p className="text-xl font-bold">Policy RAG Assistant</p>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href="#example" className="link">
            How it works
          </a>
          <a href="#start" className="link">
            Install
          </a>
          <a href={REPOSITORY} className="link">
            GitHub
          </a>
          <a href={TRY} className="button hidden sm:inline-block">
            Open the assistant
          </a>
        </nav>
      </header>

      <main>
        <div className="py-10">
          <h1 className="max-w-[20ch] text-4xl leading-tight font-bold text-balance sm:text-6xl">
            Answers about RBI rules that show their page
          </h1>
          <p className="mt-5 max-w-prose text-xl">
            The assistant searches the real documents, lets a language model answer only from what
            it found, and removes every sentence that has no real source. If nothing is left, it
            says “I don’t know”.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={TRY} className="button button-large inline-block">
              Try the assistant
            </a>
            <a href="#film" className="button button-large button-quiet inline-block">
              Watch it work, 50 seconds
            </a>
          </div>
          <p className="mt-3 text-muted">
            Free, no account. The public version answers from invented practice rules.
          </p>
        </div>

        <Film />

        <Walkthrough />

        <Results />

        <Start />

        <section className="grid gap-x-12 gap-y-4 py-14 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl font-bold text-balance">Why this project exists</h2>
          <div className="max-w-prose space-y-4 text-lg">
            <p>
              Reserve Bank of India rules are long documents that change over time. Finding one time
              limit or one fee can mean reading many pages.
            </p>
            <p>
              A language model can read them quickly, but it can also write a rule that does not
              exist, in the same confident voice. For rules, a wrong number is worse than no answer.
            </p>
            <p>
              So the goal is not only an answer. It is an answer you can check in a few seconds. The
              steps are built without a RAG framework, so each one can be read, tested and
              explained.
            </p>
          </div>
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-3xl font-bold">What happens before you ask</h2>
          <ol className="mt-6 grid gap-x-10 gap-y-6 text-lg sm:grid-cols-2 lg:grid-cols-4">
            <Step title="1. Read">
              Each PDF is read page by page. Repeated headers and page numbers are removed.
            </Step>
            <Step title="2. Split">
              Pages are cut into small parts at headings and full sentences.
            </Step>
            <Step title="3. Describe">
              A small model turns each part into 384 numbers that stand for its meaning.
            </Step>
            <Step title="4. Store">
              PostgreSQL keeps the text, the page, the words and the numbers together.
            </Step>
          </ol>
        </section>

        <section className="border-t border-line py-14">
          <h2 className="text-3xl font-bold">Choices and reasons</h2>
          <dl className="mt-6 grid gap-x-12 gap-y-8 text-lg md:grid-cols-2">
            {CHOICES.map(({ question, answer }) => (
              <div key={question}>
                <dt className="font-semibold">{question}</dt>
                <dd className="mt-1 max-w-prose">{answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="grid gap-x-12 gap-y-4 border-t border-line py-14 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl font-bold text-balance">What is not proven yet</h2>
          <div className="max-w-prose space-y-4 text-lg">
            <p>
              The numbers above are a first look, not a final score. The plan is 100 questions
              checked by hand, with 30 kept aside for the final test. Results will be published even
              if they miss the goals.
            </p>
            <p>
              The check proves that a source is real. It does not prove that the source supports the
              sentence. That is why the app shows the source text beside the answer.
            </p>
            <p>
              The public version is smaller than the full one. It has practice documents only, and it
              shows the sentence it found instead of writing an answer. The scores above are from the
              full version.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-ink py-6 text-muted">
        For study only. Not legal or financial advice, and not connected to the Reserve Bank of
        India.
      </footer>
    </div>
  );
}

function Step({ title, children }: { title: string; children: string }) {
  return (
    <li>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1">{children}</p>
    </li>
  );
}
