import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import { invalidDurations } from "./duration.samples";
import { Toast } from "./Toast";

// Headless UI's Transition is mocked so a closing toast is gone at once rather than after an
// animation frame jsdom never runs. Third-party behaviour, not this component's rendering. See Testing.mdx, What to mock.
vi.mock("@headlessui/react", () => ({
  Transition: ({ show, children, afterLeave }: any) => {
    if (afterLeave && !show) {
      // Immediately call afterLeave when show is false (simulating end of animation)
      afterLeave();
    }
    return show ? children : null;
  },
}));

describe("Toast Component", () => {
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders successfully with required props", () => {
    render(<Toast id="test-toast-1" type="success" title="Test Toast" show={true} onClose={mockOnClose} />);

    expect(screen.getByText("Test Toast")).toBeInTheDocument();
  });

  it("renders with message when provided", () => {
    render(
      <Toast
        id="test-toast-1"
        type="success"
        title="Test Toast"
        message="This is a test message"
        show={true}
        onClose={mockOnClose}
      />,
    );

    expect(screen.getByText("Test Toast")).toBeInTheDocument();
    expect(screen.getByText("This is a test message")).toBeInTheDocument();
  });

  it.each([
    ["success", "Success"],
    ["error", "Error"],
    ["warning", "Warning"],
    ["info", "Information"],
  ] as const)("names the %s status icon, the type being said nowhere else", (type, name) => {
    render(<Toast id="test-toast-1" type={type} title="Saved" show={true} onClose={mockOnClose} />);

    expect(within(screen.getByRole("alert")).getByRole("img", { name })).toBeInTheDocument();
  });

  it("hides the close button's icon from assistive technology", () => {
    render(<Toast id="test-toast-1" type="info" title="Saved" show={true} onClose={mockOnClose} />);

    const closeIcon = screen.getByRole("button", { name: "Close notification" }).querySelector("svg");
    expect(closeIcon).toHaveAttribute("aria-hidden", "true");
  });

  it("applies correct CSS class based on type", () => {
    const { rerender } = render(
      <Toast id="test-toast-1" type="success" title="Success Toast" show={true} onClose={mockOnClose} />,
    );

    expect(screen.getByRole("alert")).toHaveClass("bg-success-50");

    rerender(<Toast id="test-toast-1" type="error" title="Error Toast" show={true} onClose={mockOnClose} />);

    expect(screen.getByRole("alert")).toHaveClass("bg-danger-50");

    rerender(<Toast id="test-toast-1" type="warning" title="Warning Toast" show={true} onClose={mockOnClose} />);

    expect(screen.getByRole("alert")).toHaveClass("bg-warning-50");

    rerender(<Toast id="test-toast-1" type="info" title="Info Toast" show={true} onClose={mockOnClose} />);

    expect(screen.getByRole("alert")).toHaveClass("bg-info-50");
  });

  it("closes when the close button is clicked", async () => {
    render(<Toast id="test-toast-1" type="success" title="Test Toast" show={true} onClose={mockOnClose} />);

    const closeButton = screen.getByRole("button", { name: /close notification/i });

    // When we click the close button, it should set isShowing to false, which
    // makes the Transition's show prop false, triggering afterLeave
    act(() => {
      fireEvent.click(closeButton);
    });

    // Our mocked Transition component calls afterLeave immediately when show is false
    expect(mockOnClose).toHaveBeenCalledWith("test-toast-1");
  });

  it("hides after the close button is clicked, then reports onClose once the leave is done", () => {
    render(<Toast id="test-toast-1" type="success" title="Test Toast" show={true} onClose={mockOnClose} />);

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /close notification/i }));
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockOnClose).toHaveBeenCalledWith("test-toast-1");
  });

  it("auto-closes after duration", () => {
    render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} duration={3000} onClose={mockOnClose} />,
    );

    // Toast hasn't auto-closed yet
    expect(mockOnClose).not.toHaveBeenCalled();

    // Fast-forward time to trigger auto-close
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    // onClose should have been called when the animation completes
    expect(mockOnClose).toHaveBeenCalledWith("test-toast-1");
  });

  it("stays up until its duration has elapsed, then closes", () => {
    render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} duration={3000} onClose={mockOnClose} />,
    );

    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it.each(invalidDurations)("closes after 5000 ms with a duration of %s", (_, value) => {
    render(<Toast id="t" type="info" title="Toast" show={true} duration={value as number} onClose={mockOnClose} />);

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(mockOnClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("stays up with a duration of 0", () => {
    render(<Toast id="t" type="info" title="Toast" show={true} duration={0} onClose={mockOnClose} />);

    act(() => {
      vi.advanceTimersByTime(2147483647);
    });

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it("keeps its dismiss timer running across re-renders", () => {
    const { rerender } = render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} duration={3000} onClose={mockOnClose} />,
    );

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    rerender(
      <Toast id="test-toast-1" type="success" title="Updated" show={true} duration={3000} onClose={mockOnClose} />,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("does not show when show is false", () => {
    const { container } = render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={false} onClose={mockOnClose} />,
    );

    // Since our mocked Transition returns null when show is false
    expect(container.innerHTML).toBe("");
  });

  it("shows again when show goes false then true after a close click", () => {
    const { rerender } = render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} onClose={mockOnClose} />,
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /close notification/i }));
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(<Toast id="test-toast-1" type="success" title="Test Toast" show={false} onClose={mockOnClose} />);
    rerender(<Toast id="test-toast-1" type="success" title="Test Toast" show={true} onClose={mockOnClose} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("shows again when show goes false then true after an auto-close", () => {
    const { rerender } = render(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} duration={3000} onClose={mockOnClose} />,
    );

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    rerender(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={false} duration={3000} onClose={mockOnClose} />,
    );
    rerender(
      <Toast id="test-toast-1" type="success" title="Test Toast" show={true} duration={3000} onClose={mockOnClose} />,
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("accepts and applies custom className", () => {
    render(
      <Toast
        id="test-toast-1"
        type="success"
        title="Test Toast"
        show={true}
        onClose={mockOnClose}
        className="custom-test-class"
      />,
    );

    expect(screen.getByRole("alert")).toHaveClass("custom-test-class");
  });

  it("dismisses on Escape from the focused close button", () => {
    render(<Toast id="esc" type="error" title="Persistent" duration={0} show={true} onClose={mockOnClose} />);

    fireEvent.keyDown(screen.getByRole("button", { name: "Close notification" }), { key: "Escape" });

    expect(mockOnClose).toHaveBeenCalledWith("esc");
  });

  it("keeps the toast on other keys and on an Escape its own onKeyDown handled", () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => event.preventDefault());
    render(
      <Toast
        id="esc"
        type="error"
        title="Persistent"
        duration={0}
        show={true}
        onClose={mockOnClose}
        onKeyDown={onKeyDown}
      />,
    );
    const close = screen.getByRole("button", { name: "Close notification" });

    fireEvent.keyDown(close, { key: "a" });
    fireEvent.keyDown(close, { key: "Escape" });

    expect(onKeyDown).toHaveBeenCalledTimes(2);
    expect(mockOnClose).not.toHaveBeenCalled();
  });
});
