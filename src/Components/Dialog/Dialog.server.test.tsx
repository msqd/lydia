import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plainNodeHtml, serverPage } from "./Dialog.server.samples";

afterEach(() => {
  document.body.replaceChildren();
});

async function hydrate(html: string) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = html;
  const onRecoverableError = vi.fn();
  await act(async () => {
    render(serverPage, { container, hydrate: true, onRecoverableError });
  });
  return { container, onRecoverableError };
}

// jsdom defines `window`, as some server runtimes do: Headless UI then portals, which the server renderer refuses.
describe("Dialog open in a server render", () => {
  it("renders the page around it and nothing of the dialog", () => {
    expect(renderToString(serverPage)).toBe(plainNodeHtml);
  });

  it.each([
    ["with window", () => renderToString(serverPage)],
    // What Dialog.server.node.test.tsx gets from the same page.
    ["without window", () => plainNodeHtml],
  ])("hydrates the HTML of a server %s and opens with the focus inside", async (_server, html) => {
    const { container, onRecoverableError } = await hydrate(html());

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    expect(container.inert).toBe(true);
  });
});
