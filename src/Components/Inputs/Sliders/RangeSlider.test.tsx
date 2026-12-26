import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { RangeSlider } from "./RangeSlider";

// Helper function to query the input elements
const getInputs = () => {
  const inputs = screen.getAllByRole("slider");
  return {
    minInput: inputs[0]!,
    maxInput: inputs[1]!,
  };
};

// Helper function to get thumbs (visual controls)
const getControls = (container: HTMLElement) => {
  const controls = container.querySelectorAll(
    ".absolute.rounded-full.bg-primary-900.top-1\\/2.-translate-x-1\\/2.-translate-y-1\\/2.ring-1.ring-white",
  );
  return {
    minControl: controls[0] as HTMLElement,
    maxControl: controls[1] as HTMLElement,
  };
};

describe("RangeSlider", () => {
  it("renders with default props", () => {
    const { container } = render(<RangeSlider />);

    // Check existence of range inputs
    const { minInput, maxInput } = getInputs();
    expect(minInput).toBeInTheDocument();
    expect(maxInput).toBeInTheDocument();

    // Check if inputs have correct min, max and values
    expect(minInput).toHaveAttribute("min", "0");
    expect(minInput).toHaveAttribute("max", "10");
    expect(minInput).toHaveAttribute("value", "0");

    expect(maxInput).toHaveAttribute("min", "0");
    expect(maxInput).toHaveAttribute("max", "10");
    expect(maxInput).toHaveAttribute("value", "10");

    // Check if the controls are positioned correctly
    const { minControl, maxControl } = getControls(container);
    expect(minControl).toHaveStyle("left: 0%");
    expect(maxControl).toHaveStyle("left: 100%");

    // Verify rail element
    const rail = container.querySelector(
      ".absolute.w-full.top-1\\/2.-translate-y-1\\/2.h-\\[6px\\].rounded-\\[3px\\].bg-gray-200",
    );
    expect(rail).toBeInTheDocument();

    // Snapshot test
    expect(container).toMatchSnapshot();
  });

  it("renders with custom min, max and default values", () => {
    const { container } = render(<RangeSlider min={10} max={100} defaultValue={{ min: 25, max: 75 }} />);

    const { minInput, maxInput } = getInputs();

    // Check if inputs have correct custom min, max and values
    expect(minInput).toHaveAttribute("min", "10");
    expect(minInput).toHaveAttribute("max", "100");
    expect(minInput).toHaveAttribute("value", "25");

    expect(maxInput).toHaveAttribute("min", "10");
    expect(maxInput).toHaveAttribute("max", "100");
    expect(maxInput).toHaveAttribute("value", "75");

    // Check controls position based on percentage calculation
    const { minControl, maxControl } = getControls(container);
    expect(minControl).toHaveStyle("left: 16.666666666666664%"); // (25-10)/(100-10) * 100
    expect(maxControl).toHaveStyle("left: 72.22222222222221%"); // (75-10)/(100-10) * 100
  });

  it("renders with custom thumbSize", () => {
    const { container } = render(<RangeSlider thumbSize="24px" />);

    // Check if thumbSize is applied to wrapper (calc(24px + 1.6rem), which jsdom resolves) and controls
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper).toHaveStyle("height: 49.6px");

    const { minControl, maxControl } = getControls(container);
    expect(minControl).toHaveStyle("width: 24px");
    expect(minControl).toHaveStyle("height: 24px");
    expect(maxControl).toHaveStyle("width: 24px");
    expect(maxControl).toHaveStyle("height: 24px");

    // Snapshot test
    expect(container).toMatchSnapshot();
  });

  it("renders with marks", () => {
    const marks = [
      { value: 0, label: "0" },
      { value: 50, label: "50" },
      { value: 100, label: "100" },
    ];

    const { container } = render(<RangeSlider min={0} max={100} marks={marks} />);

    // Check if marks are rendered
    const markElements = container.querySelectorAll(
      ".absolute.top-1\\/2.-translate-x-1\\/2.-translate-y-1\\/2.rounded-full.bg-primary-200",
    );
    expect(markElements).toHaveLength(3);

    // Check if labels are rendered
    const labelElements = container.querySelectorAll(
      ".absolute.top-full.-translate-x-1\\/2.mt-\\[8px\\].text-\\[10px\\].font-medium.whitespace-nowrap.select-none",
    );
    expect(labelElements).toHaveLength(3);
    expect(labelElements[0]).toHaveTextContent("0");
    expect(labelElements[1]).toHaveTextContent("50");
    expect(labelElements[2]).toHaveTextContent("100");

    // Snapshot test
    expect(container).toMatchSnapshot();
  });

  it("calls onChange when inputs change", () => {
    const handleChange = vi.fn();
    render(<RangeSlider onChange={handleChange} />);

    const { minInput, maxInput } = getInputs();

    // Change min value
    fireEvent.change(minInput, { target: { value: "3" } });
    expect(handleChange).toHaveBeenCalledWith({ min: 3, max: 10 });

    // Change max value
    fireEvent.change(maxInput, { target: { value: "7" } });
    expect(handleChange).toHaveBeenCalledWith({ min: 3, max: 7 });
  });

  it("calls onPointerUp when pointer is released", () => {
    const handlePointerUp = vi.fn();
    render(<RangeSlider onPointerUp={handlePointerUp} />);

    const { minInput, maxInput } = getInputs();

    // Trigger pointer up on min input
    fireEvent.pointerUp(minInput);
    expect(handlePointerUp).toHaveBeenCalledWith({ min: 0, max: 10 });

    // Trigger pointer up on max input
    fireEvent.pointerUp(maxInput);
    expect(handlePointerUp).toHaveBeenCalledWith({ min: 0, max: 10 });
  });

  it("respects min/max constraints when setting values", () => {
    const handleChange = vi.fn();
    render(<RangeSlider min={0} max={100} step={10} defaultValue={{ min: 30, max: 70 }} onChange={handleChange} />);

    const { minInput, maxInput } = getInputs();

    // Clear previous calls
    handleChange.mockClear();

    // Try to set min value higher than max - step
    fireEvent.change(minInput, { target: { value: "80" } });
    // Value is capped at max - step
    expect(handleChange).toHaveBeenCalledWith({ min: 60, max: 70 });

    handleChange.mockClear();

    // Try to set max value lower than min + step
    fireEvent.change(maxInput, { target: { value: "20" } });
    // Value is capped at min + step
    expect(handleChange).toHaveBeenCalledWith({ min: 60, max: 70 });
  });

  describe("uncontrolled mode", () => {
    /** A caller that re-renders and passes a fresh `defaultValue` literal, the ordinary way to write it. */
    function Host({ min = 0, max = 100 }: { min?: number; max?: number }) {
      const [, setTick] = useState(0);
      return (
        <div>
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            rerender
          </button>
          <RangeSlider min={min} max={max} defaultValue={{ min: 10, max: 90 }} />
        </div>
      );
    }

    it("keeps a dragged value across an unrelated parent re-render", () => {
      const { container } = render(<Host />);
      const minInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;

      fireEvent.change(minInput, { target: { value: "40" } });
      expect(minInput.value).toBe("40");

      fireEvent.click(screen.getByRole("button", { name: "rerender" }));

      expect(minInput.value).toBe("40");
    });

    it("ignores a later change to defaultValue, as an uncontrolled input does", () => {
      const { container, rerender } = render(<RangeSlider min={0} max={100} defaultValue={{ min: 10, max: 90 }} />);
      const minInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;

      fireEvent.change(minInput, { target: { value: "40" } });
      rerender(<RangeSlider min={0} max={100} defaultValue={{ min: 25, max: 75 }} />);

      expect(minInput.value).toBe("40");
    });
  });

  describe("controlled mode", () => {
    it("follows the value prop", () => {
      const { container, rerender } = render(<RangeSlider min={0} max={100} value={{ min: 20, max: 80 }} />);
      const minInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;
      expect(minInput.value).toBe("20");

      rerender(<RangeSlider min={0} max={100} value={{ min: 35, max: 80 }} />);

      expect(minInput.value).toBe("35");
    });

    it("does not move on its own when the parent re-renders", () => {
      const { container } = render(<RangeSlider min={0} max={100} value={{ min: 20, max: 80 }} />);
      const minInput = container.querySelector<HTMLInputElement>('input[type="range"]')!;

      fireEvent.change(minInput, { target: { value: "40" } });

      expect(minInput.value).toBe("20");
    });
  });

  it("clamps the rendered value when min and max change at runtime", () => {
    const { container, rerender } = render(<RangeSlider min={0} max={100} defaultValue={{ min: 10, max: 90 }} />);
    const [minInput, maxInput] = Array.from(container.querySelectorAll('input[type="range"]')) as HTMLInputElement[];

    rerender(<RangeSlider min={30} max={60} defaultValue={{ min: 10, max: 90 }} />);

    expect(Number(minInput?.value)).toBeGreaterThanOrEqual(30);
    expect(Number(maxInput?.value)).toBeLessThanOrEqual(60);
  });

  describe("allowSameValue", () => {
    it.each([
      ["minimum", "80"],
      ["maximum", "20"],
    ])("lets the %s thumb reach the other one, and no further", (thumb, value) => {
      const handleChange = vi.fn();
      render(
        <RangeSlider allowSameValue max={100} step={10} defaultValue={{ min: 30, max: 70 }} onChange={handleChange} />,
      );

      fireEvent.change(screen.getByRole("slider", { name: new RegExp(thumb, "i") }), { target: { value } });

      const met = thumb === "minimum" ? 70 : 30;
      expect(handleChange).toHaveBeenCalledWith({ min: met, max: met });
      const { minInput, maxInput } = getInputs();
      expect([minInput, maxInput].map((input) => (input as HTMLInputElement).value)).toStrictEqual([
        `${met}`,
        `${met}`,
      ]);
    });

    it("keeps the option off the DOM", () => {
      const { container } = render(<RangeSlider allowSameValue />);

      expect(container.firstChild).not.toHaveAttribute("allowsamevalue");
    });
  });

  /*
   * A press that starts on met thumbs: the browser gives it to the input on top and keeps it there, so that input
   * reports every position of the drag, on both sides of the meeting value.
   */
  describe("a drag from met thumbs", () => {
    const slider = (name: "Minimum" | "Maximum") => screen.getByRole<HTMLInputElement>("slider", { name });
    // The drawn thumbs: during the press, the pressed input holds the pointer's value instead of its bound.
    const shown = () =>
      ["min", "max"].map(
        (thumb) =>
          (Number.parseFloat(document.querySelector<HTMLElement>(`[data-thumb="${thumb}"]`)!.style.left) * 80) / 100,
      );
    const values = () => [slider("Minimum").value, slider("Maximum").value].map(Number);
    const move = (input: HTMLElement, value: number) => fireEvent.change(input, { target: { value: String(value) } });
    const met = (at: number) => ({ allowSameValue: true, max: 80, step: 10, defaultValue: { min: at, max: at } });
    /** The press is forgotten in the task after the release. */
    const settle = () => act(() => new Promise((resolve) => setTimeout(resolve)));
    const marks = [0, 10, 20, 30, 40, 50, 60, 70, 80];
    // The maximum input is on top at the left end only.
    const taken = (at: number) => slider(at === 0 ? "Maximum" : "Minimum");

    it.each(
      marks.flatMap((at) =>
        [at - 30, at - 10, at + 10, at + 30].filter((to) => marks.includes(to)).map((to) => [at, to]),
      ),
    )("moves, from %i to %i, the thumb on that side", async (at, to) => {
      const onChange = vi.fn();
      const onPointerUp = vi.fn();
      render(<RangeSlider {...met(at)} onChange={onChange} onPointerUp={onPointerUp} />);
      const input = taken(at);
      const range = { min: Math.min(at, to), max: Math.max(at, to) };

      fireEvent.pointerDown(input);
      move(input, to);
      fireEvent.pointerUp(input);
      await settle();

      expect(onChange.mock.calls).toStrictEqual([[range]]);
      expect(onPointerUp.mock.calls).toStrictEqual([[range]]);
      expect(shown()).toStrictEqual([range.min, range.max]);
      // Released, each input holds its bound again.
      expect(values()).toStrictEqual([range.min, range.max]);
    });

    it.each([
      ["right then back left", [60, 40, 20]],
      ["left then back right", [20, 40, 60]],
    ])("follows one press going %s past the meeting value", (_, path) => {
      const onChange = vi.fn();
      render(<RangeSlider {...met(40)} onChange={onChange} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      for (const to of path) {
        move(input, to);
        expect(shown()).toStrictEqual([Math.min(40, to), Math.max(40, to)]);
      }

      expect(onChange.mock.calls).toStrictEqual(path.map((to) => [{ min: Math.min(40, to), max: Math.max(40, to) }]));
    });

    it("changes nothing on a press that does not move", () => {
      const onChange = vi.fn();
      const onPointerUp = vi.fn();
      render(<RangeSlider {...met(40)} onChange={onChange} onPointerUp={onPointerUp} />);

      fireEvent.pointerDown(taken(40));
      fireEvent.pointerUp(taken(40));

      expect(onChange).not.toHaveBeenCalled();
      expect(onPointerUp.mock.calls).toStrictEqual([[{ min: 40, max: 40 }]]);
    });

    it("parts thumbs met between two steps of the track", () => {
      const onChange = vi.fn();
      render(<RangeSlider allowSameValue max={80} value={{ min: 25, max: 25 }} onChange={onChange} />);
      const input = taken(25);

      fireEvent.pointerDown(input);
      move(input, 45);

      expect(onChange.mock.calls).toStrictEqual([[{ min: 25, max: 45 }]]);
    });

    it("proposes the range to a parent that refuses it", () => {
      const onChange = vi.fn();
      render(<RangeSlider allowSameValue max={80} step={10} value={{ min: 40, max: 40 }} onChange={onChange} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      move(input, 60);
      expect(shown()).toStrictEqual([40, 40]);
      move(input, 20);

      expect(onChange.mock.calls).toStrictEqual([[{ min: 40, max: 60 }], [{ min: 20, max: 40 }]]);
      expect(shown()).toStrictEqual([40, 40]);
    });

    it("keeps the meeting value of the press for a parent that answers late", () => {
      const onChange = vi.fn();
      const props = { allowSameValue: true, max: 80, step: 10, onChange };
      const { rerender } = render(<RangeSlider {...props} value={{ min: 40, max: 40 }} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      move(input, 60);
      // Back on the meeting value before the parent has answered: it still has to hear it.
      move(input, 40);
      rerender(<RangeSlider {...props} value={{ min: 40, max: 60 }} />);
      move(input, 20);

      expect(onChange.mock.calls).toStrictEqual([
        [{ min: 40, max: 60 }],
        [{ min: 40, max: 40 }],
        [{ min: 20, max: 40 }],
      ]);
    });

    it.each([
      ["released", (input: HTMLElement) => fireEvent.pointerUp(input)],
      ["cancelled", (input: HTMLElement) => fireEvent.pointerCancel(input)],
      ["released elsewhere", () => fireEvent.pointerUp(document.body)],
      ["found released by a later move", () => fireEvent.pointerMove(document.body, { buttons: 0 })],
    ])("stops a thumb at the other one again once the press is %s", async (_, end) => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      end(input);
      await settle();
      move(input, 60);

      expect(shown()).toStrictEqual([40, 40]);
    });

    it.each([
      ["another button is released", () => fireEvent.pointerUp(document.body, { buttons: 1 })],
      ["another finger is lifted", () => fireEvent.pointerUp(document.body, { pointerId: 2 })],
      ["the pointer moves", () => fireEvent.pointerMove(document.body, { buttons: 1 })],
    ])("goes on with the press when %s", async (_, during) => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      move(input, 60);
      during();
      await settle();
      move(input, 70);

      expect(shown()).toStrictEqual([40, 70]);
    });

    it.each([
      ["Shift", 60, 70, [40, 70]],
      ["Shift", 20, 10, [10, 40]],
      ["ArrowRight", 60, 70, [40, 70]],
      ["ArrowLeft", 20, 10, [10, 40]],
    ])("keeps the other bound when %s is pressed during the drag to %i", (key, to, next, expected) => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      move(input, to);
      fireEvent.keyDown(input, { key });
      move(input, next);

      expect(shown()).toStrictEqual(expected);
    });

    it.each([
      ["middle", 1],
      ["right", 2],
    ])("takes no drag from a press of the %s button", (_, button) => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input, { button });
      move(input, 60);

      expect(shown()).toStrictEqual([40, 40]);
    });

    it.each([
      ["lowers `max` under the meeting value", { max: 30 }, 0, { min: 0, max: 30 }],
      ["raises `min` over it", { min: 50 }, 60, { min: 50, max: 50 }],
      ["moves both bounds", { value: { min: 10, max: 20 } }, 70, { min: 20, max: 20 }],
      ["takes `allowSameValue` away", { allowSameValue: false }, 60, { min: 30, max: 40 }],
    ])("starts from the parent's range once it %s during the press", (_, change, to, expected) => {
      const onChange = vi.fn();
      const props = { allowSameValue: true, max: 80, step: 10, value: { min: 40, max: 40 }, onChange };
      const { rerender } = render(<RangeSlider {...props} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      rerender(<RangeSlider {...props} {...change} />);
      move(input, to);

      expect(onChange.mock.calls).toStrictEqual([[expected]]);
    });

    it("does not take the press up again when the parent comes back to the meeting value", () => {
      const onChange = vi.fn();
      const props = { allowSameValue: true, max: 80, step: 10, onChange };
      const { rerender } = render(<RangeSlider {...props} value={{ min: 40, max: 40 }} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      rerender(<RangeSlider {...props} value={{ min: 10, max: 20 }} />);
      rerender(<RangeSlider {...props} value={{ min: 20, max: 40 }} />);
      move(input, 60);

      expect(onChange.mock.calls).toStrictEqual([[{ min: 40, max: 40 }]]);
    });

    it("comes back to the left end within one press", () => {
      const onChange = vi.fn();
      render(<RangeSlider {...met(0)} onChange={onChange} />);
      const input = taken(0);

      fireEvent.pointerDown(input);
      move(input, 20);
      move(input, 0);

      expect(onChange.mock.calls).toStrictEqual([[{ min: 0, max: 20 }], [{ min: 0, max: 0 }]]);
    });

    // Firefox sets the pointer's value once more once the release is under way, after `pointerup`.
    it.each([60, 20])("takes a last report of %i after the release for no new move", async (to) => {
      const onChange = vi.fn();
      render(<RangeSlider {...met(40)} onChange={onChange} />);
      const input = taken(40);
      const range = { min: Math.min(40, to), max: Math.max(40, to) };

      fireEvent.pointerDown(input);
      move(input, to);
      fireEvent.pointerUp(input);
      move(input, to);
      await settle();

      expect(onChange.mock.calls).toStrictEqual([[range]]);
      expect(shown()).toStrictEqual([range.min, range.max]);
    });

    it("keeps a new press that starts before the last one is forgotten", async () => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      fireEvent.pointerUp(input);
      fireEvent.pointerDown(input);
      await settle();
      move(input, 60);

      expect(shown()).toStrictEqual([40, 60]);
    });

    it("leaves a press on parted thumbs to stop at the other one", () => {
      render(<RangeSlider allowSameValue max={80} step={10} defaultValue={{ min: 20, max: 40 }} />);

      fireEvent.pointerDown(slider("Minimum"));
      move(slider("Minimum"), 60);

      expect(shown()).toStrictEqual([40, 40]);
    });

    it("changes nothing without allowSameValue, on a range too narrow to part", () => {
      const onChange = vi.fn();
      render(<RangeSlider max={80} step={10} value={{ min: 40, max: 40 }} onChange={onChange} />);

      fireEvent.pointerDown(slider("Minimum"));
      move(slider("Minimum"), 60);

      // As today: the minimum thumb is held one step below the maximum one.
      expect(onChange.mock.calls).toStrictEqual([[{ min: 30, max: 40 }]]);
    });

    it.each([
      [60, "Maximum"],
      [20, "Minimum"],
    ] as const)("gives the focus to the thumb dragged to %i, on release", (to, name) => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      input.focus();
      fireEvent.pointerDown(input);
      move(input, to);
      expect(input).toHaveFocus();
      fireEvent.pointerUp(input);

      expect(slider(name)).toHaveFocus();
    });

    it("takes the focus from nowhere else", () => {
      render(<RangeSlider {...met(40)} />);
      const input = taken(40);

      fireEvent.pointerDown(input);
      move(input, 60);
      fireEvent.pointerUp(input);

      expect(document.body).toHaveFocus();
    });
  });

  /**
   * Two thumbs, two inputs, and a screen reader has to be able to tell them
   * apart: unnamed, each was announced as "slider" alone (axe `label`).
   */
  describe("names", () => {
    it("calls its two thumbs the minimum and the maximum", () => {
      render(<RangeSlider min={0} max={100} />);

      expect(screen.getByRole("slider", { name: "Minimum" })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: "Maximum" })).toBeInTheDocument();
    });

    it("says what is being bounded, when told", () => {
      render(<RangeSlider min={0} max={100} label="Response time" />);

      expect(screen.getByRole("slider", { name: "Response time, minimum" })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: "Response time, maximum" })).toBeInTheDocument();
    });
  });
});
