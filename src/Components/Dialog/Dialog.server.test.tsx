import { Transition } from "@headlessui/react";
import { act, screen, waitFor } from "@testing-library/react";
import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
  StrictMode,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./Dialog";
import { serverPages } from "./Dialog.server.samples";
import { Drawer } from "./Drawer";

let root: Root | undefined;

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
});

/** Hydrates `html`, by default what a server with `window` renders for the page, and expects no error of any kind. */
async function hydrate(page: ReactNode, html = renderToString(page)) {
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = html;
  const onRecoverableError = vi.fn();
  const onUncaughtError = vi.fn();
  await act(async () => {
    root = hydrateRoot(container, page, { onRecoverableError, onUncaughtError });
  });
  expect(onUncaughtError).not.toHaveBeenCalled();
  expect(onRecoverableError).not.toHaveBeenCalled();
  return container;
}

// jsdom defines `window`, as some server runtimes do: Headless UI then portals, which the server renderer refuses.
describe("a modal open in a server render", () => {
  // Dialog.server.node.test.tsx gets the same HTML without `window`: hydrating it covers both servers.
  it.each(serverPages)("renders the page around a $name and nothing of the dialog", ({ page, html }) => {
    expect(renderToString(page)).toBe(html);
  });

  it.each(serverPages)("hydrates a $name and opens with the focus inside", async ({ page, html }) => {
    const container = await hydrate(page, html);

    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    expect(container.inert).toBe(true);
    expect(container.innerHTML).toBe(html.replace(/<span.*<\/span>/, ""));
  });
});

type ModalProps = Partial<ComponentProps<typeof Dialog>>;

