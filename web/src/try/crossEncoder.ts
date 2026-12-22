import type { Tokenizer } from "@huggingface/tokenizers";
import type { InferenceSession, Tensor } from "onnxruntime-web/wasm";

type Runtime = { Tensor: typeof Tensor };
const LONGEST = 256;

/** Reads the question together with each text and gives one score per text. */
export async function scoreTexts(
  runtime: Runtime,
  session: InferenceSession,
  tokenizer: Tokenizer,
  question: string,
  texts: string[],
): Promise<number[]> {
  const rows = texts.map((text) =>
    tokenizer.encode(question, {
      text_pair: text,
      return_token_type_ids: true,
      truncation: "only_second",
      max_length: LONGEST,
    }),
  );
  const width = Math.max(...rows.map((row) => row.ids.length));
  // Every row must have the same length, so short rows are filled with zeros that the mask hides.
  const table = (pick: (row: (typeof rows)[number]) => number[]) => {
    const values = new BigInt64Array(rows.length * width);
    rows.forEach((row, index) =>
      pick(row).forEach((value, column) => (values[index * width + column] = BigInt(value))),
    );
    return new runtime.Tensor("int64", values, [rows.length, width]);
  };
  const { logits } = await session.run({
    input_ids: table((row) => row.ids),
    attention_mask: table((row) => row.attention_mask),
    token_type_ids: table((row) => row.token_type_ids),
  });
  return Array.from(logits!.data as Float32Array);
}
