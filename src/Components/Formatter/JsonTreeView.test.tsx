import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { JsonTreeView } from "./JsonTreeView";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("JsonTreeView Component", () => {
  it("renders a simple object correctly", () => {
    const data = { name: "John", age: 30 };
    render(<JsonTreeView data={data} initiallyExpanded={true} />);

    // Check property keys and values
    expect(screen.getByText(/name:/i)).toBeInTheDocument();
    expect(screen.getByText(/"John"/i)).toBeInTheDocument();
    expect(screen.getByText(/age:/i)).toBeInTheDocument();
    expect(screen.getByText(/30/)).toBeInTheDocument();
  });

  it("renders a nested object with initiallyExpanded", () => {
    const data = {
      person: {
        name: "John",
        address: {
          city: "New York",
        },
      },
    };
    render(<JsonTreeView data={data} initiallyExpanded={true} />);

    // Check nested structure
    expect(screen.getByText(/person:/i)).toBeInTheDocument();
    expect(screen.getByText(/name:/i)).toBeInTheDocument();
    expect(screen.getByText(/"John"/i)).toBeInTheDocument();
    expect(screen.getByText(/address:/i)).toBeInTheDocument();
    expect(screen.getByText(/city:/i)).toBeInTheDocument();
    expect(screen.getByText(/"New York"/i)).toBeInTheDocument();
  });

  it("renders an array correctly", () => {
    const data = [1, 2, "three"];
    render(<JsonTreeView data={data} initiallyExpanded={true} />);

    // Check array items
    expect(screen.getByText(/0:/i)).toBeInTheDocument(); // Array indices
    expect(screen.getByText(/1$/)).toBeInTheDocument(); // The value 1
    expect(screen.getByText(/1:/i)).toBeInTheDocument();
    expect(screen.getByText(/2$/)).toBeInTheDocument(); // The value 2
    expect(screen.getByText(/2:/i)).toBeInTheDocument();
    expect(screen.getByText(/"three"/i)).toBeInTheDocument();
  });

  it("handles null, boolean, and other primitive values", () => {
    const data = {
      nullValue: null,
      trueValue: true,
      falseValue: false,
      number: 123,
    };
    render(<JsonTreeView data={data} initiallyExpanded={true} />);

    // Check property names
    expect(screen.getByText(/nullValue:/i)).toBeInTheDocument();
    expect(screen.getByText(/trueValue:/i)).toBeInTheDocument();
    expect(screen.getByText(/falseValue:/i)).toBeInTheDocument();
    expect(screen.getByText(/number:/i)).toBeInTheDocument();

    // Check for values (using more specific queries)
    const nullSpan = Array.from(document.querySelectorAll(".text-gray-500.italic")).find(
      (el) => el.textContent === "null",
    );
    expect(nullSpan).toBeInTheDocument();

    const trueSpan = Array.from(document.querySelectorAll(".text-purple-600")).find((el) => el.textContent === "true");
    expect(trueSpan).toBeInTheDocument();

    const falseSpan = Array.from(document.querySelectorAll(".text-purple-600")).find(
      (el) => el.textContent === "false",
    );
    expect(falseSpan).toBeInTheDocument();

    expect(screen.getByText("123")).toBeInTheDocument();
  });

  it("respects expandedDepth prop", () => {
    const data = {
      level1: {
        level2: {
          level3: "deep",
        },
      },
    };
    render(<JsonTreeView data={data} expandedDepth={2} />);

    // Should see level1 and level2
    expect(screen.getByText(/level1:/i)).toBeInTheDocument();
    expect(screen.getByText(/level2:/i)).toBeInTheDocument();

    // Should not see level3 content (it's beyond the expandedDepth)
    expect(screen.queryByText(/"deep"/i)).not.toBeInTheDocument();
  });

  it("calls onValueClick when a primitive value is clicked", () => {
    const onValueClick = vi.fn();
    const data = { name: "John" };
    render(<JsonTreeView data={data} initiallyExpanded={true} onValueClick={onValueClick} />);

    // Find and click the value
    const valueElement = screen.getByText(/"John"/i);
    fireEvent.click(valueElement);

    // Check callback was called with path and value
    expect(onValueClick).toHaveBeenCalledWith(expect.stringContaining("name"), "John");
  });

  it("reaches a clickable value with Tab and activates it with Enter or Space", async () => {
    const user = userEvent.setup();
    const onValueClick = vi.fn();
    render(<JsonTreeView data={{ name: "John" }} initiallyExpanded={true} onValueClick={onValueClick} />);

    await user.tab(); // the root toggle
    await user.tab();
    expect(screen.getByRole("button", { name: '"John"' })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(onValueClick).toHaveBeenCalledTimes(1);
    await user.keyboard(" ");
    expect(onValueClick).toHaveBeenCalledTimes(2);
    expect(onValueClick).toHaveBeenLastCalledWith(expect.stringContaining("name"), "John");
  });

  it("leaves a value out of the tab order without onValueClick", () => {
    render(<JsonTreeView data={{ name: "John" }} initiallyExpanded={true} />);

    expect(screen.queryByRole("button", { name: '"John"' })).not.toBeInTheDocument();
  });

  it("accepts JSON string as input", () => {
    const jsonString = '{"name":"John","age":30}';
    render(<JsonTreeView data={jsonString} initiallyExpanded={true} />);

    // Check that parsed data is rendered
    expect(screen.getByText(/name:/i)).toBeInTheDocument();
    expect(screen.getByText(/"John"/i)).toBeInTheDocument();
    expect(screen.getByText(/age:/i)).toBeInTheDocument();
    expect(screen.getByText(/30/)).toBeInTheDocument();
  });
});

describe("JsonTreeView collapsed summary", () => {
  // The row of a key: its name, the opening bracket and the summary of a collapsed value
  const row = (key: string) => screen.getByText(`${key}:`).parentElement;

  it.each([
    ["array", [1, 2, 3], "[ 3 items ]"],
    ["array of one", [1], "[ 1 item ]"],
    ["empty array", [], "[ 0 items ]"],
    ["object", { x: 1, y: 2 }, "{ 2 properties }"],
    ["object of one key", { x: 1 }, "{ 1 property }"],
    ["empty object", {}, "{ 0 properties }"],
  ])("closes a collapsed %s with its own bracket and a count that agrees", (_label, value, summary) => {
    render(<JsonTreeView data={{ value }} />);
    expect(row("value")).toHaveTextContent(`value:${summary}`);
  });

  it("summarises arrays in objects and objects in arrays", () => {
    render(<JsonTreeView data={[{ a: [1], b: 2 }, [{ c: 1 }]]} />);
    expect(row("0")).toHaveTextContent("0:{ 2 properties }");
    expect(row("1")).toHaveTextContent("1:[ 1 item ]");
    fireEvent.click(row("0")?.querySelector("button") as HTMLElement);
    expect(row("a")).toHaveTextContent("a:[ 1 item ]");
  });

  it("shows no summary once a node is expanded, and closes it with its bracket", () => {
    const { container } = render(<JsonTreeView data={{ value: [1, 2] }} initiallyExpanded />);
    expect(container).not.toHaveTextContent(/items/);
    expect(container).not.toHaveTextContent(/propert/);
    expect(container).toHaveTextContent(/\]\s*\}$/);
  });
});

