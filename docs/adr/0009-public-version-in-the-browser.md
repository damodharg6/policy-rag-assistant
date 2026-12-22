# 0009: A public version that runs in the browser

**Decision:** the website has a page where anyone can ask questions. It uses the same screen as the full app, but
a small search model runs inside the visitor's browser and the answer is the exact sentence it found.

**Why:** the language model needs 3.3 GB and the re-ranker 1.1 GB, so a public copy of the full app needs a paid
server. Without a page to try, a visitor could only watch the film.

**How:** the screen depends on an `Assistant` interface. `serverAssistant` calls the API and `practiceAssistant`
works in the browser. The model is `ms-marco-MiniLM-L-6-v2`, 23 MB, downloaded once per visitor. The build checks
the hash of every model file.

**What we give up:** it does not write answers in new words, and it knows six short documents. They are invented
and marked as such, because RBI documents are not copied into this repository.

**Limits:** 19 of 20 development questions get the right sentence, and all 10 without an answer get "I don't
know" (`npm run test:model`). The limits were chosen on these questions, so new questions may do worse.