describe.each([
  ["Dialog", (props: ModalProps) => <Dialog isOpen={true} onClose={() => {}} title="Confirm" {...props} />],
  ["Drawer", (props: ModalProps) => <Drawer isOpen={true} onClose={() => {}} title="Confirm" {...props} />],
])("%s directly in a Transition with no as, hydrated", (_name, modal) => {
  const inTransition = (show: boolean, props: ModalProps = {}) => <Transition show={show}>{modal(props)}</Transition>;

  it("hydrates in StrictMode", async () => {
    await hydrate(<StrictMode>{inTransition(true)}</StrictMode>);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("leaves with the Transition", async () => {
    await hydrate(inTransition(true));

    await act(async () => root?.render(inTransition(false)));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens when the Transition shows after the hydration", async () => {
    await hydrate(inTransition(false));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await act(async () => root?.render(inTransition(true)));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("enters once with appear", async () => {
    const beforeEnter = vi.fn();
    const afterEnter = vi.fn();

    await hydrate(
      <Transition show={true} appear={true} beforeEnter={beforeEnter} afterEnter={afterEnter}>
        {modal({})}
      </Transition>,
    );

    await waitFor(() => expect(afterEnter).toHaveBeenCalledTimes(1));
    expect(beforeEnter).toHaveBeenCalledTimes(1);
  });

  it("hands an object ref the dialog", async () => {
    const ref = { current: null };

    await hydrate(inTransition(true, { ref }));

    expect(ref.current).toBe(screen.getByRole("dialog"));
  });

  it("hands a function ref the dialog only", async () => {
    const received = vi.fn();

    await hydrate(inTransition(true, { ref: (element) => received(element) }));

    expect(received.mock.calls).toEqual([[screen.getByRole("dialog")]]);
  });
});

describe.each([
  ["Dialog", Dialog],
  ["Drawer", Drawer],
])("%s closed by an effect of the first commit, directly in a Transition with no as, hydrated", (_name, Modal) => {
  const beforeLeave = vi.fn();
  const afterLeave = vi.fn();
  const received = vi.fn();
  let setIsOpen: (isOpen: boolean) => void;

  function Page({ useClosingEffect, stays }: { useClosingEffect: typeof useEffect; stays: boolean }) {
    const [isOpen, setOpen] = useState(true);
    setIsOpen = setOpen;
    useClosingEffect(() => setOpen(false), []);
    return (
      <main>
        <h1>Page</h1>
        <Transition show={stays || isOpen} beforeLeave={beforeLeave} afterLeave={afterLeave}>
          <Modal
            isOpen={isOpen}
            onClose={() => {}}
            title="Welcome"
            ref={(element) => received(element && { isHidden: element.hidden, isInPage: element.isConnected })}
          />
        </Transition>
      </main>
    );
  }

  beforeEach(() => {
    for (const spy of [beforeLeave, afterLeave, received]) spy.mockClear();
  });

  const effects = { useEffect, useLayoutEffect };
  it.each([
    { effect: "useEffect", stays: true },
    { effect: "useEffect", stays: false },
    { effect: "useLayoutEffect", stays: true },
    { effect: "useLayoutEffect", stays: false },
  ] as const)("keeps the page and never shows, $effect, Transition still shown: $stays", async ({ effect, stays }) => {
    const container = await hydrate(<Page useClosingEffect={effects[effect]} stays={stays} />);

    await waitFor(() => expect(received).toHaveBeenLastCalledWith(null));
    expect(received.mock.calls).toEqual([[{ isHidden: true, isInPage: true }], [null]]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector("h1")).toBeVisible();
    expect(container.inert).toBeFalsy();
    expect(beforeLeave).toHaveBeenCalledTimes(stays ? 0 : 1);
    expect(afterLeave).toHaveBeenCalledTimes(stays ? 0 : 1);
  });

  it("opens afterwards", async () => {
    const container = await hydrate(<Page useClosingEffect={useEffect} stays={true} />);
    await waitFor(() => expect(received).toHaveBeenLastCalledWith(null));

    await act(async () => setIsOpen(true));

    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    expect(container.inert).toBe(true);
  });
});

describe.each([
  ["Dialog", Dialog],
  ["Drawer", Drawer],
])("%s with no ref, closed by an effect of the first commit, hydrated", (_name, Modal) => {
  it("never mounts its content, until opened again", async () => {
    const mounted = vi.fn();
    let setIsOpen: (isOpen: boolean) => void = () => {};
    function Content() {
      useEffect(() => mounted(), []);
      return <button type="button">Inside</button>;
    }
    function Page() {
      const [isOpen, setOpen] = useState(true);
      setIsOpen = setOpen;
      useEffect(() => setOpen(false), []);
      return (
        <Modal isOpen={isOpen} onClose={() => {}} title="Welcome">
          <Content />
        </Modal>
      );
    }

    await hydrate(<Page />);
    expect(mounted).not.toHaveBeenCalled();

    await act(async () => setIsOpen(true));

    expect(mounted).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  ["Dialog", Dialog],
  ["Drawer", Drawer],
])("%s with a ref of its own, outside of a Transition, hydrated", (_name, Modal) => {
  const modal = (ref: Ref<HTMLElement>, isOpen = true) => (
    <Modal isOpen={isOpen} onClose={() => {}} title="Confirm" ref={ref}>
      <input />
    </Modal>
  );

  it("hands an object ref the dialog only", async () => {
    const received = vi.fn();
    const ref = {
      set current(element: HTMLElement | null) {
        received(element);
      },
    } as RefObject<HTMLElement | null>;

    await hydrate(modal(ref));

    expect(received.mock.calls).toEqual([[screen.getByRole("dialog")]]);
  });

  it("hands a function ref the dialog only", async () => {
    const received = vi.fn();

    await hydrate(modal((element) => received(element)));

    expect(received.mock.calls).toEqual([[screen.getByRole("dialog")]]);
  });

  it("lets a function ref read and focus the content", async () => {
    const container = await hydrate(modal((element) => element?.querySelector("input")?.focus()));

    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(container.inert).toBe(true);
  });

  it("leaves a function ref which attaches once on the dialog", async () => {
    let attached: HTMLElement | null = null;

    await hydrate(
      modal((element) => {
        attached ??= element;
      }),
    );

    expect(attached).toBe(screen.getByRole("dialog"));
  });

  it("hands a function ref nothing while closed", async () => {
    const received = vi.fn();

    await hydrate(modal((element) => received(element), false));

    expect(received).not.toHaveBeenCalled();
  });
});

describe("Drawer with no backdrop, hydrated", () => {
  it("ignores a function ref", async () => {
    const ref = vi.fn();

    await hydrate(<Drawer isOpen={true} onClose={() => {}} title="Confirm" backdrop={false} ref={ref} />);

    expect(ref).not.toHaveBeenCalled();
  });
});
