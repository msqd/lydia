import { useFacetState } from "@msqd/lydia/Components/Facets";
import { tpdexScale } from "@msqd/lydia/Models/Tpdex";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent as simulatedUserEvent, waitFor } from "storybook/test";
import { PerformanceFacet } from "./PerformanceFacet";

const meta: Meta<typeof PerformanceFacet> = {
  title: "Elements/Facets/PerformanceFacet",
  component: PerformanceFacet,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

const defaultArgs = {
  name: "tpdex",
  title: "Performance Index",
  filters: {},
  onFiltersChange: fn(),
  defaultOpen: true,
};

export const Default: Story = {
  args: defaultArgs,
};

export const WithSelectedRange: Story = {
  args: {
    ...defaultArgs,
    filters: {
      tpdex: { min: 83, max: 96 }, // B to A+ range
    },
  },
};

export const WithThresholdBetweenMarks: Story = {
  args: {
    ...defaultArgs,
    filters: {
      tpdex: { min: 50 },
    },
  },
};

export const InteractiveExample: Story = {
  render: (args) => {
    const { filters, handleFilterChange } = useFacetState();

    return (
      <div className="w-80">
        <PerformanceFacet {...args} filters={filters} onFiltersChange={handleFilterChange} />
        <div className="mt-4 p-2 bg-gray-100 rounded text-sm">
          <strong>Current filters:</strong>
          <pre>{JSON.stringify(filters, null, 2)}</pre>
        </div>
      </div>
    );
  },
  args: defaultArgs,
};

/**
 * The real keyboard and mouse of the test browser: `userEvent` of `storybook/test` moves no range input. Outside the
 * story tests, where `vitest/browser` cannot be imported, there is none and the plays below stop.
 */
const browserInput = () =>
  import("vitest/browser").then(
    (browser) => browser.userEvent,
    () => undefined,
  );

const slidersOf = (canvasElement: HTMLElement) => {
  const [min, max] = canvasElement.querySelectorAll<HTMLInputElement>('input[type="range"]');
  if (!min || !max) throw new Error("No slider");
  return { min, max };
};

const positions = (canvasElement: HTMLElement) => {
  const { min, max } = slidersOf(canvasElement);
  return [Number(min.value) / 10, Number(max.value) / 10];
};

/** Drags whatever the pointer finds on the mark `from` to the mark `to`, as a user does: the browser picks the thumb. */
const drag = async (canvasElement: HTMLElement, from: number, to: number) => {
  const pointer = await browserInput();
  const slider = canvasElement.querySelector<HTMLElement>(".range-slider");
  if (!pointer || !slider) return;
  const track = slidersOf(canvasElement).min.getBoundingClientRect();
  const origin = slider.getBoundingClientRect();
  const thumb = 16;
  // Where the native thumb is: its centre stays half a thumb inside the track.
  const at = (mark: number) => ({
    x: track.left - origin.left + thumb / 2 + (mark / (tpdexScale.length - 1)) * (track.width - thumb),
    y: track.top - origin.top + track.height / 2,
  });
  await pointer.dragAndDrop(slider, slider, { sourcePosition: at(from), targetPosition: at(to) });
};

const press = async (slider: HTMLInputElement, key: string, times = 1) => {
  const keyboard = await browserInput();
  slider.focus();
  await keyboard?.keyboard(`{${key}>${times}/}`.replace(">1/", ""));
};

const reset = async (canvas: { queryByRole: (role: string, options: { name: RegExp }) => HTMLElement | null }) => {
  const link = canvas.queryByRole("button", { name: /reset/i });
  if (link) await simulatedUserEvent.click(link);
};

/** Each rating alone, then both thumbs moved apart again: with the pointer. */
export const SingleRatingWithPointer: Story = {
  ...InteractiveExample,
  play: async ({ canvasElement, canvas }) => {
    if (!(await browserInput())) return;
    const last = tpdexScale.length - 1;

    for (let mark = 0; mark <= last; mark++) {
      await reset(canvas);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, last]));
      if (mark < last) await drag(canvasElement, last, mark);
      if (mark > 0) await drag(canvasElement, 0, mark);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([mark, mark]));

      // Outwards, towards the end that has room: one thumb parts, which frees the other.
      if (mark === 0) {
        await drag(canvasElement, mark, 3);
        await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, 3]));
      } else {
        await drag(canvasElement, mark, 0);
        await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, mark]));
        if (mark < last) {
          await drag(canvasElement, mark, last);
          await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, last]));
        }
      }
    }
  },
};

/**
 * From each rating alone but the two ends, a drag to the right. A story of its own: with the one above, the drags would
 * pass the test timeout in CI.
 */
export const SingleRatingDraggedRight: Story = {
  ...InteractiveExample,
  play: async ({ canvasElement, canvas }) => {
    if (!(await browserInput())) return;
    const last = tpdexScale.length - 1;

    for (let mark = 1; mark < last; mark++) {
      await reset(canvas);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, last]));
      await drag(canvasElement, last, mark);
      await drag(canvasElement, 0, mark);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([mark, mark]));
      await drag(canvasElement, mark, last);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([mark, last]));
      // The thumb the pointer moved is the one the keyboard moves next.
      await expect(slidersOf(canvasElement).max).toHaveFocus();
    }
  },
};

/** Each rating alone, then both thumbs moved apart again: with the keyboard. */
export const SingleRatingWithKeyboard: Story = {
  ...InteractiveExample,
  play: async ({ canvasElement, canvas }) => {
    if (!(await browserInput())) return;
    const last = tpdexScale.length - 1;

    for (let mark = 0; mark <= last; mark++) {
      await reset(canvas);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, last]));
      const { min, max } = slidersOf(canvasElement);
      if (mark > 0) await press(min, "ArrowRight", mark);
      if (mark < last) await press(max, "ArrowLeft", last - mark);
      await waitFor(() => expect(positions(canvasElement)).toStrictEqual([mark, mark]));

      // Pushing a thumb against the other moves nothing.
      await press(min, "ArrowRight");
      await press(max, "ArrowLeft");
      await expect(positions(canvasElement)).toStrictEqual([mark, mark]);

      if (mark > 0) {
        await press(min, "ArrowLeft");
        await waitFor(() => expect(positions(canvasElement)).toStrictEqual([mark - 1, mark]));
        await press(max, mark < last ? "ArrowRight" : "ArrowLeft");
        await waitFor(() =>
          expect(positions(canvasElement)).toStrictEqual([mark - 1, mark < last ? mark + 1 : mark - 1]),
        );
      } else {
        await press(max, "End");
        await waitFor(() => expect(positions(canvasElement)).toStrictEqual([0, last]));
      }
    }
  },
};
