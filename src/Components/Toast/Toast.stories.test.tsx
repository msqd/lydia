import { composeStories } from "@storybook/react-vite";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as stories from "./Toast.stories";

// Under fake timers the leave animation never completes, so a dismissed toast would stay in the DOM and the
// assertion below could not tell dismissal from persistence.
vi.mock("@headlessui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@headlessui/react")>()),
  Transition: ({ show, children }: { show: boolean; children: ReactNode }) => (show ? children : null),
}));

const { ToastSystem } = composeStories(stories);

describe("Toast stories", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the persistent toast past the auto-dismiss delay", () => {
    render(<ToastSystem />);

    fireEvent.click(screen.getByRole("button", { name: "Persistent Toast" }));
    expect(screen.getByText("Persistent Toast #1")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6000);
    });

    expect(screen.getByText("Persistent Toast #1")).toBeInTheDocument();
  });
});
