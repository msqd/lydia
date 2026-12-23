// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { plainNodeHtml, serverPage } from "./Dialog.server.samples";

describe("Dialog open in a server render, without window", () => {
  it("renders the page around it and nothing of the dialog", () => {
    expect(typeof window).toBe("undefined");
    expect(renderToString(serverPage)).toBe(plainNodeHtml);
  });
});
