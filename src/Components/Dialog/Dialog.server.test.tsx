import { Transition } from "@headlessui/react";
import { act, screen, waitFor } from "@testing-library/react";
import { type ComponentProps, type ReactNode, type RefObject, StrictMode } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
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
});

describe.each([
  ["Dialog", Dialog],
  ["Drawer", Drawer],
])("%s with a ref of its own, outside of a Transition, hydrated", (_name, Modal) => {
  it("hands an object ref the dialog only", async () => {
    const received = vi.fn();
    const ref = {
      set current(element: HTMLElement | null) {
        received(element);
      },
    } as RefObject<HTMLElement | null>;

    await hydrate(<Modal isOpen={true} onClose={() => {}} title="Confirm" ref={ref} />);

    expect(received.mock.calls).toEqual([[screen.getByRole("dialog")]]);
  });

  it("leaves a function ref with the dialog", async () => {
    let current: HTMLElement | null = null;
    const ref = (element: HTMLElement | null) => {
      current = element;
    };

    await hydrate(<Modal isOpen={true} onClose={() => {}} title="Confirm" ref={ref} />);

    expect(current).toBe(screen.getByRole("dialog"));
  });

  it("cleans up after each element handed to a function ref which returns a cleanup", async () => {
    const held = new Set<HTMLElement | null>();
    const ref = (element: HTMLElement | null) => {
      held.add(element);
      return () => {
        held.delete(element);
      };
    };

    await hydrate(<Modal isOpen={true} onClose={() => {}} title="Confirm" ref={ref} />);

    expect([...held]).toEqual([screen.getByRole("dialog")]);
  });

  it("hands a function ref nothing while closed", async () => {
    const received = vi.fn();

    await hydrate(<Modal isOpen={false} onClose={() => {}} title="Confirm" ref={(element) => received(element)} />);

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
