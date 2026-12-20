import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ButtonGroup, type ButtonGroupButtons } from "./ButtonGroup";

describe("ButtonGroup", () => {
  const mockSetCurrent = vi.fn();
  const defaultButtonProps: ButtonGroupButtons = [
    { key: "btn1", title: "Button 1" },
    { key: "btn2", title: "Button 2" },
    { key: "btn3", title: "Button 3" },
  ];

  beforeEach(() => {
    mockSetCurrent.mockClear();
  });

  it("renders a named radio group with the current option checked", () => {
    const { container } = render(
      <ButtonGroup buttonProps={defaultButtonProps} current="btn1" setCurrent={mockSetCurrent} label="Choice" />,
    );

    const wrapper = screen.getByRole("radiogroup", { name: "Choice" });
    expect(wrapper).toBeInTheDocument();
    expect(wrapper).toHaveClass("isolate", "inline-flex", "rounded-md", "shadow-xs");

    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName("Button 1");
    expect(screen.getByRole("radio", { name: "Button 2", checked: false })).toBeInTheDocument();

    // Snapshot test
    expect(container).toMatchSnapshot();
  });

  it("calls setCurrent with the correct key when a button is clicked", async () => {
    render(<ButtonGroup buttonProps={defaultButtonProps} current="btn1" setCurrent={mockSetCurrent} label="Choice" />);

    await userEvent.click(screen.getByRole("radio", { name: "Button 2" }));
    expect(mockSetCurrent).toHaveBeenCalledTimes(1);
    expect(mockSetCurrent).toHaveBeenCalledWith("btn2");
  });

  it("applies correct styles to the selected (current) button", () => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn2" // Button 2 is current
        setCurrent={mockSetCurrent}
        label="Choice"
      />,
    );

    const selectedButton = screen.getByText("Button 2");
    // From Button primary variant (via StyledButton's variant prop)
    expect(selectedButton).toHaveClass("text-white", "bg-primary-600");
    // From StyledButton's currentSpecificClasses (static hover, specific ring)
    expect(selectedButton).toHaveClass("hover:bg-primary-600", "ring-primary-700");
    expect(selectedButton).toHaveClass("ring-1", "ring-inset");
    // From StyledButton's baseStyling (padding, focus)
    expect(selectedButton).toHaveClass("px-3", "py-2", "focus:z-10");
  });

  it("applies correct styles to non-selected buttons", () => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn2" // Button 2 is current
        setCurrent={mockSetCurrent}
        label="Choice"
      />,
    );

    const nonSelectedButton1 = screen.getByText("Button 1");
    // From Button secondary variant
    expect(nonSelectedButton1).toHaveClass("bg-white", "text-gray-900", "hover:bg-gray-50");
    expect(nonSelectedButton1).toHaveClass("ring-gray-300");
    // From StyledButton's baseStyling (padding)
    expect(nonSelectedButton1).toHaveClass("px-3", "py-2");
  });

  it("applies correct positional styling for a group of three buttons", () => {
    render(<ButtonGroup buttonProps={defaultButtonProps} current="btn1" setCurrent={mockSetCurrent} label="Choice" />);

    const button1 = screen.getByText("Button 1");
    const button2 = screen.getByText("Button 2");
    const button3 = screen.getByText("Button 3");

    // First button
    expect(button1).toHaveClass("rounded-l-sm");
    expect(button1).not.toHaveClass("-ml-px"); // First button should not have negative margin

    // Middle button
    expect(button2).toHaveClass("-ml-px");
    expect(button2).toHaveClass("rounded-none"); // Explicitly rounded-none, not inheriting from Button
    expect(button2).not.toHaveClass("rounded-sm"); // Should not have Button's default rounded-sm
    expect(button2).not.toHaveClass("rounded-l-sm");
    expect(button2).not.toHaveClass("rounded-r-sm");

    // Last button
    expect(button3).toHaveClass("-ml-px", "rounded-r-sm");
  });

  it("applies correct positional styling for a single button", () => {
    const singleButtonProps: ButtonGroupButtons = [{ key: "single", title: "Single" }];
    render(<ButtonGroup buttonProps={singleButtonProps} current="single" setCurrent={mockSetCurrent} label="Choice" />);

    const singleButton = screen.getByText("Single");
    expect(singleButton).toHaveClass("rounded-none");
    expect(singleButton).toHaveClass("rounded-l-sm");
    expect(singleButton).toHaveClass("rounded-r-sm");
    expect(singleButton).not.toHaveClass("-ml-px");
  });

  it("merges custom className with wrapper span styles", () => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn1"
        setCurrent={mockSetCurrent}
        label="Choice"
        className="custom-group-class"
      />,
    );
    const wrapper = screen.getByRole("radiogroup");
    expect(wrapper).toHaveClass("shadow-xs", "custom-group-class");
  });

  it("names the group from aria-label when the label is blank", () => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn1"
        setCurrent={mockSetCurrent}
        label="  "
        aria-label="Fallback name"
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Fallback name" })).toBeInTheDocument();
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["a number", 42],
  ])("treats a %s label as blank and falls back to aria-label", (_case, label) => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn1"
        setCurrent={mockSetCurrent}
        // Untyped consumer code can pass anything.
        label={label as unknown as string}
        aria-label="Fallback name"
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Fallback name" })).toBeInTheDocument();
  });

  it("keeps a passed aria-labelledby when the label is blank", () => {
    render(
      <>
        <h2 id="group-title">Referenced name</h2>
        <ButtonGroup
          buttonProps={defaultButtonProps}
          current="btn1"
          setCurrent={mockSetCurrent}
          label=""
          aria-labelledby="group-title"
        />
      </>,
    );
    expect(screen.getByRole("radiogroup", { name: "Referenced name" })).toBeInTheDocument();
  });

  it("prefers the label over a passed aria-label", () => {
    render(
      <ButtonGroup
        buttonProps={defaultButtonProps}
        current="btn1"
        setCurrent={mockSetCurrent}
        label="Choice"
        aria-label="Ignored"
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Choice" })).toBeInTheDocument();
  });

  it("is one tab stop on the current option", async () => {
    render(
      <>
        <button type="button">Before</button>
        <ButtonGroup buttonProps={defaultButtonProps} current="btn2" setCurrent={mockSetCurrent} label="Choice" />
        <button type="button">After</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "Button 2" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("moves and selects with the arrow keys, wrapping around", async () => {
    render(<ButtonGroup buttonProps={defaultButtonProps} current="btn1" setCurrent={mockSetCurrent} label="Choice" />);
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "Button 1" })).toHaveFocus();

    await userEvent.keyboard("{ArrowRight}");
    expect(mockSetCurrent).toHaveBeenLastCalledWith("btn2");
    expect(screen.getByRole("radio", { name: "Button 2" })).toHaveFocus();

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(mockSetCurrent).toHaveBeenLastCalledWith("btn3");
    expect(screen.getByRole("radio", { name: "Button 3" })).toHaveFocus();
  });

  describe("inside a form", () => {
    const renderInForm = () => {
      const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
      render(
        <form onSubmit={onSubmit}>
          <ButtonGroup buttonProps={defaultButtonProps} current="btn1" setCurrent={mockSetCurrent} label="Choice" />
        </form>,
      );
      return onSubmit;
    };

    it("renders every option as a non-submitting button", () => {
      renderInForm();
      for (const radio of screen.getAllByRole("radio")) {
        expect(radio).toHaveAttribute("type", "button");
      }
    });

    it("submits nothing when an option is clicked", async () => {
      const onSubmit = renderInForm();
      await userEvent.click(screen.getByRole("radio", { name: "Button 2" }));
      expect(mockSetCurrent).toHaveBeenCalledWith("btn2");
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("submits nothing when an option is chosen with the arrows or Space", async () => {
      const onSubmit = renderInForm();
      await userEvent.tab();
      await userEvent.keyboard("{ArrowRight}{ArrowLeft}{ArrowDown}{ArrowUp}");
      await userEvent.keyboard(" ");
      expect(mockSetCurrent).toHaveBeenCalled();
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });
});
