# 0003: A part never crosses a page

**Decision:** split each page on its own. Start a new part at a heading, fill it with whole sentences up
to 320 tokens, and repeat up to 60 tokens in the next part.

**Why:** every answer must show the exact page. If a part covered two pages, we could only say "page 4
or 5". A test checks that every part is an exact piece of the text of its own page.

**Why 320 tokens:** the embedding model reads at most 512. Smaller parts give a sharper match, and five
of them fit easily in a small local model. This is a starting value. The evaluation in phase 3 decides
if it stays.

**Cost:** a sentence that continues on the next page is cut in two.
