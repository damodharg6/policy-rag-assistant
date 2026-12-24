/**
 * Downloads the small search model for the public page into public/model, which Git ignores.
 * It is the ONNX copy of cross-encoder/ms-marco-MiniLM-L6-v2 (Apache 2.0 licence). The version is fixed and
 * every file is checked, so a changed file stops the build.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SOURCE =
  "https://huggingface.co/Xenova/ms-marco-MiniLM-L-6-v2/resolve/a09144355adeed5f58c8ed011d209bf8ee5a1fec";
const FILES = {
  "onnx/model_quantized.onnx": "e9d8ebf845c413e981c175bfe49a3bfa9b3dcce2a3ba54875ee5df5a58639fbe",
  "tokenizer.json": "d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66",
  "tokenizer_config.json": "0b29c7bfc889e53b36d9dd3e686dd4300f6525110eaa98c76a5dafceb2029f53",
};
const folder = new URL("../public/model/", import.meta.url);
const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

mkdirSync(folder, { recursive: true });
for (const [name, expected] of Object.entries(FILES)) {
  const target = new URL(name.split("/").at(-1)!, folder);
  if (existsSync(target) && hash(readFileSync(target)) === expected) continue;
  const response = await fetch(`${SOURCE}/${name}`);
  if (!response.ok) throw new Error(`Could not download ${name}: ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  if (hash(data) !== expected) throw new Error(`${name} is not the file we expect`);
  writeFileSync(target, data);
  console.log(`Downloaded ${name}`);
}
