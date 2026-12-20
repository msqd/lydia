import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Select, type SelectOption } from "./Select";

const options: SelectOption[] = [
  { value: "closed", label: "Closed", icon: <span data-testid="icon-closed">●</span> },
  { value: "half-open", label: "Half-Open" },
  { value: "open", label: "Open" },
];

const trigger = () => screen.getByRole("button", { name: /State/ });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Select", () => {
  describe("listbox pattern", () => {
    it("carries aria-haspopup and aria-expanded on the trigger", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="open" onChange={vi.fn()} />);

      expect(trigger()).toHaveAttribute("aria-haspopup", "listbox");
      expect(trigger()).toHaveAttribute("aria-expanded", "false");

      await user.click(trigger());

      expect(trigger()).toHaveAttribute("aria-expanded", "true");
    });

    it("marks the current option with aria-selected", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="half-open" onChange={vi.fn()} />);

      await user.click(trigger());

      const items = await screen.findAllByRole("option");
      expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
      expect(await screen.findByRole("listbox")).toHaveAttribute("aria-labelledby", trigger().id);
    });

    it("moves with ArrowDown and ArrowUp, and picks with Enter", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.tab();
      await user.keyboard("{ArrowDown}");
      expect(await screen.findByRole("option", { name: "Closed" })).toHaveAttribute("data-focus");

      await user.keyboard("{ArrowDown}");
      expect(await screen.findByRole("option", { name: "Half-Open" })).toHaveAttribute("data-focus");

      await user.keyboard("{ArrowDown}{ArrowUp}");
      expect(await screen.findByRole("option", { name: "Half-Open" })).toHaveAttribute("data-focus");

      await user.keyboard("{Enter}");
      expect(onChange).toHaveBeenCalledWith("half-open");
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("jumps to the last and first options with End and Home", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="half-open" onChange={vi.fn()} />);

      await user.tab();
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{End}");
      expect(await screen.findByRole("option", { name: "Open" })).toHaveAttribute("data-focus");

      await user.keyboard("{Home}");
      expect(await screen.findByRole("option", { name: "Closed" })).toHaveAttribute("data-focus");
    });

    it("opens with Space and picks with Space", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.tab();
      await user.keyboard(" ");
      expect(await screen.findByRole("listbox")).toBeInTheDocument();

      await user.keyboard("{ArrowDown}");
      await user.keyboard(" ");
      expect(onChange).toHaveBeenCalledWith("half-open");
    });

    it("closes with Escape and returns the focus to the trigger", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.click(trigger());
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(trigger()).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("opens the closed trigger with Enter, without changing the value", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.tab();
      await user.keyboard("{Enter}");

      expect(await screen.findByRole("listbox")).toBeInTheDocument();
      expect(trigger()).toHaveAttribute("aria-expanded", "true");
      expect(onChange).not.toHaveBeenCalled();
    });

    it("opens the closed trigger with Enter after a mouse pick, without submitting its form", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
      render(
        <form onSubmit={onSubmit}>
          <Select label="State" options={options} value="closed" onChange={() => {}} />
          <button type="submit">Send</button>
        </form>,
      );

      await user.click(trigger());
      await user.click(await screen.findByRole("option", { name: "Open" }));
      expect(trigger()).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(await screen.findByRole("listbox")).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("opens the closed trigger with ArrowUp", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.tab();
      await user.keyboard("{ArrowUp}");

      expect(await screen.findByRole("listbox")).toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("picks an option with a click", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Select label="State" options={options} value="closed" onChange={onChange} />);

      await user.click(trigger());
      await user.click(await screen.findByRole("option", { name: "Open" }));

      expect(onChange).toHaveBeenCalledWith("open");
    });
  });

  describe("icons", () => {
    it("shows the icon of the chosen option in the trigger, hidden from assistive technology", () => {
      render(<Select label="State" options={options} value="closed" onChange={vi.fn()} />);

      expect(trigger()).toContainElement(screen.getByTestId("icon-closed"));
      expect(screen.getByTestId("icon-closed").parentElement).toHaveAttribute("aria-hidden", "true");
      expect(trigger()).toHaveTextContent("Closed");
    });

    it("names an option by its label alone, and aligns options without icon", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="half-open" onChange={vi.fn()} />);

      await user.click(trigger());

      expect(await screen.findByRole("option", { name: "Closed" })).toBeInTheDocument();
      expect(await screen.findByRole("option", { name: "Half-Open" })).toBeInTheDocument();
    });
  });

  describe("icon slot", () => {
    it("reserves the slot of an option without icon when another option has one, in the list and the trigger", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="half-open" onChange={vi.fn()} />);

      expect(trigger().querySelectorAll("[aria-hidden='true']:not(svg)")).toHaveLength(1);

      await user.click(trigger());

      for (const name of ["Closed", "Half-Open", "Open"]) {
        const item = await screen.findByRole("option", { name });
        expect(item.querySelectorAll("[aria-hidden='true']")).toHaveLength(1);
        expect(item.firstElementChild).toHaveAttribute("aria-hidden", "true");
      }
    });

    it("reserves no slot when no option has an icon", async () => {
      const user = userEvent.setup();
      const plain = options.map(({ value, label }) => ({ value, label }));
      render(<Select label="State" options={plain} value="open" onChange={vi.fn()} />);

      expect(trigger().querySelectorAll("[aria-hidden='true']:not(svg)")).toHaveLength(0);

      await user.click(trigger());

      expect((await screen.findByRole("listbox")).querySelectorAll("[aria-hidden='true']")).toHaveLength(0);
    });
  });

  describe("portal", () => {
    it.each([
      ["overflow-hidden", "overflow-hidden"],
      ["overflow-x-auto", "overflow-x-auto"],
    ])("renders the list outside a %s parent, anchored to the trigger", async (_name, overflow) => {
      const user = userEvent.setup();
      render(
        <div data-testid="box" className={overflow}>
          <Select label="State" options={options} value="closed" onChange={vi.fn()} />
        </div>,
      );

      await user.click(trigger());
      const list = await screen.findByRole("listbox");

      expect(screen.getByTestId("box")).not.toContainElement(list);
      expect(document.body).toContainElement(list);
      expect(list).toHaveAttribute("aria-labelledby", trigger().id);
      expect(trigger()).toHaveAttribute("aria-expanded", "true");
    });

    it("keeps the options reachable by keyboard from a portalled list", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <div className="overflow-hidden">
          <Select label="State" options={options} value="closed" onChange={onChange} />
        </div>,
      );

      await user.tab();
      await user.keyboard("{Enter}");
      await screen.findByRole("listbox");
      await user.keyboard("{ArrowDown}{Enter}");

      expect(onChange).toHaveBeenCalledWith("half-open");
    });
  });

  describe("absent or invalid consumer values", () => {
    it.each([
      ["empty", []],
      ["missing", undefined],
    ])("disables the trigger and reads 'No options' when options are %s", (_name, value) => {
      render(<Select label="State" options={value as unknown as SelectOption[]} value="open" onChange={vi.fn()} />);

      expect(trigger()).toBeDisabled();
      expect(trigger()).toHaveTextContent("No options");
    });

    it.each([
      ["missing", undefined],
      ["null", null],
      ["not among the options", "nope"],
    ])("shows the placeholder, with nothing selected, when value is %s", async (_name, value) => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value={value} onChange={vi.fn()} placeholder="Pick one" />);

      expect(trigger()).toHaveTextContent("Pick one");

      await user.click(trigger());

      for (const item of await screen.findAllByRole("option")) {
        expect(item).toHaveAttribute("aria-selected", "false");
      }
    });

    it("warns once in development about equal values and keeps the first", async () => {
      const user = userEvent.setup();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      render(
        <Select
          label="State"
          options={[
            { value: "a", label: "First" },
            { value: "a", label: "Second" },
          ]}
          value="a"
          onChange={vi.fn()}
        />,
      );

      expect(warn).toHaveBeenCalledTimes(1);
      expect(trigger()).toHaveTextContent("First");

      await user.click(trigger());

      expect(await screen.findAllByRole("option")).toHaveLength(1);
    });

    it("does not warn without equal values", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      render(<Select label="State" options={options} value="open" onChange={vi.fn()} />);

      expect(warn).not.toHaveBeenCalled();
    });

    it("names the select by aria-label when the label is blank", () => {
      render(<Select label="  " aria-label="Breaker state" options={options} value="open" onChange={vi.fn()} />);

      expect(screen.getByRole("button", { name: /Breaker state/ })).toBeInTheDocument();
    });

    it("is read-only when onChange is missing", async () => {
      const user = userEvent.setup();
      render(<Select label="State" options={options} value="open" />);

      expect(trigger()).toBeDisabled();
      await user.click(trigger());

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
  });
});

