import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const practiceStore = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "practice-data.json",
);

export async function readPracticeData() {
  return JSON.parse(await readFile(practiceStore, "utf8"));
}

export async function writePracticeData(data) {
  await writeFile(practiceStore, JSON.stringify(data, null, 2), "utf8");
}
