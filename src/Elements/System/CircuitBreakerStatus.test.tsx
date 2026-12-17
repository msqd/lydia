import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CircuitBreakerStatus } from "./CircuitBreakerStatus";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("CircuitBreakerStatus", () => {
  it("displays closed circuit breaker status", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.1 }} />);

    expect(screen.getByText("Circuit Breaker")).toBeInTheDocument();
    expect(screen.getByText(/● Closed/)).toBeInTheDocument();
    expect(screen.getByText("Normal operation")).toBeInTheDocument();
    expect(screen.getByText("Failure rate: 2.1%")).toBeInTheDocument();
  });

  it("displays open circuit breaker status", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "open", failureRate: 45.2 }} />);

    expect(screen.getByText(/○ Open/)).toBeInTheDocument();
    expect(screen.getByText("Blocking requests")).toBeInTheDocument();
    expect(screen.getByText("Failure rate: 45.2%")).toBeInTheDocument();
  });

  it("displays half-open circuit breaker status", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "half-open", failureRate: 12.8 }} />);

    expect(screen.getByText(/◐ Half-Open/)).toBeInTheDocument();
    expect(screen.getByText("Testing recovery")).toBeInTheDocument();
    expect(screen.getByText("Failure rate: 12.8%")).toBeInTheDocument();
  });

  it("formats failure rate to one decimal place", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.123456 }} />);

    expect(screen.getByText("Failure rate: 2.1%")).toBeInTheDocument();
  });

  it("displays compact mode", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact />);

    expect(screen.getByText("2.5%")).toBeInTheDocument();
    expect(screen.queryByText("Circuit Breaker")).not.toBeInTheDocument();
  });

  it("shows dropdown when editable in compact mode", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact editable />);

    const button = screen.getByRole("button");
    fireEvent.click(button);

    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText("Half-Open")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
  });

  it("calls onChange when selecting a new status in compact mode", () => {
    const onChange = vi.fn();
    render(
      <CircuitBreakerStatus
        circuitBreaker={{ status: "closed", failureRate: 2.5 }}
        compact
        editable
        onChange={onChange}
      />,
    );

    const button = screen.getByRole("button");
    fireEvent.click(button);

    const openOption = screen.getByText("Open");
    fireEvent.click(openOption);

    expect(onChange).toHaveBeenCalledWith("open");
  });

  it("shows dropdown when editable in full mode", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} editable />);

    const button = screen.getByRole("button");
    fireEvent.click(button);

    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText("Half-Open")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
  });

  it.each([
    ["compact", true],
    ["full", false],
  ])("closes the menu on an outside click in %s mode", (_mode, compact) => {
    render(
      <>
        <CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact={compact} editable />
        <p>elsewhere</p>
      </>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText("Half-Open")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByText("elsewhere"));

    expect(screen.queryByText("Half-Open")).not.toBeInTheDocument();
  });

  it("keeps the menu open when pressing inside it, and still selects the item", () => {
    const onChange = vi.fn();
    render(
      <CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} editable onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button"));

    fireEvent.mouseDown(screen.getByText("Half-Open"));
    expect(screen.getByText("Half-Open")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Half-Open"));

    expect(onChange).toHaveBeenCalledWith("half-open");
  });

  it("listens to the document only while the menu is open", () => {
    const add = vi.spyOn(document, "addEventListener");
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} editable />);
    const mousedowns = () => add.mock.calls.filter(([type]) => type === "mousedown").length;
    expect(mousedowns()).toBe(0);

    fireEvent.click(screen.getByRole("button"));

    expect(mousedowns()).toBe(1);
    add.mockRestore();
  });
});