describe("Select trigger customisation", () => {
  it("renderValue replaces the trigger's content with the chosen option, or null", () => {
    const renderValue = vi.fn((selected: SelectOption | null) => <b>{selected?.label ?? "none"}</b>);
    const { rerender } = render(
      <Select label="State" options={options} value="open" onChange={vi.fn()} renderValue={renderValue} />,
    );
    expect(trigger()).toHaveTextContent("Open");

    rerender(<Select label="State" options={options} value={null} onChange={vi.fn()} renderValue={renderValue} />);
    expect(trigger()).toHaveTextContent("none");
  });

  it("triggerClassName overrides the trigger's classes", () => {
    render(<Select label="State" options={options} value="open" onChange={vi.fn()} triggerClassName="w-auto px-1" />);

    expect(trigger()).toHaveClass("w-auto", "px-1");
    expect(trigger()).not.toHaveClass("w-full", "px-2.5");
  });
});

describe("Select with other controls on the page", () => {
  it("leaves them reachable while the list is open: the page is not made inert", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">neighbour</button>
        <Select label="State" options={options} value="open" onChange={vi.fn()} />
      </>,
    );

    await user.click(trigger());
    await screen.findByRole("listbox");

    expect(screen.getByRole("button", { name: "neighbour" })).toBeInTheDocument();
    expect(screen.getByText("neighbour").closest("[aria-hidden], [inert]")).toBeNull();
  });
});
