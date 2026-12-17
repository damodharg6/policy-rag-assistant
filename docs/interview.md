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
