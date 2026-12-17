# 0008: Count facts, not only citations

**Decision:** an answer is right only if it cites the expected page and contains the expected fact, such as
the amount. Each question has a `key` with the accepted spellings.

**What happened:** asked for the highest balance in a full-KYC wallet, the model cited the right page and
said Rs. 1,20,000. The page says Rs. 2,00,000. The first score looked only at the page and called it right.

**Also decided:** the evidence limit only stops clearly unrelated questions. The scores of answerable and
unanswerable questions overlap, so the language model decides the rest. With a strict limit, 12 good answers
were refused.

**Cost:** somebody must write and check the key of each question by hand.