describe("JsonTreeView depth cap", () => {
  const nested = (levels: number) => JSON.parse("[".repeat(levels) + "]".repeat(levels));

  it("renders a very deep document without throwing, fully expanded", () => {
    expect(() => render(<JsonTreeView data={nested(1000)} initiallyExpanded />)).not.toThrow();
    expect(screen.getByTitle(/64/)).toBeInTheDocument();
  });

  it("renders a very deep document without throwing with a huge expandedDepth", () => {
    expect(() => render(<JsonTreeView data={nested(1000)} expandedDepth={1000} />)).not.toThrow();
    expect(screen.getByTitle(/64/)).toBeInTheDocument();
  });

  it("stops expanding by click at the cap and shows an inert ellipsis", () => {
    const { container } = render(<JsonTreeView data={nested(100)} />);
    const buttons = () => container.querySelectorAll("button");
    let count = 0;
    while (buttons().length > count) {
      count = buttons().length;
      fireEvent.click(buttons()[count - 1]);
    }
    expect(buttons()).toHaveLength(64);
    const marker = screen.getByTitle(/64/);
    expect(marker).toHaveTextContent("…");
    expect(marker.tagName).not.toBe("BUTTON");
  });

  it("still expands a tree just under the cap", () => {
    const { container } = render(<JsonTreeView data={nested(63)} initiallyExpanded />);
    expect(container.querySelectorAll("button")).toHaveLength(63);
    expect(screen.queryByTitle(/64/)).not.toBeInTheDocument();
  });
});

