import { composeStories } from "@storybook/react-vite";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("reaches a persistent toast with Alt+T and dismisses it with Escape", async () => {
    vi.useRealTimers();
    const user = userEvent.setup();
    render(<ToastSystem />);
    await user.click(screen.getByRole("button", { name: "Persistent Toast" }));
    screen.getByRole("button", { name: "Persistent Toast" }).focus();

    await user.keyboard("{Alt>}t{/Alt}");
    expect(screen.getByRole("button", { name: "Close notification" })).toHaveFocus();
    expect(screen.getByRole("region", { name: "Notifications" })).toContainElement(
      document.activeElement as HTMLElement,
    );

    await user.keyboard("{Escape}");
    expect(screen.queryByText("Persistent Toast #1")).not.toBeInTheDocument();
  });
});
