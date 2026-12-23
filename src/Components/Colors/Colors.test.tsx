import { stubNavigator } from "@msqd/lydia/stubNavigator.test-utils";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Colors } from "./Colors";

// Mock getComputedStyle
const mockGetComputedStyle = vi.fn();

describe("Colors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("getComputedStyle", mockGetComputedStyle);
    // jsdom has no canvas: colours must convert without one
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    // Mock getComputedStyle to return different colors based on the element's className
    mockGetComputedStyle.mockImplementation((element) => {
      const className = element.className || "";

      // Return different colors based on the background class - mix of RGB and OKLCH
      if (className.includes("bg-primary-50")) return { backgroundColor: "rgb(232, 235, 243)" }; // #e8ebf3
      if (className.includes("bg-primary-100")) return { backgroundColor: "oklch(0.82 0.02 258.34)" }; // Should convert to #c4cde2
      if (className.includes("bg-primary-200")) return { backgroundColor: "rgb(158, 173, 205)" }; // #9eadcd
      if (className.includes("bg-primary-300")) return { backgroundColor: "oklch(0.64 0.06 258.34)" }; // Should convert to #798db9
      if (className.includes("bg-primary-400")) return { backgroundColor: "rgb(91, 116, 171)" }; // #5b74ab
      if (className.includes("bg-primary-500")) return { backgroundColor: "oklch(0.47 0.08 258.34)" }; // Should convert to #3d5c9e
      if (className.includes("bg-primary-600")) return { backgroundColor: "rgb(54, 84, 149)" }; // #365495
      if (className.includes("bg-primary-700")) return { backgroundColor: "oklch(0.39 0.09 258.34)" }; // Should convert to #2d4a89
      if (className.includes("bg-primary-800")) return { backgroundColor: "rgb(29, 58, 136)" }; // #1d3a88
      if (className.includes("bg-primary-900")) return { backgroundColor: "oklch(0.28 0.08 258.34)" }; // Should convert to #1c2f65
      if (className.includes("bg-danger-500")) return { backgroundColor: "rgb(239, 68, 68)" }; // #ef4444
      if (className.includes("bg-warning-500")) return { backgroundColor: "rgb(234, 179, 8)" }; // #eab308
      if (className.includes("bg-success-500")) return { backgroundColor: "rgb(34, 197, 94)" }; // #22c55e

      // Default fallback
      return { backgroundColor: "rgb(128, 128, 128)" }; // #808080
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders default color palettes in table format", () => {
    render(<Colors />);

    // Check for table structure
    expect(screen.getByRole("table")).toBeInTheDocument();

    // The page documents the theme's own ramps, not Tailwind's stock palette
    expect(screen.getByText("Primary")).toBeInTheDocument();
    expect(screen.getByText("Success")).toBeInTheDocument();
    expect(screen.getByText("Warning")).toBeInTheDocument();
    expect(screen.getByText("Danger")).toBeInTheDocument();
    expect(screen.getByText("Info")).toBeInTheDocument();
    expect(screen.queryByText("Green")).not.toBeInTheDocument();
    expect(screen.queryByText("Red")).not.toBeInTheDocument();

    // Check for shade headers (900 to 50)
    expect(screen.getByText("900")).toBeInTheDocument();
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument();

    // Every token exposes a complete ramp: 5 palettes × 10 shades
    const colorItems = screen.getAllByRole("button");
    expect(colorItems).toHaveLength(50);
  });

  it("renders custom palettes when provided", () => {
    const customPalettes = [
      {
        name: "Custom",
        variants: [
          { shade: "500", bgClass: "bg-danger-500" },
          { shade: "400", bgClass: "bg-blue-500" },
        ],
      },
    ];

    render(<Colors palettes={customPalettes} />);

    expect(screen.getByText("Custom")).toBeInTheDocument();
    expect(screen.getByText("500")).toBeInTheDocument();
    expect(screen.getByText("400")).toBeInTheDocument();

    // Should not render default palettes
    expect(screen.queryByText("Primary")).not.toBeInTheDocument();
    expect(screen.queryByText("Success")).not.toBeInTheDocument();
  });

  it("reports the swatch's hex through onCopy and leaves the clipboard alone", () => {
    const writeText = vi.fn();
    stubNavigator("clipboard", { writeText });
    const onCopy = vi.fn();

    render(<Colors onCopy={onCopy} />);
    fireEvent.click(screen.getAllByRole("button")[0]);

    // First swatch is primary-900, an oklch() value converted without a canvas
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(onCopy).toHaveBeenCalledWith("#0d284f");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("does not throw on click without onCopy", () => {
    render(<Colors />);
    expect(() => fireEvent.click(screen.getAllByRole("button")[0])).not.toThrow();
  });

  it("converts oklch() colors without a canvas context", () => {
    render(<Colors palettes={[{ name: "Custom", variants: [{ shade: "100", bgClass: "bg-primary-100" }] }]} />);

    expect(screen.getByRole("button")).toHaveTextContent(/^#[0-9a-f]{6}, copy Custom 100$/);
  });

  it("falls back to the computed value when it cannot be converted", () => {
    mockGetComputedStyle.mockReturnValue({ backgroundColor: "color-mix(in srgb, red, blue)" });
    render(<Colors palettes={[{ name: "Custom", variants: [{ shade: "100", bgClass: "bg-primary-100" }] }]} />);

    expect(screen.getByRole("button")).toHaveTextContent("color-mix(in srgb, red, blue), copy Custom 100");
  });

  it("applies custom className", () => {
    render(<Colors className="custom-class" />);

    const container = screen.getByRole("table");
    expect(container).toHaveClass("custom-class");
  });

  /**
   * A control's name starts with the text it shows, so a speech user saying
   * what they see reaches it (WCAG 2.5.3, axe `label-content-name-mismatch`).
   * The swatch shows its hex; "Copy color Primary 500 (#...)" did not begin
   * with it. And a real button inside the cell, not a cell turned into a
   * button, so the table keeps its cells.
   */
  it("names each swatch's button by the hex it shows, then by what it copies", () => {
    render(<Colors />);

    const buttons = screen.getAllByRole("button");
    for (const button of buttons) {
      const shown = button.querySelector("[data-hex]")?.textContent ?? "";
      expect(shown).not.toBe("");
      // Named from its content (this file mocks getComputedStyle, which the
      // accessible-name computation needs), so the content is the name.
      expect(button).not.toHaveAttribute("aria-label");
      expect(button.textContent?.startsWith(`${shown}, copy `)).toBe(true);
      expect(button.closest("td")).not.toBeNull();
    }
    expect(screen.queryAllByRole("button").every((button) => button.tagName === "BUTTON")).toBe(true);
  });
});
