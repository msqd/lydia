import { HOSTILE_MARKUP } from "@msqd/lydia/hostileInputs.test-utils";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeadersDisplay } from "./HeadersDisplay";

describe("HeadersDisplay", () => {
  it("renders headers as key-value pairs", () => {
    const headers = [
      { name: "Content-Type", value: "application/json" },
      { name: "Authorization", value: "Bearer token123" },
      { name: "User-Agent", value: "TestAgent/1.0" },
    ];

    render(<HeadersDisplay headers={headers} />);

    expect(screen.getByText("Content-Type:")).toBeInTheDocument();
    expect(screen.getByText("application/json")).toBeInTheDocument();
    expect(screen.getByText("Authorization:")).toBeInTheDocument();
    expect(screen.getByText("Bearer token123")).toBeInTheDocument();
    expect(screen.getByText("User-Agent:")).toBeInTheDocument();
    expect(screen.getByText("TestAgent/1.0")).toBeInTheDocument();
  });

  it("renders a repeated header once per occurrence", () => {
    const headers = [
      { name: "set-cookie", value: "session=abc; Path=/; HttpOnly" },
      { name: "set-cookie", value: "theme=dark; Path=/" },
      { name: "set-cookie", value: "tracking=xyz; Path=/; Secure" },
    ];

    render(<HeadersDisplay headers={headers} />);

    expect(screen.getAllByText("set-cookie:")).toHaveLength(3);
    expect(screen.getByText("session=abc; Path=/; HttpOnly")).toBeInTheDocument();
    expect(screen.getByText("theme=dark; Path=/")).toBeInTheDocument();
    expect(screen.getByText("tracking=xyz; Path=/; Secure")).toBeInTheDocument();
  });

  it("treats names differing only in case as separate headers", () => {
    const headers = [
      { name: "Set-Cookie", value: "first=1" },
      { name: "set-cookie", value: "second=2" },
    ];

    const { container } = render(<HeadersDisplay headers={headers} />);

    expect(screen.getByText("Set-Cookie:")).toBeInTheDocument();
    expect(screen.getByText("set-cookie:")).toBeInTheDocument();
    expect(container.firstChild?.childNodes).toHaveLength(2);
  });

  it("preserves the order supplied rather than sorting", () => {
    const headers = [
      { name: "zeta", value: "1" },
      { name: "alpha", value: "2" },
      { name: "middle", value: "3" },
    ];

    const { container } = render(<HeadersDisplay headers={headers} />);

    const renderedNames = Array.from(container.querySelectorAll("span:first-child")).map((span) => span.textContent);
    expect(renderedNames).toEqual(["zeta:", "alpha:", "middle:"]);
  });

  it("renders empty state when no headers", () => {
    render(<HeadersDisplay headers={[]} />);
    expect(screen.getByText("No headers")).toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(
      <HeadersDisplay headers={[{ name: "Content-Type", value: "application/json" }]} className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("passes through additional props", () => {
    render(
      <HeadersDisplay headers={[{ name: "Content-Type", value: "application/json" }]} data-testid="headers-display" />,
    );
    expect(screen.getByTestId("headers-display")).toBeInTheDocument();
  });

  it("matches snapshot", () => {
    const headers = [
      { name: "Content-Type", value: "application/json" },
      { name: "Authorization", value: "Bearer token123" },
    ];

    const { container } = render(<HeadersDisplay headers={headers} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with repeated headers", () => {
    const headers = [
      { name: "set-cookie", value: "session=abc" },
      { name: "set-cookie", value: "theme=dark" },
    ];

    const { container } = render(<HeadersDisplay headers={headers} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with empty headers", () => {
    const { container } = render(<HeadersDisplay headers={[]} />);
    expect(container.firstChild).toMatchSnapshot();
  });
});

describe("HeadersDisplay diff mode", () => {
  const h = (name: string, value: string) => ({ name, value });
  const rowsOf = (container: HTMLElement) =>
    Array.from(container.firstElementChild?.children ?? []).map((row) => row.textContent);

  it("marks the four row kinds with a text marker and an accessible label", () => {
    const { container } = render(
      <HeadersDisplay
        headers={[h("a", "same"), h("b", "new"), h("c", "added")]}
        baseline={[h("a", "same"), h("b", "old"), h("d", "gone")]}
      />,
    );

    expect(rowsOf(container)).toEqual(["a:same", "-b:old", "+b:new", "+c:added", "-d:gone"]);
    expect(screen.getAllByRole("img", { name: "removed" })).toHaveLength(2);
    expect(screen.getAllByRole("img", { name: "added" })).toHaveLength(2);
    expect(screen.getAllByRole("img")).toHaveLength(4);
  });

  it("names only the marked rows' gutters", () => {
    const { container } = render(
      <HeadersDisplay headers={[h("a", "same"), h("b", "new")]} baseline={[h("a", "same")]} />,
    );

    expect(container.querySelectorAll("[aria-label]")).toHaveLength(1);
    expect(container.querySelectorAll("[aria-label]")[0]).toHaveAttribute("role", "img");
  });

  it("tints removed and added rows only", () => {
    const { container } = render(
      <HeadersDisplay headers={[h("a", "1"), h("b", "2")]} baseline={[h("a", "1"), h("c", "3")]} />,
    );
    const [unchanged, added, removed] = Array.from(container.firstElementChild?.children ?? []);
    expect(unchanged).not.toHaveClass("bg-danger-50");
    expect(unchanged).not.toHaveClass("bg-success-50");
    expect(removed).toHaveClass("bg-danger-50");
    expect(added).toHaveClass("bg-success-50");
  });

  it("shows exactly one removed row when one of two identical headers is dropped", () => {
    render(<HeadersDisplay headers={[h("accept", "x")]} baseline={[h("accept", "x"), h("accept", "x")]} />);
    expect(screen.getAllByRole("img", { name: "removed" })).toHaveLength(1);
    expect(screen.queryByRole("img", { name: "added" })).not.toBeInTheDocument();
  });

  it.each(HOSTILE_MARKUP)("renders the hostile value %j as text", (hostile) => {
    const { container } = render(<HeadersDisplay headers={[h("x", hostile)]} baseline={[h("x", "<b>old</b>")]} />);
    expect(screen.getByText(hostile)).toBeInTheDocument();
    expect(screen.getByText("<b>old</b>")).toBeInTheDocument();
    expect(container.querySelector("script, b, img[src='x']")).toBeNull();
  });

  it("shows removed rows, not the empty state, when every current header is gone", () => {
    render(<HeadersDisplay headers={[]} baseline={[h("a", "1")]} />);
    expect(screen.getByRole("img", { name: "removed" })).toBeInTheDocument();
    expect(screen.queryByText("No headers")).not.toBeInTheDocument();
  });

  it("shows the empty state when both sides are empty", () => {
    render(<HeadersDisplay headers={[]} baseline={[]} />);
    expect(screen.getByText("No headers")).toBeInTheDocument();
  });

  it("leaves the output unchanged without a baseline", () => {
    const { container } = render(<HeadersDisplay headers={[h("a", "1"), h("b", "2")]} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.querySelectorAll(".bg-danger-50, .bg-success-50")).toHaveLength(0);
    expect(rowsOf(container)).toEqual(["a:1", "b:2"]);
  });

  it("matches snapshot in diff mode", () => {
    const { container } = render(
      <HeadersDisplay headers={[h("a", "same"), h("b", "new")]} baseline={[h("a", "same"), h("b", "old")]} />,
    );
    expect(container.firstChild).toMatchSnapshot();
  });
});
