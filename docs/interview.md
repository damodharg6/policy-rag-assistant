# Interview questions

Write the answers in your own words.

## Phase 1: setup

1. Why does `/health` return 503 when the database is down, while `/health/live` still returns 200?
2. Why keep vectors in PostgreSQL instead of a separate vector database?
3. What is a database migration, and why does it run before the API starts?

## Phase 2: document pipeline

1. Why does a part never cross a page, and what do we lose because of that?
2. Why do neighbouring parts repeat a little text?
3. How does the app know a file has not changed, and why is the split size part of that check?
4. Tell the story of the header bug: what went wrong, and which test found it?

## Phase 3: search

1. When does keyword search beat meaning search, and when is it the other way round?
2. Why merge the two lists by position and not by adding their scores?
3. Why is the re-ranker more accurate than the embedding model, and why not use it on every part?
4. Why is there no vector index yet, and when would you add one?

## Phase 4: answers

1. Why check whole lines before showing them, and not stream every word?
2. What is prompt injection, and which three things stop it here? What can still get through?
3. The citation is real, but is the sentence true? Explain the difference and how we measure it.
4. Why does the model sit behind an interface, and how did that help the tests?

## Phase 5: website

1. Why does the server send one JSON message per line, and not one big answer at the end?
2. Pressing Stop could send a half-typed question. Why did that happen, and how did a `key` fix it?
3. How does a new user check an answer without help?

## Review

1. A review found that "Rs. 500" was stored as "Rs. 5002". How can a PDF cause that?
2. Which test was missing when the citation check had a hole? What did we change in the rule itself?

## Phase 6: evaluation

1. An answer cited the right page and still had a wrong amount. Why did the first score call it right, and how did you fix the score?
2. Why can one limit on the re-ranker score not decide when to say "I don't know"?
3. Why are these numbers "development" results, and what do you need for a final score?
4. Smaller parts were not better. How did you find out?
