import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Drawer, DrawerDescription, DrawerTitle } from "./Drawer";

const defaultProps = {
  isOpen: true,
  onClose: vi.fn(),
  backdrop: true,
};

// Headless UI's transitioning panel updates its state after mounting: wait for it inside act().
async function renderSettled(ui: ReactElement) {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(ui);
  });
  return {
    ...result,
    rerender: (next: ReactElement) =>
      act(async () => {
        result.rerender(next);
      }),
  };
}

describe("Drawer", () => {
  it("renders when open", async () => {
    await renderSettled(
      <Drawer {...defaultProps} title="Test Drawer">
        <div>Drawer content</div>
      </Drawer>,
    );

    expect(screen.getByText("Test Drawer")).toBeInTheDocument();
    expect(screen.getByText("Drawer content")).toBeInTheDocument();
  });

  it("does not render when closed", async () => {
    await renderSettled(
      <Drawer {...defaultProps} isOpen={false} title="Test Drawer">
        <div>Drawer content</div>
      </Drawer>,
    );

    expect(screen.queryByText("Test Drawer")).not.toBeInTheDocument();
    expect(screen.queryByText("Drawer content")).not.toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", async () => {
    const onClose = vi.fn();
    await renderSettled(
      <Drawer {...defaultProps} onClose={onClose} title="Test Drawer">
        <div>Content</div>
      </Drawer>,
    );

    const closeButton = screen.getByLabelText("Close drawer");
    fireEvent.click(closeButton);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders title and description when provided", async () => {
    await renderSettled(
      <Drawer {...defaultProps} title="Test Title" description="Test Description">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.getByText("Test Title")).toBeInTheDocument();
    expect(screen.getByText("Test Description")).toBeInTheDocument();
  });

  it("hides close button when showCloseButton is false", async () => {
    await renderSettled(
      <Drawer {...defaultProps} showCloseButton={false} title="Test Drawer">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.queryByLabelText("Close drawer")).not.toBeInTheDocument();
  });

  it("applies custom className", async () => {
    await renderSettled(
      <Drawer {...defaultProps} className="custom-class" title="Test">
        <div>Content</div>
      </Drawer>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("custom-class");
  });

  it("applies custom contentClassName", async () => {
    await renderSettled(
      <Drawer {...defaultProps} contentClassName="custom-content" title="Test">
        <div>Content</div>
      </Drawer>,
    );

    const panel = screen.getByText("Test").closest('[class*="custom-content"]');
    expect(panel).toHaveClass("custom-content");
  });

  it("applies custom titleClassName", async () => {
    await renderSettled(
      <Drawer {...defaultProps} title="Test Title" titleClassName="custom-title">
        <div>Content</div>
      </Drawer>,
    );

    const title = screen.getByText("Test Title");
    expect(title).toHaveClass("custom-title");
  });

  it("applies custom descriptionClassName", async () => {
    await renderSettled(
      <Drawer {...defaultProps} description="Test Description" descriptionClassName="custom-description">
        <div>Content</div>
      </Drawer>,
    );

    const description = screen.getByText("Test Description");
    expect(description).toHaveClass("custom-description");
  });

  it("renders with different sizes", async () => {
    const sizes = ["sm", "md", "lg"] as const;

    for (const size of sizes) {
      const { rerender } = await renderSettled(
        <Drawer {...defaultProps} size={size} title="Test">
          <div>Content</div>
        </Drawer>,
      );

      // Check that the component renders without errors
      expect(screen.getByText("Test")).toBeInTheDocument();

      await rerender(<div />); // Clean up for next iteration
    }
  });

  it("renders with different positions", async () => {
    const { rerender } = await renderSettled(
      <Drawer {...defaultProps} position="right" title="Right Drawer">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.getByText("Right Drawer")).toBeInTheDocument();

    await rerender(
      <Drawer {...defaultProps} position="left" title="Left Drawer">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.getByText("Left Drawer")).toBeInTheDocument();
  });

  it("matches snapshot when open", async () => {
    const { container } = await renderSettled(
      <Drawer {...defaultProps} title="Test Drawer" description="Test Description">
        <div>Drawer content</div>
      </Drawer>,
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot when closed", async () => {
    const { container } = await renderSettled(
      <Drawer {...defaultProps} isOpen={false} title="Test Drawer">
        <div>Drawer content</div>
      </Drawer>,
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with left position", async () => {
    const { container } = await renderSettled(
      <Drawer {...defaultProps} position="left" title="Left Drawer">
        <div>Content</div>
      </Drawer>,
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it("renders backdrop overlay when backdrop is true", async () => {
    await renderSettled(
      <Drawer {...defaultProps} backdrop={true} title="Test">
        <div>Content</div>
      </Drawer>,
    );

    // Check that backdrop overlay is rendered
    const backdrop = document.querySelector(".fixed.inset-0.bg-black\\/25");
    expect(backdrop).toBeInTheDocument();
  });

  it("does not render backdrop overlay when backdrop is false", async () => {
    await renderSettled(
      <Drawer {...defaultProps} backdrop={false} title="Test">
        <div>Content</div>
      </Drawer>,
    );

    // Check that backdrop overlay is not rendered
    const backdrop = document.querySelector(".fixed.inset-0.bg-black\\/25");
    expect(backdrop).not.toBeInTheDocument();
  });

  it("locks page scroll while open and gives it back, in place, on close", async () => {
    Object.defineProperty(window, "scrollY", { value: 100, writable: true });
    const scrollTo = vi.fn();
    Object.defineProperty(window, "scrollTo", { value: scrollTo, writable: true });

    const { rerender } = await renderSettled(
      <Drawer {...defaultProps} isOpen={true} backdrop={true} title="Test">
        <div>Content</div>
      </Drawer>,
    );
    expect(document.documentElement.style.overflow).toBe("hidden");

    await rerender(
      <Drawer {...defaultProps} isOpen={false} backdrop={true} title="Test">
        <div>Content</div>
      </Drawer>,
    );

    expect(document.documentElement.style.overflow).toBe("");
    expect(window.scrollY).toBe(100);
    expect(scrollTo).not.toHaveBeenCalledWith(0, 0);
  });

  it("does not lock page scroll when backdrop is false", async () => {
    await renderSettled(
      <Drawer {...defaultProps} isOpen={true} backdrop={false} title="Test">
        <div>Content</div>
      </Drawer>,
    );

    expect(document.documentElement.style.overflow).toBe("");
  });

  it("heads the panel with a plain h3 and p without backdrop", async () => {
    await renderSettled(
      <Drawer {...defaultProps} backdrop={false} title="Test Title" description="Test Description">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.getByText("Test Title").tagName).toBe("H3");
    expect(screen.getByText("Test Description").tagName).toBe("P");
  });

  it("heads the panel with the dialog's h2 title and description with backdrop", async () => {
    await renderSettled(
      <Drawer {...defaultProps} backdrop={true} title="Test Title" description="Test Description">
        <div>Content</div>
      </Drawer>,
    );

    expect(screen.getByText("Test Title").tagName).toBe("H2");
    expect(screen.getByText("Test Description").tagName).toBe("P");
  });
});

describe("DrawerTitle", () => {
  it("renders with default styles within Drawer", async () => {
    await renderSettled(
      <Drawer {...defaultProps}>
        <DrawerTitle>Test Title</DrawerTitle>
      </Drawer>,
    );

    const title = screen.getByText("Test Title");
    expect(title).toBeInTheDocument();
    expect(title).toHaveClass("text-base", "font-semibold", "text-gray-900");
  });

  it("applies custom className within Drawer", async () => {
    await renderSettled(
      <Drawer {...defaultProps}>
        <DrawerTitle className="custom-title">Test Title</DrawerTitle>
      </Drawer>,
    );

    const title = screen.getByText("Test Title");
    expect(title).toHaveClass("custom-title");
  });
});

describe("DrawerDescription", () => {
  it("renders with default styles within Drawer", async () => {
    await renderSettled(
      <Drawer {...defaultProps}>
        <DrawerDescription>Test Description</DrawerDescription>
      </Drawer>,
    );

    const description = screen.getByText("Test Description");
    expect(description).toBeInTheDocument();
    expect(description).toHaveClass("mt-1", "text-sm", "text-gray-500");
  });

  it("applies custom className within Drawer", async () => {
    await renderSettled(
      <Drawer {...defaultProps}>
        <DrawerDescription className="custom-desc">Test Description</DrawerDescription>
      </Drawer>,
    );

    const description = screen.getByText("Test Description");
    expect(description).toHaveClass("custom-desc");
  });

  describe("open at the first render of a server render", () => {
    const drawer = (
      <Drawer {...defaultProps} title="Test Drawer">
        <button type="button">Inside</button>
      </Drawer>
    );

    // jsdom defines `window`, as some server runtimes do: Headless UI then portals, which the server renderer refuses.
    it("renders nothing", () => {
      expect(renderToString(drawer)).not.toContain("Test Drawer");
    });

    it("opens once hydrated, with the focus inside", async () => {
      const container = document.body.appendChild(document.createElement("div"));
      container.innerHTML = renderToString(drawer);

      await act(async () => {
        render(drawer, { container, hydrate: true });
      });

      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByText("Test Drawer")).toBeInTheDocument();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    });
  });
});
