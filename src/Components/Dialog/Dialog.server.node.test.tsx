// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { serverPages } from "./Dialog.server.samples";

describe("a modal open in a server render, without window", () => {
  it.each(serverPages)("renders the page around a $name and nothing of the dialog", ({ page, html }) => {
    expect(typeof window).toBe("undefined");
    expect(renderToString(page)).toBe(html);
  });
});
