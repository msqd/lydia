import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LinkComponentType } from "../Navigation";
import { customRender, screen } from "../Utilities/Testing";
import { ErrorFallback } from "./ErrorFallback";
import { Bomb, SampleErrorBoundary } from "./ErrorFallback.samples";

const error = new Error("Boom");
error.stack = "Error: Boom\n    at render (App.tsx:12:3)";

describe("ErrorFallback", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("says that something failed, with a heading, and a way home", () => {
    customRender(<ErrorFallback error={error} resetErrorBoundary={() => {}} />);

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
  });

  it("calls resetErrorBoundary on Try again", async () => {
    const resetErrorBoundary = vi.fn();
    customRender(<ErrorFallback error={error} resetErrorBoundary={resetErrorBoundary} />);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(resetErrorBoundary).toHaveBeenCalledTimes(1);
  });

  it("hides the stack trace by default", () => {
    customRender(<ErrorFallback error={error} resetErrorBoundary={() => {}} />);

    expect(screen.queryByText(/App\.tsx/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Boom/)).not.toBeInTheDocument();
  });

  it("shows the stack trace with showDetails", () => {
    customRender(<ErrorFallback error={error} resetErrorBoundary={() => {}} showDetails />);

    expect(screen.getByLabelText("Error details")).toHaveTextContent("at render (App.tsx:12:3)");
  });

  it("shows a thrown non-error as text", () => {
    customRender(<ErrorFallback error="plain string" resetErrorBoundary={() => {}} showDetails />);

    expect(screen.getByLabelText("Error details")).toHaveTextContent("plain string");
  });

  it("offers no Report action without onReport", () => {
    customRender(<ErrorFallback error={error} resetErrorBoundary={() => {}} />);

    expect(screen.queryByRole("button", { name: "Report" })).not.toBeInTheDocument();
  });

  it("reports the error with onReport", async () => {
    const onReport = vi.fn();
    customRender(<ErrorFallback error={error} resetErrorBoundary={() => {}} onReport={onReport} />);

    await userEvent.click(screen.getByRole("button", { name: "Report" }));

    expect(onReport).toHaveBeenCalledExactlyOnceWith(error);
  });

  it("routes Home through linkComponent, to homeHref", () => {
    const CustomLink: LinkComponentType = ({ href, ...props }) => (
      <a data-router-link href={`/app${href}`} {...props} />
    );
    customRender(
      <ErrorFallback error={error} resetErrorBoundary={() => {}} linkComponent={CustomLink} homeHref="/overview" />,
    );

    const home = screen.getByRole("link", { name: "Home" });
    expect(home).toHaveAttribute("data-router-link");
    expect(home).toHaveAttribute("href", "/app/overview");
  });

  it("is the fallback of an error boundary, and renders the children again after Try again", async () => {
    const Page = () => {
      const [fixed, setFixed] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setFixed(true)}>
            Fix
          </button>
          <SampleErrorBoundary FallbackComponent={ErrorFallback}>
            {fixed ? <p>Recovered</p> : <Bomb />}
          </SampleErrorBoundary>
        </>
      );
    };
    customRender(<Page />);

    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Fix" }));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("Recovered")).toBeInTheDocument();
  });
});
