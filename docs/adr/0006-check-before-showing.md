# 0006: Check every sentence before showing it

**Decision:** the model writes one sentence per line, with source numbers like [1]. Code checks each
finished line. A line is shown only if every sentence in it has a source and every source number was
really found by the search. Anything else is removed, and the user is told how many lines were removed.

**Why not word by word:** streaming each word looks faster, but the user could read an invented rule
before the check removes it. Showing whole checked lines is almost as quick and never shows one.

**Strict on purpose:** every sentence must end with its own source, and nothing may follow the last one.
The first version looked for uncited sentences instead. A review showed that "**The fine is Rs. 1 crore.**
Banks keep records [1]." passed, because the first sentence borrowed the source of the second. If we cannot
tell where a sentence ends, the line is removed. A missing line is better than an invented rule.

**When we say "I don't know":**

1. The best part scores too low, so the model is not even asked.
2. The model says the sources do not answer the question.
3. Every line the model wrote failed the check.

**Text inside documents is data:** a document cannot close its own `<source>` tag, and the rules tell the
model to ignore orders in the text. If the model obeys an attack anyway, a line without a real source is
still removed.

**What this does not catch:** a real source number on a sentence that the source does not support. The
evaluation measures how often that happens, and the website shows the source text next to the answer so
the reader can check it.
