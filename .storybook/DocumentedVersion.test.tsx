import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DocumentedVersion } from "./DocumentedVersion";

const release = { version: "0.7.0", commit: "0469903aa1b2c3d4e5f60718293a4b5c6d7e8f90", ref: "v0.7.0" };

describe("DocumentedVersion", () => {
  it("names the release and its commit", () => {
    const { container } = render(<DocumentedVersion build={release} />);

    expect(container).toHaveTextContent(/^Documents v0\.7\.0 · commit 0469903$/);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("says an unreleased build is unreleased and links to the latest release", () => {
    const { container } = render(<DocumentedVersion build={{ ...release, ref: "main" }} />);

    expect(container).toHaveTextContent(/^Documents main · commit 0469903, unreleased\. See the latest release$/);
    const link = screen.getByRole("link", { name: "See the latest release" });
    expect(link).toHaveAttribute("href", "../");
    expect(link).toHaveAttribute("target", "_top");
  });

  it("renders nothing without a build", () => {
    const { container } = render(<DocumentedVersion build={undefined} />);

    expect(container).toBeEmptyDOMElement();
  });
});
