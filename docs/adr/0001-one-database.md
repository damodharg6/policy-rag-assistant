# 0001: One database for documents, keywords and meaning

**Decision:** use PostgreSQL with the pgvector extension for everything.

**Why:** the app needs normal tables, keyword search and vector search. PostgreSQL does all three, so
a document and its vectors are saved or removed in one transaction and can never disagree. There is
also only one service to run on a 16 GB laptop.

**Other option:** a separate vector database such as Qdrant. It can be faster with many millions of
vectors, but it adds a second system to keep in step.

**When to look again:** if the collection grows to millions of parts and search becomes too slow.
