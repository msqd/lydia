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

    expect(container.firstElementChild).toHaveClass("overflow-x-auto", "whitespace-pre", "max-w-sm");
  });

  it("keeps runs of spaces in values as given", () => {
    const { container } = render(<SystemSettings data={{ padded: "  ab  " }} />);

    expect(container.firstElementChild).toHaveClass("whitespace-pre");
    expect(container.firstElementChild).not.toHaveClass("whitespace-nowrap", "whitespace-normal");
    expect(screen.getByText('"  ab  "', { normalizer: (text) => text })).toBeInTheDocument();
  });

  it("renders like its snapshot", () => {
    const { container } = render(<SystemSettings data={sampleSettings} initiallyExpanded />);

    expect(container.firstChild).toMatchSnapshot();
  });

  it("passes standard div props through", () => {
    render(<SystemSettings data={{}} aria-label="Settings" />);

    expect(screen.getByLabelText("Settings")).toBeInTheDocument();
  });
});
