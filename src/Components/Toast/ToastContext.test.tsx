import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type React from "react";
import { memo, useState } from "react";
import { vi } from "vitest";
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
