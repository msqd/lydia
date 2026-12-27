import { BLANK_NAMES } from "@msqd/lydia/hostileInputs.test-utils";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { CircuitBreakerStatus, type CircuitBreakerStatusProps } from "./CircuitBreakerStatus";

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

  it("renders no picker in the read-only compact mode", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("2.5%")).toBeInTheDocument();
  });

  it("renders no picker in the read-only full mode", () => {
    render(<CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("CircuitBreakerStatus picker, both editable modes", () => {
  const modes = [
    ["compact", true],
    ["full", false],
  ] as const;

  type Status = "closed" | "open" | "half-open";

  const setup = (compact: boolean, status: Status = "closed", onChange = vi.fn()) => {
    const user = userEvent.setup();
    render(
      <CircuitBreakerStatus
        circuitBreaker={{ status, failureRate: 2.5 }}
        compact={compact}
        editable
        onChange={onChange}
      />,
    );
    return { user, onChange, trigger: screen.getByRole("button", { name: /Circuit breaker state/ }) };
  };

  it.each(modes)("is a listbox whose trigger announces it in %s mode", async (_mode, compact) => {
    const { user, trigger } = setup(compact);

    expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
  });

  it.each(modes)("lists the same options in the same order in %s mode", async (_mode, compact) => {
    const { user, trigger } = setup(compact);
    await user.click(trigger);

    const options = await screen.findAllByRole("option");

    expect(options.map((option) => option.textContent)).toEqual(["●Closed", "◐Half-Open", "○Open"]);
  });

  it.each(modes)("exposes the current status as the selected option in %s mode", async (_mode, compact) => {
    const { user, trigger } = setup(compact, "half-open");
    await user.click(trigger);

    const options = await screen.findAllByRole("option");

    expect(options.map((option) => option.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
  });

  it.each(modes)("colours each option's icon by its state in %s mode", async (_mode, compact) => {
    const { user, trigger } = setup(compact);
    await user.click(trigger);

    const icons = (await screen.findAllByRole("option")).map((option) => option.querySelector("span span")?.className);

    expect(icons).toEqual(["text-success-600", "text-warning-600", "text-danger-600"]);
  });

  it.each(modes)("picks a status by keyboard in %s mode", async (_mode, compact) => {
    const { user, onChange, trigger } = setup(compact);

    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("half-open");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it.each(modes)("leaves the list with Escape, without a change, in %s mode", async (_mode, compact) => {
    const { user, onChange, trigger } = setup(compact);
    await user.click(trigger);
    await screen.findByRole("listbox");

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each(modes)("calls onChange once per option and closes the list in %s mode", async (_mode, compact) => {
    for (const [index, expected] of ["closed", "half-open", "open"].entries()) {
      const { user, onChange, trigger } = setup(compact, "closed");
      await user.click(trigger);

      await user.click((await screen.findAllByRole("option"))[index]!);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      cleanup();
    }
  });

  it.each(modes)("re-picking the current status by click calls onChange with it in %s mode", async (_mode, compact) => {
    const { user, onChange, trigger } = setup(compact, "half-open");
    await user.click(trigger);

    await user.click(await screen.findByRole("option", { name: /Half-Open/ }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("half-open");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it.each(modes)(
    "re-picking the current status with Enter twice calls onChange with it in %s mode",
    async (_mode, compact) => {
      const { user, onChange } = setup(compact, "half-open");

      await user.tab();
      await user.keyboard("{Enter}");
      await screen.findByRole("listbox");
      await user.keyboard("{Enter}");

      expect(onChange).toHaveBeenCalledExactlyOnceWith("half-open");
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    },
  );

  it.each(modes)("closes the list on an outside click in %s mode", async (_mode, compact) => {
    const user = userEvent.setup();
    render(
      <>
        <CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact={compact} editable />
        <p>elsewhere</p>
      </>,
    );
    await user.click(screen.getByRole("button", { name: /Circuit breaker state/ }));
    await screen.findByRole("listbox");

    await user.click(screen.getByText("elsewhere"));

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it.each(modes)(
    "keeps the list open when pressing inside it, and still selects the item in %s mode",
    async (_mode, compact) => {
      const { user, onChange, trigger } = setup(compact);
      await user.click(trigger);
      const option = await screen.findByRole("option", { name: /Half-Open/ });

      await user.pointer({ keys: "[MouseLeft>]", target: option });
      expect(screen.getByRole("listbox")).toBeInTheDocument();
      await user.pointer({ keys: "[/MouseLeft]", target: option });

      expect(onChange).toHaveBeenCalledExactlyOnceWith("half-open");
    },
  );

  it.each(modes)("does not submit an enclosing form on a click or a pick in %s mode", async (_mode, compact) => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <CircuitBreakerStatus circuitBreaker={{ status: "closed", failureRate: 2.5 }} compact={compact} editable />
      </form>,
    );

    await user.click(screen.getByRole("button", { name: /Circuit breaker state/ }));
    await user.click(await screen.findByRole("option", { name: "Open" }));
    await user.tab({ shift: true });
    await user.keyboard("{Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(modes)("shows the current status in the trigger in %s mode", (_mode, compact) => {
    const { trigger } = setup(compact, "half-open");

    expect(trigger).toHaveTextContent("◐");
    expect(trigger).toHaveTextContent(compact ? "2.5%" : "Half-Open");
  });
});

describe("CircuitBreakerStatus compact summary", () => {
  it("renders the same summary markup read-only and in the editable trigger", () => {
    const circuitBreaker = { status: "half-open", failureRate: 12.84 } as const;
    const { container: readOnly } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact />);
    const { container: editable } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact editable />);

    const summary = readOnly.firstElementChild?.outerHTML;
    expect(summary).toContain("12.8%");
    expect(editable.querySelector("button")?.innerHTML).toContain(summary);
  });
});

describe("CircuitBreakerStatus closed rendering", () => {
  const circuitBreaker = { status: "half-open", failureRate: 12.84 } as const;

  it("compact, read-only", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<span class="flex items-center space-x-1"><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 text-xs px-1 py-0">◐</span><span class="text-xs font-normal text-gray-600">12.8%</span></span>"`,
    );
  });

  it("compact, editable", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} compact editable />);
    expect(container.firstChild).toMatchInlineSnapshot(`
      <div
        class="relative w-fit"
        data-headlessui-state=""
      >
        <label
          class="sr-only"
          data-headlessui-state=""
          for="headlessui-listbox-button-[id-1]"
          id="headlessui-label-[id-2]"
        >
          Circuit breaker state
        </label>
        <button
          aria-expanded="false"
          aria-haspopup="listbox"
          aria-labelledby="headlessui-label-[id-2] headlessui-listbox-button-[id-1]"
          class="flex items-center rounded-sm bg-white text-left font-semibold text-gray-900 shadow-xs ring-1 ring-inset ring-gray-300 cursor-pointer hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 w-auto gap-1 px-1.5 py-0.5 text-xs"
          data-headlessui-state=""
          id="headlessui-listbox-button-[id-1]"
          type="button"
        >
          <span
            class="flex min-w-0 flex-1 items-center gap-2"
          >
            <span
              class="flex items-center space-x-1"
            >
              <span
                class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 text-xs px-1 py-0"
                data-testid="badge-warning"
              >
                ◐
              </span>
              <span
                class="text-xs font-normal text-gray-600"
              >
                12.8%
              </span>
            </span>
          </span>
          <svg
            aria-hidden="true"
            class="size-4 shrink-0 text-gray-400"
            data-slot="icon"
            fill="currentColor"
            viewBox="0 0 16 16"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              clip-rule="evenodd"
              d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z"
              fill-rule="evenodd"
            />
          </svg>
        </button>
      </div>
    `);
  });

  it("full, read-only", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} />);
    expect(container.innerHTML).toMatchInlineSnapshot(
      `"<div class="space-y-1"><div class="flex items-center space-x-2"><span class="text-sm font-medium text-gray-700">Circuit Breaker</span><span data-testid="badge-warning" class="inline-flex items-center font-medium rounded-md ring-1 ring-inset bg-warning-50 text-warning-700 ring-warning-600/20 px-2 py-1 text-xs">◐ Half-Open</span></div><div class="text-xs text-gray-500"><div>Testing recovery</div><div>Failure rate: 12.8%</div></div></div>"`,
    );
  });

  it("full, editable", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={circuitBreaker} editable />);
    expect(container.firstChild).toMatchInlineSnapshot(`
      <div
        class="space-y-1"
      >
        <div
          class="flex items-center space-x-2"
        >
          <span
            class="text-sm font-medium text-gray-700"
          >
            Circuit Breaker
          </span>
          <div
            class="relative w-40"
            data-headlessui-state=""
          >
            <label
              class="sr-only"
              data-headlessui-state=""
              for="headlessui-listbox-button-[id-1]"
              id="headlessui-label-[id-2]"
            >
              Circuit breaker state
            </label>
            <button
              aria-expanded="false"
              aria-haspopup="listbox"
              aria-labelledby="headlessui-label-[id-2] headlessui-listbox-button-[id-1]"
              class="flex w-full items-center gap-2 rounded-sm bg-white px-2.5 py-1.5 text-left text-sm font-semibold text-gray-900 shadow-xs ring-1 ring-inset ring-gray-300 cursor-pointer hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
              data-headlessui-state=""
              id="headlessui-listbox-button-[id-1]"
              type="button"
            >
              <span
                class="flex min-w-0 flex-1 items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  class="inline-flex size-4 shrink-0 items-center justify-center"
                >
                  <span
                    class="text-warning-600"
                  >
                    ◐
                  </span>
                </span>
                <span
                  class="truncate"
                >
                  Half-Open
                </span>
              </span>
              <svg
                aria-hidden="true"
                class="size-4 shrink-0 text-gray-400"
                data-slot="icon"
                fill="currentColor"
                viewBox="0 0 16 16"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  clip-rule="evenodd"
                  d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z"
                  fill-rule="evenodd"
                />
              </svg>
            </button>
          </div>
        </div>
        <div
          class="text-xs text-gray-500"
        >
          <div>
            Testing recovery
          </div>
          <div>
            Failure rate: 
            12.8%
          </div>
        </div>
      </div>
    `);
  });

  describe("with a status it does not know", () => {
    const breaker = (status: unknown, failureRate = 12.8) =>
      ({ status, failureRate }) as CircuitBreakerStatusProps["circuitBreaker"];

    /** The text of the grey badge, `?` included. */
    const greyBadge = () => screen.getByTestId("badge-default").textContent;

    it.each(["on fire", "toString", "constructor", "__proto__", "Open", " open\u00a0", "\u0085", "\u200b"])(
      "shows %j as received",
      (status) => {
        render(<CircuitBreakerStatus circuitBreaker={breaker(status)} />);

        expect(greyBadge()).toBe(`?${status}`);
        expect(screen.getByText("Failure rate: 12.8%")).toBeInTheDocument();
      },
    );

    it.each([undefined, null, ...BLANK_NAMES, 3, true, {}, ["open"]])("reads %j as Unknown", (status) => {
      render(<CircuitBreakerStatus circuitBreaker={breaker(status)} />);

      expect(greyBadge()).toBe("?Unknown");
    });

    it("shows the status in place of the rate in the compact badge, the ? hidden from screen readers", () => {
      const { container } = render(<CircuitBreakerStatus circuitBreaker={breaker("on fire")} compact />);

      expect(container).toHaveTextContent(/^\?on fire$/);
      expect(screen.getByText("?")).toHaveAttribute("aria-hidden", "true");
      expect(screen.getByText("on fire")).not.toHaveAttribute("aria-hidden");
    });

    it.each([
      ["compact", true],
      ["full", false],
    ])("opens the %s editable picker and reports the known state picked", async (_mode, compact) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <CircuitBreakerStatus circuitBreaker={breaker("on fire")} compact={compact} editable onChange={onChange} />,
      );
      const trigger = screen.getByRole("button", { name: /Circuit breaker state/ });
      expect(trigger).toHaveTextContent("?on fire");
      expect(trigger).not.toHaveTextContent("Select");

      await user.click(trigger);
      const options = await screen.findAllByRole("option");
      expect(options.filter((option) => option.getAttribute("aria-selected") === "true")).toHaveLength(0);
      await user.click(screen.getByRole("option", { name: "Closed" }));

      expect(onChange).toHaveBeenCalledExactlyOnceWith("closed");
    });

    it("keeps a long text whole in the page, cut by style, with a tooltip", () => {
      const long = "failing-over-to-the-secondary-region-since-last-tuesday";
      render(<CircuitBreakerStatus circuitBreaker={breaker(long)} />);

      expect(screen.getByText(long)).toHaveClass("truncate");
      expect(screen.getByTestId("badge-default")).toHaveAttribute("title", long);
      expect(screen.getByTestId("badge-default")).toHaveClass("max-w-48");
    });
  });
});

describe("CircuitBreakerStatus without a failure rate", () => {
  const breaker = (rest: Record<string, unknown>, status = "half-open") =>
    ({ status, ...rest }) as CircuitBreakerStatusProps["circuitBreaker"];

  const noRates: Array<[string, Record<string, unknown>]> = [
    ["missing", {}],
    ["undefined", { failureRate: undefined }],
    ["null", { failureRate: null }],
    ["NaN", { failureRate: Number.NaN }],
    ["Infinity", { failureRate: Number.POSITIVE_INFINITY }],
    ["-Infinity", { failureRate: Number.NEGATIVE_INFINITY }],
    ["an empty text", { failureRate: "" }],
    ["a blank text", { failureRate: "  " }],
    ["a numeric text", { failureRate: "12.5" }],
    ["another text", { failureRate: "n/a" }],
    ["true", { failureRate: true }],
    ["false", { failureRate: false }],
    ["an object", { failureRate: {} }],
    ["an empty array", { failureRate: [] }],
    ["an array of one number", { failureRate: [12.5] }],
  ];

  it.each(noRates)("names the state in the compact badge when the rate is %s", (_name, rest) => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={breaker(rest)} compact />);

    expect(container).toHaveTextContent(/^◐Half-Open$/);
    expect(screen.getByText("Half-Open")).not.toHaveClass("truncate");
  });

  it.each(noRates)("names the state in the editable picker when the rate is %s", (_name, rest) => {
    render(<CircuitBreakerStatus circuitBreaker={breaker(rest)} compact editable onChange={() => {}} />);

    const trigger = screen.getByRole("button", { name: /Circuit breaker state/ });
    expect(trigger).toHaveTextContent(/^◐Half-Open$/);
  });

  it.each(noRates)("has no failure rate line in the full badge when the rate is %s", (_name, rest) => {
    render(<CircuitBreakerStatus circuitBreaker={breaker(rest)} />);

    expect(screen.getByText("Testing recovery")).toBeInTheDocument();
    expect(screen.queryByText(/Failure rate/)).not.toBeInTheDocument();
  });

  it.each([
    [0, "0.0%"],
    [-0, "0.0%"],
    [12.5, "12.5%"],
    [100, "100.0%"],
  ])("shows the rate %s as %s", (failureRate, shown) => {
    const { unmount } = render(<CircuitBreakerStatus circuitBreaker={breaker({ failureRate })} compact />);
    expect(screen.getByText(shown)).toBeInTheDocument();
    expect(screen.queryByText("Half-Open")).not.toBeInTheDocument();
    unmount();

    render(<CircuitBreakerStatus circuitBreaker={breaker({ failureRate })} />);
    expect(screen.getByText(`Failure rate: ${shown}`)).toBeInTheDocument();
  });

  it("shows an unknown state's text only, in the compact badge", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={breaker({}, "on fire")} compact />);

    expect(container).toHaveTextContent(/^\?on fire$/);
    expect(screen.getByText("on fire")).toHaveClass("truncate");
  });

  it("shows an unknown state's text only, in the full badge", () => {
    const { container } = render(<CircuitBreakerStatus circuitBreaker={breaker({}, "on fire")} />);

    expect(container).toHaveTextContent(/^Circuit Breaker\?on fire$/);
  });
});
