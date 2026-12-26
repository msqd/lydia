import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const readWorkflow = (name: string) => readFileSync(resolve(__dirname, "../.github/workflows", name), "utf8");

/** The text of a job, up to the next one. */
export function job(workflow: string, id: string): string {
  const found = workflow.split(/^(?= {2}[\w-]+:$)/m).find((block) => block.startsWith(`  ${id}:\n`));
  if (!found) throw new Error(`No job ${id}`);
  return found;
}
