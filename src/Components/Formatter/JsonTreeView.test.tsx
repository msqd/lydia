import { formatCount } from "@msqd/lydia/Models/Formatting";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { JsonTreeView } from "./JsonTreeView";

// What the row cost test counts: the React elements the repository's sources create, through either JSX runtime or
// `createElement`, and the calls to `formatCount`
const { counts, counting } = vi.hoisted(() => {
  const counts = { elements: 0, formatCount: 0 };
  const counting = <Fn extends (...args: never[]) => unknown>(count: keyof typeof counts, fn: Fn) =>
    ((...args: Parameters<Fn>) => {
      counts[count]++;
      return fn(...args);
    }) as Fn;
  return { counts, counting };
});

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, createElement: counting("elements", actual.createElement) };
});

vi.mock("react/jsx-runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react/jsx-runtime")>();
  return { ...actual, jsx: counting("elements", actual.jsx), jsxs: counting("elements", actual.jsxs) };
});

vi.mock("react/jsx-dev-runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react/jsx-dev-runtime")>();
  return { ...actual, jsxDEV: counting("elements", actual.jsxDEV) };
});

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  const pinned = pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
  return { ...pinned, formatCount: counting("formatCount", pinned.formatCount) };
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
      fireEvent.click(buttons()[count - 1]!);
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

  // Bounds what one row costs in React elements and in calls to `formatCount`. Not counted: pure computation inside a
  // row, what a component from a dependency creates inside itself, other formatters (`formatFileSize`,
  // `Intl.NumberFormat`...) and effects.
  it("creates at most 9 elements and calls formatCount at most once per collapsed object row", () => {
    const data = numbers(500).map(() => ({ a: 1 }));
    // The root is not one of the 500 rows: what it creates and formats comes on top
    const rootElements = 20;
    const rootFormatCalls = 3;
    // The counter sees `formatCount` calls: the component may make none, so the bound below cannot show it
    counts.formatCount = 0;
    formatCount(0);
    expect(counts.formatCount).toBe(1);
    counts.elements = 0;
    counts.formatCount = 0;
    const { container } = render(<JsonTreeView data={data} />);
    expect(rows(container)).toBe(501);
    // Every DOM element comes from a React element: a lower count means some creations go unseen
    expect(counts.elements).toBeGreaterThanOrEqual(container.querySelectorAll("*").length);
    expect(counts.elements).toBeLessThanOrEqual(9 * 500 + rootElements);
    expect(counts.formatCount).toBeLessThanOrEqual(500 + rootFormatCalls);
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
    fireEvent.click(screen.getAllByRole("button", { name: /show/i })[0]!);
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

describe("JsonTreeView row budget", { timeout: 30_000 }, () => {
  const note = "Large document: some items start collapsed.";
  const rows = (container: HTMLElement) => container.querySelectorAll(".node").length;
  const numbers = (length: number) => Array.from({ length }, (_, index) => index);
  const grid = (outer: number, inner: number) => numbers(outer).map(() => numbers(inner));
  // The row of a key, and the toggle button it starts with
  const row = (key: string) => screen.getByText(`${key}:`).parentElement as HTMLElement;
  const toggle = (key: string) => row(key).querySelector("button") as HTMLElement;
  // The node of the root's nth child, where an index alone names rows at every level
  const child = (container: HTMLElement, index: number) =>
    container.querySelector(".node > div:nth-child(2)")!.children[index]!.firstElementChild as HTMLElement;

  it("opens nodes level by level in document order until one does not fit", () => {
    const { container } = render(<JsonTreeView data={grid(600, 100)} expandedDepth={2} />);
    expect(rows(container)).toBe(1901);
    expect(child(container, 13).querySelector("button")).toHaveTextContent("▼");
    expect(child(container, 14)).toHaveTextContent("14:[ 100 items ]");
  });

  it("counts a node for its first 500 children", () => {
    const { container } = render(<JsonTreeView data={grid(600, 600)} initiallyExpanded />);
    expect(rows(container)).toBe(1501);
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it("does not count the children past the first 500 against the budget", () => {
    const { container } = render(<JsonTreeView data={[numbers(5_000), numbers(500)]} initiallyExpanded />);
    expect(rows(container)).toBe(1003);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  it("goes on past a node that does not fit, and fills the budget to the last row", () => {
    const data = [numbers(500), numbers(500), numbers(500), numbers(500), numbers(494)];
    const { container } = render(<JsonTreeView data={data} initiallyExpanded />);
    // 6 rows, then 500 + 500 + 500; the fourth does not fit, the fifth fills the 2 000
    expect(rows(container)).toBe(2000);
    expect(child(container, 3)).toHaveTextContent("3:[ 500 items ]");
    expect(child(container, 4).querySelector("button")).toHaveTextContent("▼");
  });

  it("opens every node of a level before the next level", () => {
    // Whichever side a depth-first walk starts from, it would spend the budget before reaching b
    const data = { a: { deep: grid(4, 500) }, b: numbers(500), c: { deep: grid(4, 500) } };
    render(<JsonTreeView data={data} initiallyExpanded />);
    expect(toggle("b")).toHaveTextContent("▼");
  });

  it("shows the note above the root row, only when the budget closed a node", () => {
    const { container } = render(<JsonTreeView data={grid(600, 100)} expandedDepth={2} />);
    const paragraph = screen.getByText(note);
    expect(container.firstElementChild?.firstElementChild).toBe(paragraph);
    expect(paragraph).toHaveClass("mb-2", "font-sans", "text-xs", "text-gray-500", "whitespace-normal");
    expect(paragraph).not.toHaveAttribute("aria-live");
  });

  it.each([
    ["a document of exactly 2 000 rows", [numbers(500), numbers(500), numbers(500), numbers(495)], true],
    ["nodes the depth alone closes", grid(600, 100), false],
  ])("shows no note for %s", (_, data, initiallyExpanded) => {
    render(<JsonTreeView data={data} initiallyExpanded={initiallyExpanded} />);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  it("opens a node the budget closed on click, its children closed, and keeps the note", () => {
    const data = numbers(600).map(() => numbers(100).map(() => [1]));
    const { container } = render(<JsonTreeView data={data} initiallyExpanded />);
    const before = rows(container);
    const closed = child(container, 14);
    fireEvent.click(closed.querySelector("button") as HTMLElement);
    expect(rows(container)).toBe(before + 100);
    expect(rows(closed)).toBe(100);
    expect(Array.from(closed.querySelectorAll(".node button"), (button) => button.textContent)).toEqual([
      "▼",
      ...Array(100).fill("►"),
    ]);
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it.each([
    ["a large document", () => grid(600, 100), 1901, 2001],
    ["a small document", () => numbers(600).map(() => ({ a: 1 })), 1001, 1101],
  ])("starts the rows added by Show more closed, in %s", (_, make, before, after) => {
    const { container } = render(<JsonTreeView data={make()} initiallyExpanded />);
    expect(rows(container)).toBe(before);
    fireEvent.click(screen.getByRole("button", { name: "Show 100 more (100 remaining)" }));
    expect(rows(container)).toBe(after);
    expect(toggle("500")).toHaveTextContent("►");
  });

  it("applies the budget to a shared array as to distinct ones", () => {
    const shared = numbers(500);
    const { container } = render(<JsonTreeView data={numbers(500).map(() => shared)} initiallyExpanded />);
    expect(rows(container)).toBe(1501);
  });

  it("follows keys that hold dots, not paths", () => {
    const data = { "a.b": numbers(500), a: { b: numbers(500), c: numbers(500), d: numbers(500), e: numbers(500) } };
    render(<JsonTreeView data={data} initiallyExpanded />);
    expect(toggle("a.b")).toHaveTextContent("▼");
    expect(toggle("e")).toHaveTextContent("►");
  });

  it("renders a cyclic object down to the depth cap, with no note", () => {
    const data: Record<string, unknown> = { value: 1 };
    data.self = data;
    const { container } = render(<JsonTreeView data={data} initiallyExpanded />);
    expect(rows(container)).toBe(129);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  it("stops reading once the budget is spent", () => {
    const reads = { count: 0 };
    const counted = () =>
      new Proxy(numbers(500), {
        get(target, key, receiver) {
          if (typeof key === "string" && /^\d/.test(key)) reads.count++;
          return Reflect.get(target, key, receiver);
        },
      });
    render(<JsonTreeView data={numbers(500).map(counted)} initiallyExpanded />);
    // The walk and the render each read the two arrays that fit, and no other
    expect(reads.count).toBe(2_000);
  });

  it("applies the budget to a new document, and notes it then", () => {
    const { container, rerender } = render(
      <JsonTreeView data={numbers(400).map(() => ({ a: 1 }))} initiallyExpanded />,
    );
    expect(rows(container)).toBe(801);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
    rerender(<JsonTreeView data={grid(400, 500)} initiallyExpanded />);
    expect(rows(container)).toBe(1901);
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it("drops the note when the new document fits", () => {
    const { rerender } = render(<JsonTreeView data={grid(600, 100)} initiallyExpanded />);
    rerender(<JsonTreeView data={[1]} initiallyExpanded />);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
  });

  it("follows a new expandedDepth and initiallyExpanded", () => {
    const data = grid(600, 100);
    const { container, rerender } = render(<JsonTreeView data={data} />);
    expect(rows(container)).toBe(501);
    rerender(<JsonTreeView data={data} expandedDepth={2} />);
    expect(rows(container)).toBe(1901);
    rerender(<JsonTreeView data={data} expandedDepth={0} />);
    expect(rows(container)).toBe(1);
    rerender(<JsonTreeView data={data} expandedDepth={0} initiallyExpanded />);
    expect(rows(container)).toBe(1901);
  });

  it("keeps the state of the nodes the user toggled across a new plan", () => {
    const make = () => ({ opened: [1], closed: [2], untouched: [3] });
    const { rerender } = render(<JsonTreeView data={make()} />);
    fireEvent.click(toggle("opened"));
    fireEvent.click(toggle("closed"));
    fireEvent.click(toggle("closed"));
    rerender(<JsonTreeView data={make()} expandedDepth={2} />);
    expect(toggle("opened")).toHaveTextContent("▼");
    expect(toggle("closed")).toHaveTextContent("►");
    expect(toggle("untouched")).toHaveTextContent("▼");
  });

  it("survives a throwing getter under a node the user closed", () => {
    const { rerender } = render(<JsonTreeView data={{ box: { a: 1 } }} initiallyExpanded />);
    fireEvent.click(toggle("box"));
    const box = {
      get a(): never {
        throw new Error("unreadable");
      },
    };
    rerender(<JsonTreeView data={{ box }} initiallyExpanded />);
    expect(row("box")).toHaveTextContent("box:{ 1 property }");
  });
});
