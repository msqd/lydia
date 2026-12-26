import { Badge } from "@msqd/lydia";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { charts } from "./charts.js";
import { pages } from "./pages.js";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

it("renders the root entry under vitest and jsdom", () => {
  render(<Badge>Healthy</Badge>);
  expect(screen.getByText("Healthy")).toBeTruthy();
});

it.each(Object.entries(charts))("renders %s under vitest and jsdom", async (_name, chart) => {
  const { container } = render(chart);
  expect(container.firstElementChild).not.toBeNull();
});

it.each(Object.entries(pages))("renders %s under vitest and jsdom", (name, { element, path }) => {
  const { container } = render(element);
  expect(container.textContent, `${name} under vitest and jsdom lacks the path ${path}`).toContain(path);
});
