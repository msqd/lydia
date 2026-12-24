import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Profiler, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";
import { Drawer } from "./Drawer";

function Page({ defaultOpen }: { defaultOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} title="Confirm">
        <button type="button">First</button>
        <button type="button">Last</button>
      </Dialog>
    </>
  );
}

// Headless UI moves the focus and updates its transitioning panel after the render: wait for it inside act().
const settle = () => act(async () => {});

/** Presses Escape and waits for the dialog to leave: its leave transition ends a few frames later. */
async function close() {
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
}

/**
 * Renders the page next to an element which has the focus, and opens the dialog. Headless UI hides the page behind a
 * dialog open at the very first render of the document only: that scenario and that test run first.
 */
const scenarios = {
  "open at its first client render": async () => {
    const opener = document.body.appendChild(document.createElement("button"));
    opener.focus();
    const view = render(<Page defaultOpen={true} />);
    await settle();
    return { ...view, opener };
  },
  "opened after mount": async () => {
    const view = render(<Page defaultOpen={false} />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await settle();
    return { ...view, opener };
  },
};

afterEach(() => {
  document.body.replaceChildren();
});

describe.each(Object.entries(scenarios))("Dialog %s", (_name, open) => {
  it("hides the page behind and makes it inert until closed", async () => {
    const { container } = await open();
    expect(container).toHaveAttribute("aria-hidden", "true");
    // jsdom does not reflect the `inert` property to the attribute.
    expect(container.inert).toBe(true);

    await close();

    expect(container).not.toHaveAttribute("aria-hidden");
    expect(container.inert).toBeFalsy();
  });

  it("moves the focus inside", async () => {
    await open();

    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
  });

  it("traps the focus", async () => {
    await open();
    const closeButton = screen.getByRole("button", { name: "Close dialog" });
    const last = screen.getByRole("button", { name: "Last" });

    act(() => last.focus());
    await userEvent.tab();
    expect(closeButton).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("gives the focus back on close", async () => {
    const { opener } = await open();

    await close();

    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("locks the page scroll until closed", async () => {
    await open();
    expect(document.documentElement.style.overflow).toBe("hidden");

    await close();

    expect(document.documentElement.style.overflow).toBe("");
  });
});

describe("Dialog open at its first client render, outside of a hydration", () => {
  it("shows in the first commit", async () => {
    const shown: boolean[] = [];
    render(
      <Profiler id="page" onRender={() => shown.push(document.querySelector('[role="dialog"]') !== null)}>
        <Page defaultOpen={true} />
      </Profiler>,
    );
    await settle();

    expect(shown[0]).toBe(true);
  });
});

describe.each([
  ["Dialog", Dialog],
  ["Drawer", Drawer],
])("%s open at its first client render, outside of a hydration", (_name, Modal) => {
  it("hands a function ref the dialog only, in the first commit", async () => {
    const received = vi.fn();
    render(<Modal isOpen={true} onClose={() => {}} title="Confirm" ref={(element) => received(element)} />);
    expect(received.mock.calls).toEqual([[screen.getByRole("dialog")]]);
    await settle();

    expect(received).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  ["a Dialog inside a Drawer", Drawer, Dialog],
  ["a Drawer inside a Dialog", Dialog, Drawer],
])("%s", (_name, Outer, Inner) => {
  it("stacks the inner one, opened second, on top", async () => {
    const onCloseOuter = vi.fn();
    const onCloseInner = vi.fn();
    const stack = (innerOpen: boolean) => (
      <Outer isOpen={true} onClose={onCloseOuter} title="Outer">
        <button type="button">Under</button>
        <Inner isOpen={innerOpen} onClose={onCloseInner} title="Inner">
          <button type="button">Inside</button>
        </Inner>
      </Outer>
    );
    const { rerender } = render(stack(false));
    await settle();
    rerender(stack(true));
    await settle();

    await userEvent.keyboard("{Escape}");

    expect(onCloseInner).toHaveBeenCalledTimes(1);
    expect(onCloseOuter).not.toHaveBeenCalled();
  });
});
