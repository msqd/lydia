import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastContainer } from "./ToastContainer";

describe("ToastContainer", () => {
  it("renders with the correct default position", () => {
    render(<ToastContainer />);
    const container = screen.getByTestId("toast-container");
    expect(container).toHaveClass("top-0 right-0");
  });

  it("renders with custom position", () => {
    render(<ToastContainer position="bottom-left" />);
    const container = screen.getByTestId("toast-container");
    expect(container).toHaveClass("bottom-0 left-0");
  });

  it("renders children properly", () => {
    render(
      <ToastContainer>
        <div data-testid="toast-child">Test Child</div>
      </ToastContainer>,
    );

    expect(screen.getByTestId("toast-child")).toBeInTheDocument();
    expect(screen.getByText("Test Child")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<ToastContainer className="custom-class" />);
    const container = screen.getByTestId("toast-container");
    expect(container).toHaveClass("custom-class");
  });

  // Test all position options
  const positions = [
    { position: "top-right", className: "top-0 right-0" },
    { position: "top-left", className: "top-0 left-0" },
    { position: "bottom-right", className: "bottom-0 right-0" },
    { position: "bottom-left", className: "bottom-0 left-0" },
    { position: "top-center", className: "top-0 left-1/2 -translate-x-1/2" },
    { position: "bottom-center", className: "bottom-0 left-1/2 -translate-x-1/2" },
  ];

  positions.forEach(({ position, className }) => {
    it(`applies correct styles for ${position} position`, () => {
      render(<ToastContainer position={position as any} />);

      const container = screen.getByTestId("toast-container");
      expect(container).toHaveClass(className);
    });
  });

  it("is a labelled Notifications landmark", () => {
    render(<ToastContainer />);

    expect(screen.getByRole("region", { name: "Notifications" })).toBe(screen.getByTestId("toast-container"));
  });

  it("moves focus to its first toast on Alt+T from anywhere in the page", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Page</button>
        <ToastContainer>
          <button type="button">Close first</button>
          <button type="button">Close second</button>
        </ToastContainer>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Page" }));

    await user.keyboard("{Alt>}t{/Alt}");

    expect(screen.getByRole("button", { name: "Close first" })).toHaveFocus();
  });

  it("leaves focus alone on Alt+T when there is no toast", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Page</button>
        <ToastContainer />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Page" }));

    await user.keyboard("{Alt>}t{/Alt}");

    expect(screen.getByRole("button", { name: "Page" })).toHaveFocus();
  });

  it("ignores T alone and Alt+T with another modifier", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Page</button>
        <ToastContainer>
          <button type="button">Close</button>
        </ToastContainer>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Page" }));

    await user.keyboard("t");
    await user.keyboard("{Alt>}{Shift>}t{/Shift}{/Alt}");
    await user.keyboard("{Alt>}{Control>}t{/Control}{/Alt}");

    expect(screen.getByRole("button", { name: "Page" })).toHaveFocus();
  });

  it("scrolls instead of clipping a stack taller than the screen", () => {
    render(<ToastContainer />);

    const container = screen.getByTestId("toast-container");
    expect(container).toHaveClass("max-h-dvh", "overflow-y-auto");
    expect(container).not.toHaveClass("overflow-hidden");
  });
});