describe("CircuitBreakerStatus menu, both editable modes", () => {
  const modes = [
    ["compact", true],
    ["full", false],
  ] as const;

  const openMenu = (compact: boolean, status: "closed" | "open" | "half-open", onChange = vi.fn()) => {
    render(
      <CircuitBreakerStatus
        circuitBreaker={{ status, failureRate: 2.5 }}
        compact={compact}
        editable
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    return screen.getAllByRole("button").slice(1);
  };

  it.each(modes)("lists the same options in the same order in %s mode", (_mode, compact) => {
    const options = openMenu(compact, "closed");

    expect(options.map((option) => option.textContent)).toEqual(["●Closed", "◐Half-Open", "○Open"]);
  });

  it.each(modes)("marks only the current status in %s mode", (_mode, compact) => {
    const options = openMenu(compact, "half-open");

    expect(options.map((option) => option.querySelector("svg.text-gray-600") !== null)).toEqual([false, true, false]);
    expect(options.map((option) => option.classList.contains("bg-gray-50"))).toEqual([false, true, false]);
  });

  it.each(modes)("renders the open menu markup in %s mode", (_mode, compact) => {
    const [option] = openMenu(compact, "half-open");

    expect(option.parentElement?.outerHTML).toMatchInlineSnapshot(
      `"<div class="absolute top-full mt-1 left-0 z-50 w-36 bg-white border border-gray-200 rounded overflow-hidden"><button class="w-full flex items-center justify-between px-2 py-1.5 text-xs hover:bg-gray-50 transition-colors cursor-pointer  "><div class="flex items-center space-x-2"><span data-testid="badge-success" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-success-50 text-success-700 ring-success-600/20 text-xs px-1 py-0">●</span><span class="text-gray-700">Closed</span></div></button><button class="w-full flex items-center justify-between px-2 py-1.5 text-xs hover:bg-gray-50 transition-colors cursor-pointer bg-gray-50 border-t border-gray-100"><div class="flex items-center space-x-2"><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 text-xs px-1 py-0">◐</span><span class="text-gray-700">Half-Open</span></div><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" data-slot="icon" class="w-3 h-3 text-gray-600"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd"></path></svg></button><button class="w-full flex items-center justify-between px-2 py-1.5 text-xs hover:bg-gray-50 transition-colors cursor-pointer  border-t border-gray-100"><div class="flex items-center space-x-2"><span data-testid="badge-danger" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-danger-50 text-danger-700 ring-danger-600/20 text-xs px-1 py-0">○</span><span class="text-gray-700">Open</span></div></button></div>"`,
    );
  });

  it.each(modes)("calls onChange once per option and closes the menu in %s mode", (_mode, compact) => {
    for (const [index, expected] of ["closed", "half-open", "open"].entries()) {
      cleanup();
      const onChange = vi.fn();
      const options = openMenu(compact, "closed", onChange);

      fireEvent.click(options[index]);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
      expect(screen.getAllByRole("button")).toHaveLength(1);
    }
  });
});

describe("CircuitBreakerStatus closed rendering", () => {
  const circuitBreaker = { status: "half-open", failureRate: 12.84 } as const;

  it("compact, read-only", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="flex items-center space-x-1"><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 text-xs px-1 py-0">◐</span><span class="text-xs text-gray-600">12.8%</span></div>"`,
    );
  });

  it("compact, editable", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact editable />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="relative"><button class="flex items-center space-x-1 bg-white border border-gray-200 rounded px-1.5 py-0.5 hover:bg-gray-50 transition-colors cursor-pointer"><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 text-xs px-1 py-0">◐</span><span class="text-xs text-gray-600">12.8%</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" data-slot="icon" class="w-3 h-3 text-gray-400"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"></path></svg></button></div>"`,
    );
  });

  it("full, read-only", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="space-y-1"><div class="flex items-center space-x-2"><span class="text-sm font-medium text-gray-700">Circuit Breaker</span><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 px-2 py-1 text-xs">◐ Half-Open</span></div><div class="text-xs text-gray-500"><div>Testing recovery</div><div>Failure rate: 12.8%</div></div></div>"`,
    );
  });

  it("full, editable", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} editable />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="space-y-1"><div class="flex items-center space-x-2"><span class="text-sm font-medium text-gray-700">Circuit Breaker</span><div class="relative"><button class="flex items-center space-x-1 cursor-pointer"><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 px-2 py-1 text-xs">◐ Half-Open</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" data-slot="icon" class="w-4 h-4 text-gray-400"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"></path></svg></button></div></div><div class="text-xs text-gray-500"><div>Testing recovery</div><div>Failure rate: 12.8%</div></div></div>"`,
    );
  });
});
