import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const readWorkflow = (name: string) => readFileSync(resolve(__dirname, "../.github/workflows", name), "utf8");

/** The text of a job, up to the next one. */
export function job(workflow: string, id: string): string {
  const found = workflow.split(/^(?= {2}[\w-]+:$)/m).find((block) => block.startsWith(`  ${id}:\n`));
  if (!found) throw new Error(`No job ${id}`);
  return found;
}

/** A YAML value as a workflow reads it: every scalar as text, a missing one as `""`. */
export type Yaml = string | Yaml[] | { [key: string]: Yaml };

/**
 * Reads the YAML the workflows are written in: block mappings and sequences, plain, quoted and block scalars, one-line
 * flow sequences and comments. Anything else (flow mappings, anchors, aliases, tags, scalars over several lines) throws:
 * a guard must not pass on what it has not read.
 */
export function parseYaml(text: string): Yaml {
  const lines = text.split(/\r?\n/);
  let next = 0;

  const indentOf = (line: string) => line.length - line.trimStart().length;
  const unread = () => new Error(`Cannot read YAML line ${next + 1}: ${lines[next]}`);

  /** The indentation of the next line with content, -1 at the end. */
  function peek(): number {
    while (next < lines.length && /^\s*(#.*)?$/.test(lines[next] ?? "")) next++;
    return next < lines.length ? indentOf(lines[next] ?? "") : -1;
  }

  const isItem = () => /^\s*-(\s|$)/.test(lines[next] ?? "");

  function scalar(source: string): Yaml {
    const quoted = /^('(?:[^']|'')*'|"(?:[^"\\]|\\.)*")(?:\s+#.*)?$/.exec(source)?.[1];
    if (quoted?.startsWith("'")) return quoted.slice(1, -1).replaceAll("''", "'");
    if (quoted) return JSON.parse(quoted) as string;
    const plain = source.replace(/(^|\s)#.*$/, "").trim();
    if (plain === "{}") return {};
    const items = /^\[([^[\]{}]*)\]$/.exec(plain)?.[1];
    if (items !== undefined) return items.split(",").flatMap((item) => (item.trim() ? [scalar(item.trim())] : []));
    if (/^["'[\]{}&*!%@`|>?]/.test(plain)) throw unread();
    return plain;
  }

  /** The lines of a `|` or `>` scalar, all deeper than its key. */
  function blockScalar(parent: number, folded: boolean): string {
    const block: string[] = [];
    while (next < lines.length && (!lines[next]?.trim() || indentOf(lines[next] ?? "") > parent)) {
      block.push(lines[next++] ?? "");
    }
    const margin = Math.min(...block.filter((line) => line.trim()).map(indentOf));
    return block
      .map((line) => line.slice(margin))
      .join(folded ? " " : "\n")
      .trim();
  }

  function value(rest: string, parent: number): Yaml {
    if (/^[|>][+-]?(\s+#.*)?$/.test(rest)) {
      next++;
      return blockScalar(parent, rest.startsWith(">"));
    }
    if (rest && !rest.startsWith("#")) {
      const read = scalar(rest);
      next++;
      if (peek() > parent) throw unread();
      return read;
    }
    next++;
    const indent = peek();
    return indent > parent || (indent === parent && isItem()) ? node(indent) : "";
  }

  function node(indent: number): Yaml {
    if (isItem()) {
      const items: Yaml[] = [];
      while (peek() === indent && isItem()) {
        const item = (lines[next] ?? "").replace("-", " ");
        lines[next] = item;
        if (/^\s*("[^"]*"|'[^']*'|[^\s"'#][^:#]*):(\s|$)/.test(item)) items.push(node(indentOf(item)));
        else items.push(value(item.trim(), indent));
      }
      return items;
    }
    const map: { [key: string]: Yaml } = {};
    while (peek() === indent && !isItem()) {
      const entry = /^\s*("[^"]*"|'[^']*'|[^\s"'#?{[][^:#]*?)\s*:(?:\s+(.*?))?\s*$/.exec(lines[next] ?? "");
      if (!entry) throw unread();
      const [, key = "", rest = ""] = entry;
      map[key.replace(/^(["'])(.*)\1$/, "$2")] = value(rest, indent);
    }
    if (peek() > indent) throw unread();
    return map;
  }

  const read = node(peek());
  if (peek() !== -1) throw unread();
  return read;
}
