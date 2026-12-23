import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type React from "react";
import { Fragment, memo, StrictMode, useState } from "react";
import { vi } from "vitest";
import { invalidDurations } from "./duration.samples";
import { ToastProvider, useErrorToast, useInfoToast, useSuccessToast, useToast, useWarningToast } from "./ToastContext";

describe("ToastContext", () => {
  beforeEach(() => {
    // Toasts expire on a real 5000 ms timer by default: frozen time keeps every test independent of load.
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not re-render a consumer when the provider's parent re-renders with unchanged toasts", () => {
    let renders = 0;
    const Consumer = memo(function Consumer() {
      useToast();
      renders++;
      return null;
    });
    let rerenderParent = () => {};
    const Parent = () => {
      const [, setTick] = useState(0);
      rerenderParent = () => setTick((t) => t + 1);
      return (
        <ToastProvider>
          <Consumer />
        </ToastProvider>
      );
    };

    render(<Parent />);
    const before = renders;
    act(() => rerenderParent());

    expect(renders).toBe(before);
  });

  it("renders its toasts inside the toast container", () => {
    const { getByTestId } = render(<ToastProvider>{null}</ToastProvider>);

    expect(getByTestId("toast-container")).toHaveAttribute("aria-live", "polite");
  });

  it("provides toast context to child components", () => {
    const TestComponent = () => {
      const { toasts } = useToast();
      return <div data-testid="toast-count">{toasts.length}</div>;
    };

    const { getByTestId } = render(
      <ToastProvider>
        <TestComponent />
      </ToastProvider>,
    );

    expect(getByTestId("toast-count").textContent).toBe("0");
  });

  it("throws an error when useToast is used outside of ToastProvider", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const TestComponent = () => {
      useToast();
      return null;
    };

    expect(() => render(<TestComponent />)).toThrow("useToast must be used within a ToastProvider");

    consoleError.mockRestore();
  });

  it("adds a toast with addToast", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({
        type: "success",
        title: "Success toast",
        message: "This is a success message",
      });
    });

    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0].type).toBe("success");
    expect(result.current.toasts[0].title).toBe("Success toast");
    expect(result.current.toasts[0].message).toBe("This is a success message");
    expect(result.current.toasts[0].show).toBe(true);
  });

  it("updates a toast with updateToast", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

    const { result } = renderHook(() => useToast(), { wrapper });

    let toastId: string;

    await act(async () => {
      toastId = result.current.addToast({
        type: "success",
        title: "Original title",
      });
    });

    await act(async () => {
      result.current.updateToast(toastId, {
        title: "Updated title",
        message: "New message added",
      });
    });

    expect(result.current.toasts[0].title).toBe("Updated title");
    expect(result.current.toasts[0].message).toBe("New message added");
    expect(result.current.toasts[0].type).toBe("success"); // Type should remain unchanged
  });

  it("removes a toast with removeToast", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

    const { result } = renderHook(() => useToast(), { wrapper });

    let toastId: string;

    await act(async () => {
      toastId = result.current.addToast({
        type: "success",
        title: "Toast to remove",
      });
    });

    expect(result.current.toasts).toHaveLength(1);

    await act(async () => {
      result.current.removeToast(toastId);
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it("calls onClose callback when removing a toast", async () => {
    const onCloseMock = vi.fn();
    const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

    const { result } = renderHook(() => useToast(), { wrapper });

    let toastId: string;

    await act(async () => {
      toastId = result.current.addToast({
        type: "success",
        title: "Toast with callback",
        onClose: onCloseMock,
      });
    });

    await act(async () => {
      result.current.removeToast(toastId);
    });

    expect(onCloseMock).toHaveBeenCalledTimes(1);
  });

  it("clears all toasts with clearAllToasts", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({ type: "success", title: "Toast 1" });
    });

    await act(async () => {
      result.current.addToast({ type: "error", title: "Toast 2" });
    });

    await act(async () => {
      result.current.addToast({ type: "warning", title: "Toast 3" });
    });

    expect(result.current.toasts).toHaveLength(3);

    await act(async () => {
      result.current.clearAllToasts();
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it("respects the maxToasts limit", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider maxToasts={2}>{children}</ToastProvider>
    );

    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({ type: "success", title: "Toast 1" });
    });

    await act(async () => {
      result.current.addToast({ type: "error", title: "Toast 2" });
    });

    await act(async () => {
      result.current.addToast({ type: "warning", title: "Toast 3" });
    });

    // Since maxToasts is 2, only Toast 2 and Toast 3 should remain
    expect(result.current.toasts).toHaveLength(2);
    expect(result.current.toasts[0].title).toBe("Toast 2");
    expect(result.current.toasts[1].title).toBe("Toast 3");
  });

  it("never drops a persistent toast past the maxToasts limit", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider maxToasts={2}>{children}</ToastProvider>
    );
    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({ type: "error", title: "Persistent", duration: 0 });
    });
    for (const title of ["Second", "Third", "Fourth"]) {
      await act(async () => {
        result.current.addToast({ type: "info", title });
      });
    }

    expect(result.current.toasts.map((t) => t.title)).toEqual(["Persistent", "Fourth"]);
  });

  it("lets the stack grow rather than drop a persistent toast when every toast is persistent", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider maxToasts={2}>{children}</ToastProvider>
    );
    const { result } = renderHook(() => useToast(), { wrapper });

    for (const title of ["One", "Two", "Three"]) {
      await act(async () => {
        result.current.addToast({ type: "error", title, duration: 0 });
      });
    }

    expect(result.current.toasts.map((t) => t.title)).toEqual(["One", "Two", "Three"]);
  });

  it("treats a defaultDuration of 0 as persistent", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider maxToasts={1} defaultDuration={0}>
        {children}
      </ToastProvider>
    );
    const { result } = renderHook(() => useToast(), { wrapper });

    for (const title of ["One", "Two"]) {
      await act(async () => {
        result.current.addToast({ type: "info", title });
      });
    }

    expect(result.current.toasts).toHaveLength(2);
  });

  it("uses defaultDuration for toasts", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider defaultDuration={10000}>{children}</ToastProvider>
    );

    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({
        type: "success",
        title: "Toast with default duration",
      });
    });

    expect(result.current.toasts[0].duration).toBe(10000);
  });

  it("allows overriding default duration with toast-specific duration", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ToastProvider defaultDuration={10000}>{children}</ToastProvider>
    );

    const { result } = renderHook(() => useToast(), { wrapper });

    await act(async () => {
      result.current.addToast({
        type: "success",
        title: "Toast with custom duration",
        duration: 3000,
      });
    });

    expect(result.current.toasts[0].duration).toBe(3000);
  });

  describe.each([
    ["without StrictMode", Fragment],
    ["under StrictMode", StrictMode],
  ])("onClose, %s", (_, Mode) => {
    const renderToasts = (maxToasts?: number) =>
      renderHook(() => useToast(), {
        wrapper: ({ children }) => (
          <Mode>
            <ToastProvider maxToasts={maxToasts}>{children}</ToastProvider>
          </Mode>
        ),
      });
    type Toasts = ReturnType<typeof renderToasts>["result"];

    const addToast = (result: Toasts, onClose: () => void, title = "Saved") => {
      let id = "";
      act(() => {
        id = result.current.addToast({ type: "info", title, onClose });
      });
      return id;
    };
    // Long enough for the leave transition to end, too short for the auto-close timer
    const finishLeave = () => act(() => vi.advanceTimersByTimeAsync(1000));

    it("fires once on one removal", async () => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      const id = addToast(result, onClose);

      act(() => result.current.removeToast(id));
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("fires once when the same id is removed twice in one act", () => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      const id = addToast(result, onClose);

      act(() => {
        result.current.removeToast(id);
        result.current.removeToast(id);
      });

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("fires once when the act changes another toast before removing the same id twice", async () => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      const id = addToast(result, onClose);
      const otherId = addToast(result, vi.fn(), "Other");

      // With a change already pending, React defers the next updaters to the render
      act(() => {
        result.current.updateToast(otherId, { title: "Still here" });
        result.current.removeToast(id);
        result.current.removeToast(id);
      });

      // Ends the enter transition of the toast that stays
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(result.current.toasts.map((t) => t.title)).toEqual(["Still here"]);
    });

    it("fires once for a toast added and removed in one act", () => {
      const onClose = vi.fn();
      const { result } = renderToasts();

      act(() => {
        result.current.removeToast(result.current.addToast({ type: "info", title: "Saved", onClose }));
      });

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(result.current.toasts).toHaveLength(0);
    });

    it("fires once for each of two toasts removed in one act", () => {
      const first = vi.fn();
      const second = vi.fn();
      const { result } = renderToasts();
      const firstId = addToast(result, first, "First");
      const secondId = addToast(result, second, "Second");

      act(() => {
        result.current.removeToast(firstId);
        result.current.removeToast(secondId);
      });

      expect(first).toHaveBeenCalledTimes(1);
      expect(second).toHaveBeenCalledTimes(1);
      expect(result.current.toasts).toHaveLength(0);
    });

    it("fires once when the callback removes its own toast again", () => {
      const { result } = renderToasts();
      let id = "";
      const onClose = vi.fn(() => result.current.removeToast(id));
      id = addToast(result, onClose);

      act(() => result.current.removeToast(id));

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["the close button", () => fireEvent.click(screen.getByRole("button", { name: "Close notification" }))],
      ["Escape", () => fireEvent.keyDown(screen.getByRole("alert"), { key: "Escape" })],
    ])("fires once when closed with %s", async (_, close) => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      addToast(result, onClose);

      act(() => {
        close();
      });
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(result.current.toasts).toHaveLength(0);
    });

    it("fires once when the toast expires", async () => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      addToast(result, onClose);

      await act(() => vi.advanceTimersByTimeAsync(5000));
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(result.current.toasts).toHaveLength(0);
    });

    it("fires once when removeToast follows the close button before the leave ends", async () => {
      const onClose = vi.fn();
      const { result } = renderToasts();
      const id = addToast(result, onClose);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "Close notification" }));
      });
      act(() => result.current.removeToast(id));
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("fires the updated callback once when updateToast hides the toast", async () => {
      const replaced = vi.fn();
      const onClose = vi.fn();
      const { result } = renderToasts();
      const id = addToast(result, replaced);

      act(() => result.current.updateToast(id, { onClose }));
      act(() => result.current.updateToast(id, { show: false }));
      await finishLeave();

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(replaced).not.toHaveBeenCalled();
    });

    it("does not fire for a toast dropped by maxToasts, cleared, or unmounted with the provider", async () => {
      const onClose = vi.fn();
      const { result, unmount } = renderToasts(1);
      addToast(result, onClose, "Dropped");
      addToast(result, onClose, "Cleared");

      act(() => result.current.clearAllToasts());
      await finishLeave();
      addToast(result, onClose, "Unmounted");
      unmount();
      await finishLeave();

      expect(onClose).not.toHaveBeenCalled();
    });

    it("keeps removeToast stable across toast changes", () => {
      const { result } = renderToasts();
      const { removeToast } = result.current;
      const id = addToast(result, vi.fn());
      act(() => result.current.removeToast(id));

      expect(result.current.removeToast).toBe(removeToast);
    });
  });

  describe("duration", () => {
    const renderToasts = (props: { defaultDuration?: unknown; maxToasts?: number } = {}) =>
      renderHook(() => useToast(), {
        wrapper: ({ children }) => (
          <ToastProvider {...(props as { defaultDuration?: number })}>{children}</ToastProvider>
        ),
      });
    type Toasts = ReturnType<typeof renderToasts>["result"];

    const add = (result: Toasts, duration: unknown, title = "Saved") => {
      let id = "";
      act(() => {
        id = result.current.addToast({ type: "info", title, duration: duration as number });
      });
      return id;
    };
    const update = (result: Toasts, id: string, duration: unknown) =>
      act(() => result.current.updateToast(id, { duration: duration as number }));
    const advance = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
    const titles = (result: Toasts) => result.current.toasts.map((t) => t.title);

    const expectClosedAfter = async (result: Toasts, milliseconds: number) => {
      await advance(milliseconds - 1);
      // A dismissed toast stays up while it leaves, so presence alone would miss an early close: look for the leave
      const toast = screen.getByRole("alert");
      expect(toast).not.toHaveAttribute("data-leave");
      expect(result.current.toasts).toHaveLength(1);
      await advance(1);
      expect(toast).toHaveAttribute("data-leave");
      await advance(1000);
      expect(result.current.toasts).toHaveLength(0);
    };

    it.each(invalidDurations)("uses the provider's defaultDuration for a toast duration of %s", async (_, value) => {
      const { result } = renderToasts({ defaultDuration: 8000 });
      add(result, value);

      expect(result.current.toasts[0].duration).toBe(8000);
      await expectClosedAfter(result, 8000);
    });

    it.each(invalidDurations)("uses 5000 for a defaultDuration of %s", async (_, value) => {
      const { result } = renderToasts({ defaultDuration: value });
      add(result, undefined);

      expect(result.current.toasts[0].duration).toBe(5000);
      await expectClosedAfter(result, 5000);
    });

    it.each([
      ["a toast duration", { defaultDuration: 8000 }, 0],
      ["a defaultDuration", { defaultDuration: 0 }, undefined],
    ])("keeps a toast up with %s of 0", async (_, props, duration) => {
      const { result } = renderToasts(props);
      add(result, duration);

      await advance(2147483647);

      expect(result.current.toasts).toHaveLength(1);
    });

    it("accepts the largest timer delay", async () => {
      const { result } = renderToasts();
      add(result, 2147483647);

      expect(result.current.toasts[0].duration).toBe(2147483647);
      await expectClosedAfter(result, 2147483647);
    });

    it.each(invalidDurations)("closes a persistent toast updated to %s after the default", async (_, value) => {
      const { result } = renderToasts({ defaultDuration: 8000 });
      const id = add(result, 0);

      update(result, id, value);

      expect(result.current.toasts[0].duration).toBe(8000);
      await expectClosedAfter(result, 8000);
    });

    it("restarts a running timer when updateToast changes the duration", async () => {
      const { result } = renderToasts();
      const id = add(result, 3000);
      await advance(2000);

      update(result, id, Number.NaN);

      await expectClosedAfter(result, 5000);
    });

    it("leaves a running timer alone when the update resolves to the same duration", async () => {
      const { result } = renderToasts();
      const id = add(result, 5000);
      await advance(2000);

      update(result, id, Number.NaN);

      await expectClosedAfter(result, 3000);
    });

    it("keeps the duration when updateToast does not name it", async () => {
      const { result } = renderToasts();
      const id = add(result, 0);

      act(() => result.current.updateToast(id, { title: "Updated" }));

      await advance(1000);
      expect(result.current.toasts[0].duration).toBe(0);
    });

    it.each([undefined, null])("ignores an update of %s", async (change) => {
      const { result } = renderToasts();
      const id = add(result, 3000);
      await advance(2000);
      const before = result.current.toasts;

      act(() => result.current.updateToast(id, change as unknown as object));

      expect(result.current.toasts).toEqual(before);
      await expectClosedAfter(result, 1000);
    });

    it("never drops a toast updated to 0", async () => {
      const { result } = renderToasts({ maxToasts: 1 });
      update(result, add(result, 3000, "Kept"), 0);

      add(result, 3000, "Next");
      await advance(1000);

      expect(titles(result)).toEqual(["Kept", "Next"]);
    });

    it.each([
      ["added with", (result: Toasts) => add(result, Number.NaN, "Kept")],
      ["updated to", (result: Toasts) => update(result, add(result, 3000, "Kept"), Number.NaN)],
    ])("never drops a toast %s an invalid duration when the default is persistent", async (_, arrange) => {
      const { result } = renderToasts({ defaultDuration: 0, maxToasts: 1 });
      arrange(result);

      add(result, 3000, "Next");
      await advance(1000);

      expect(titles(result)).toEqual(["Kept", "Next"]);
    });
  });

  describe("nested providers", () => {
    const AddToast = ({ title }: { title: string }) => {
      const { addToast } = useToast();
      return (
        <button type="button" onClick={() => addToast({ type: "info", title })}>
          Add {title}
        </button>
      );
    };

    it("renders a single Notifications landmark whatever the nesting", () => {
      render(
        <ToastProvider>
          <ToastProvider>
            <ToastProvider>{null}</ToastProvider>
          </ToastProvider>
        </ToastProvider>,
      );

      expect(screen.getAllByRole("region", { name: "Notifications" })).toHaveLength(1);
    });

    it("shows a toast added from the inner provider in the single container", async () => {
      render(
        <ToastProvider>
          <ToastProvider>
            <AddToast title="Inner" />
          </ToastProvider>
        </ToastProvider>,
      );

      await act(async () => {
        fireEvent.click(screen.getByText("Add Inner"));
      });

      expect(screen.getByRole("region", { name: "Notifications" })).toHaveTextContent("Inner");
    });

    it("shares one stack between an outer and an inner consumer", async () => {
      const Count = () => <output>{useToast().toasts.length}</output>;
      render(
        <ToastProvider>
          <Count />
          <ToastProvider>
            <AddToast title="Inner" />
          </ToastProvider>
        </ToastProvider>,
      );

      await act(async () => {
        fireEvent.click(screen.getByText("Add Inner"));
      });

      expect(screen.getByRole("status")).toHaveTextContent("1");
    });

    it("keeps Alt+T and Escape working for a toast added from the inner provider", async () => {
      render(
        <ToastProvider>
          <ToastProvider>
            <AddToast title="Inner" />
          </ToastProvider>
        </ToastProvider>,
      );
      await act(async () => {
        fireEvent.click(screen.getByText("Add Inner"));
      });

      await act(async () => {
        fireEvent.keyDown(document, { altKey: true, code: "KeyT" });
      });
      const close = screen.getByRole("region", { name: "Notifications" }).querySelector("button");
      expect(close).toHaveFocus();

      await act(async () => {
        fireEvent.keyDown(close as HTMLElement, { key: "Escape" });
        await vi.advanceTimersByTimeAsync(1000);
      });

      expect(screen.getByRole("region", { name: "Notifications" })).not.toHaveTextContent("Inner");
    });

    it("ignores the options of an inner provider", () => {
      const { getByTestId } = render(
        <ToastProvider position="top-left">
          <ToastProvider position="bottom-right">{null}</ToastProvider>
        </ToastProvider>,
      );

      expect(getByTestId("toast-container")).toHaveClass("top-0", "left-0");
    });

    it("gives sibling providers each their own stack", async () => {
      const Count = ({ name }: { name: string }) => <output aria-label={name}>{useToast().toasts.length}</output>;
      render(
        <>
          <ToastProvider>
            <Count name="first" />
            <AddToast title="One" />
          </ToastProvider>
          <ToastProvider>
            <Count name="second" />
          </ToastProvider>
        </>,
      );

      await act(async () => {
        fireEvent.click(screen.getByText("Add One"));
      });

      expect(screen.getByLabelText("first")).toHaveTextContent("1");
      expect(screen.getByLabelText("second")).toHaveTextContent("0");
      expect(screen.getAllByTestId("toast-container")).toHaveLength(2);
    });
  });

  describe("Convenience hooks", () => {
    it("useSuccessToast creates a success toast", async () => {
      // Create a shared provider for both hooks
      const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

      const { result } = renderHook(
        () => ({
          addSuccessToast: useSuccessToast(),
          getToasts: useToast().toasts,
        }),
        { wrapper },
      );

      await act(async () => {
        result.current.addSuccessToast("Success", "Success message");
      });

      expect(result.current.getToasts).toHaveLength(1);
      expect(result.current.getToasts[0].type).toBe("success");
      expect(result.current.getToasts[0].title).toBe("Success");
      expect(result.current.getToasts[0].message).toBe("Success message");
    });

    it("useErrorToast creates an error toast", async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

      const { result } = renderHook(
        () => ({
          addErrorToast: useErrorToast(),
          getToasts: useToast().toasts,
        }),
        { wrapper },
      );

      await act(async () => {
        result.current.addErrorToast("Error", "Error message");
      });

      expect(result.current.getToasts[0].type).toBe("error");
    });

    it("useWarningToast creates a warning toast", async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

      const { result } = renderHook(
        () => ({
          addWarningToast: useWarningToast(),
          getToasts: useToast().toasts,
        }),
        { wrapper },
      );

      await act(async () => {
        result.current.addWarningToast("Warning", "Warning message");
      });

      expect(result.current.getToasts[0].type).toBe("warning");
    });

    it("useInfoToast creates an info toast", async () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => <ToastProvider>{children}</ToastProvider>;

      const { result } = renderHook(
        () => ({
          addInfoToast: useInfoToast(),
          getToasts: useToast().toasts,
        }),
        { wrapper },
      );

      await act(async () => {
        result.current.addInfoToast("Info", "Info message");
      });

      expect(result.current.getToasts[0].type).toBe("info");
    });
  });
});