// These tests mount thousands of rows (up to 1.1 s alone); under CPU load that passes the default 5 s.
describe("JsonTreeView batches", { timeout: 30_000 }, () => {
  const rows = (container: HTMLElement) => container.querySelectorAll(".node").length;
  const numbers = (length: number) => Array.from({ length }, (_, index) => index);
  const keyed = (length: number) => Object.fromEntries(numbers(length).map((index) => [`key${index}`, index]));

  it("matches the snapshot of a small tree, with no batch control", () => {
    const { container } = render(<JsonTreeView data={{ name: "John", tags: ["a", "b"] }} initiallyExpanded />);
    expect(container).toMatchSnapshot();
    expect(screen.queryByRole("button", { name: /show/i })).not.toBeInTheDocument();
  });

  it.each([
    ["array", numbers(500)],
    ["object", keyed(500)],
  ])("renders a %s of exactly 500 children whole, with no control", (_, data) => {
    const { container } = render(<JsonTreeView data={data} />);
    expect(rows(container)).toBe(501);
    expect(screen.queryByRole("button", { name: /show/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/shown/)).not.toBeInTheDocument();
  });

  it("mounts at most 501 rows for a 50 000 item array", () => {
    const { container } = render(<JsonTreeView data={numbers(50_000)} />);
    expect(rows(container)).toBe(501);
    expect(screen.getByText("500 of 50,000 shown")).toBeInTheDocument();
  });

  it("names the remaining count in the button", () => {
    render(<JsonTreeView data={numbers(50_000)} />);
    expect(screen.getByRole("button", { name: "Show 500 more (49,500 remaining)" })).toBeInTheDocument();
  });

  it("appends the next batch and updates the label", () => {
    const { container } = render(<JsonTreeView data={numbers(50_000)} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    expect(rows(container)).toBe(1001);
    expect(screen.getByText("1,000 of 50,000 shown")).toBeInTheDocument();
    expect(screen.getByText("999:")).toBeInTheDocument();
    expect(screen.getByText("0:")).toBeInTheDocument();
  });

  it("batches objects alike and shrinks the last batch, then removes the control", () => {
    const { container } = render(<JsonTreeView data={keyed(1_200)} />);
    expect(rows(container)).toBe(501);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    fireEvent.click(screen.getByRole("button", { name: "Show 200 more (200 remaining)" }));
    expect(rows(container)).toBe(1201);
    expect(screen.getByText("1,200 of 1,200 shown")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /show/i })).not.toBeInTheDocument();
  });

  it("batches each node on its own", () => {
    render(<JsonTreeView data={[numbers(600), numbers(700)]} initiallyExpanded />);
    fireEvent.click(screen.getAllByRole("button", { name: /show/i })[0]);
    expect(screen.getByText("600 of 600 shown")).toBeInTheDocument();
    expect(screen.getByText("500 of 700 shown")).toBeInTheDocument();
  });

  it.each([
    ["array", () => numbers(100_000)],
    ["object", () => keyed(100_000)],
  ])("reads only the children it draws from a %s, once per render", (_, make) => {
    const reads = { count: 0 };
    const data = new Proxy(make(), {
      get(target, key, receiver) {
        if (typeof key === "string" && key !== "length" && /^(\d|key)/.test(key)) reads.count++;
        return Reflect.get(target, key, receiver);
      },
    });
    const keysSpy = vi.spyOn(Object, "keys");
    render(<JsonTreeView data={data} />);
    const keyCalls = () => keysSpy.mock.calls.filter(([arg]) => arg === data).length;
    expect(reads.count).toBe(500);
    expect(keyCalls()).toBeLessThanOrEqual(1);

    reads.count = 0;
    keysSpy.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    keysSpy.mockRestore();
    // Each render of the node reads its next rows only, never the whole body
    expect(reads.count).toBeLessThan(2_000);
  });

  it("starts again from one batch when the node gets a new value", () => {
    const { container, rerender } = render(<JsonTreeView data={numbers(5_000)} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    expect(rows(container)).toBe(1501);
    rerender(<JsonTreeView data={keyed(5_000)} />);
    expect(rows(container)).toBe(501);
    expect(screen.getByText("500 of 5,000 shown")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show 500 more (4,500 remaining)" })).toBeInTheDocument();
  });

  it("keeps the shown batches across a re-render with the same JSON string", () => {
    const json = JSON.stringify(numbers(1_200));
    const { container, rerender } = render(<JsonTreeView data={json} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    rerender(<JsonTreeView data={json} className="other" />);
    expect(rows(container)).toBe(1001);
  });

  it("keeps the shown batches across a re-render with the same object", () => {
    const data = numbers(1_200);
    const { container, rerender } = render(<JsonTreeView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    rerender(<JsonTreeView data={data} className="other" />);
    expect(rows(container)).toBe(1001);
  });

  it("keeps the shown batches when the JSON string is a new string of equal value", () => {
    const { container, rerender } = render(<JsonTreeView data={JSON.stringify(numbers(1_200))} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    rerender(<JsonTreeView data={JSON.stringify(numbers(1_200))} />);
    expect(rows(container)).toBe(1001);
  });

  it("starts again from one batch when the object is a new one of equal value", () => {
    const { container, rerender } = render(<JsonTreeView data={numbers(1_200)} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    expect(rows(container)).toBe(1001);
    rerender(<JsonTreeView data={numbers(1_200)} />);
    expect(rows(container)).toBe(501);
  });

  it("resets per node: a new root reusing the same nested array keeps that array's rows", () => {
    const list = numbers(1_200);
    const { container, rerender } = render(<JsonTreeView data={{ list }} initiallyExpanded />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    const opened = rows(container);
    expect(opened).toBe(1002);
    rerender(<JsonTreeView data={{ list }} initiallyExpanded />);
    expect(rows(container)).toBe(opened);
    rerender(<JsonTreeView data={{ list: numbers(1_200) }} initiallyExpanded />);
    expect(rows(container)).toBe(502);
  });

  it("renders NaN as a leaf, and in an array, without re-rendering forever", () => {
    const { rerender } = render(<JsonTreeView data={{ a: Number.NaN }} />);
    expect(screen.getByText("NaN")).toBeInTheDocument();
    rerender(<JsonTreeView data={[Number.NaN, 1]} />);
    expect(screen.getByText("NaN")).toBeInTheDocument();
  });

  it("never calls a function value, and renders it as null does", () => {
    const handler = vi.fn();
    const html = (data: unknown) => render(<JsonTreeView data={data} />).container.innerHTML;

    expect(html(handler)).toBe(html(null));
    expect(html({ onClick: handler })).toBe(html({ onClick: null }));
    expect(html([handler, 1])).toBe(html([null, 1]));
    expect(handler).not.toHaveBeenCalled();
  });

  it("never calls a function value that replaces another value", () => {
    const handler = vi.fn();
    const { container, rerender } = render(<JsonTreeView data={{ onClick: 1 }} />);
    rerender(<JsonTreeView data={{ onClick: handler }} />);
    expect(container.innerHTML).toBe(render(<JsonTreeView data={{ onClick: null }} />).container.innerHTML);
    expect(handler).not.toHaveBeenCalled();
  });

  it("moves the focus to the first row a batch added", () => {
    render(<JsonTreeView data={numbers(1_200)} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    expect(document.activeElement).toBe(screen.getByText("500:").closest("[tabindex]"));
    expect(document.activeElement).toHaveTextContent("500:500");
  });

  it("moves the focus when the last batch removes the button", () => {
    render(<JsonTreeView data={keyed(1_200)} />);
    fireEvent.click(screen.getByRole("button", { name: /show 500 more/i }));
    fireEvent.click(screen.getByRole("button", { name: "Show 200 more (200 remaining)" }));
    expect(screen.queryByRole("button", { name: /show/i })).not.toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent("key1000:1000");
  });
});
