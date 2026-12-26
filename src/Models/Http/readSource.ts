import type { ContentSource } from "./body";

/** The source of a body when it is an object, else absent. Its `url` and `size` are checked where they are used. */
export const readSource = (value: unknown): ContentSource | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as ContentSource) : undefined;
