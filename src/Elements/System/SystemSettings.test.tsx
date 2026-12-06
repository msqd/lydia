import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleSettings } from "./System.samples";
import { SystemSettings } from "./SystemSettings";

describe("SystemSettings", () => {
  it("renders a masked value verbatim", () => {
    render(<SystemSettings data={{ secret_key: "****" }} />);

    expect(screen.getByText('"****"')).toBeInTheDocument();
  });

  it("renders the top-level keys of the settings", () => {
    render(<SystemSettings data={sampleSettings} />);

    for (const key of Object.keys(sampleSettings)) {
      expect(screen.getByText(`${key}:`)).toBeInTheDocument();
    }
  });

  it("scrolls sideways inside its box and keeps values on one line", () => {
    const { container } = render(<SystemSettings data={sampleSettings} className="max-w-sm" />);

    expect(container.firstElementChild).toHaveClass("overflow-x-auto", "whitespace-nowrap", "max-w-sm");
  });

  it("passes standard div props through", () => {
    render(<SystemSettings data={{}} aria-label="Settings" />);

    expect(screen.getByLabelText("Settings")).toBeInTheDocument();
  });
});
