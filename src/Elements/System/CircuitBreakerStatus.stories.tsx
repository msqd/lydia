import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { CircuitBreakerStatus } from "./CircuitBreakerStatus";

const meta: Meta<typeof CircuitBreakerStatus> = {
  title: "Elements/System/CircuitBreakerStatus",
  component: CircuitBreakerStatus,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof CircuitBreakerStatus>;

export const Closed: Story = {
  args: {
    circuitBreaker: {
      status: "closed",
      failureRate: 2.1,
    },
  },
};

export const Open: Story = {
  args: {
    circuitBreaker: {
      status: "open",
      failureRate: 45.2,
    },
  },
};

export const HalfOpen: Story = {
  args: {
    circuitBreaker: {
      status: "half-open",
      failureRate: 12.8,
    },
  },
};

export const CompactClosed: Story = {
  args: {
    circuitBreaker: {
      status: "closed",
      failureRate: 2.1,
    },
    compact: true,
  },
};

export const CompactOpen: Story = {
  args: {
    circuitBreaker: {
      status: "open",
      failureRate: 45.2,
    },
    compact: true,
  },
};

export const EditableClosed: Story = {
  args: {
    circuitBreaker: {
      status: "closed",
      failureRate: 2.1,
    },
    editable: true,
    onChange: (status) => {
      console.log("Circuit breaker status changed to:", status);
    },
  },
};

export const EditableCompact: Story = {
  args: {
    circuitBreaker: {
      status: "closed",
      failureRate: 2.1,
    },
    compact: true,
    editable: true,
    onChange: (status) => {
      console.log("Circuit breaker status changed to:", status);
    },
  },
};

const openPicker: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: /Circuit breaker state/ }));
  await expect(await screen.findByRole("option", { name: "Closed" })).toHaveAttribute("aria-selected", "true");
};

/** The list stays open for the accessibility run. */
export const EditableOpen: Story = { ...EditableClosed, play: openPicker };

export const EditableCompactOpen: Story = { ...EditableCompact, play: openPicker };

/** The map's compact picker opens with Enter once the mouse has used it. */
export const EditableCompactEnterAfterMouse: Story = {
  ...EditableCompact,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /Circuit breaker state/ });
    await userEvent.click(trigger);
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(await screen.findByRole("option", { name: "Closed" })).toHaveAttribute("aria-selected", "true");
  },
};

type Breaker = NonNullable<Story["args"]>["circuitBreaker"];

/** A state the component does not know, as a backend that adds one sends it. */
const onFire = { status: "on fire", failureRate: 12.8 } as unknown as Breaker;

export const Unknown: Story = { args: { circuitBreaker: onFire } };

export const UnknownCompact: Story = { args: { circuitBreaker: onFire, compact: true } };

/** The trigger shows the state's text in place of the placeholder, and no known state is chosen in its list. */
const openUnknownPicker: Story["play"] = async ({ canvasElement }) => {
  const trigger = within(canvasElement).getByRole("button", { name: /Circuit breaker state/ });
  await expect(trigger).toHaveTextContent("?on fire");
  await userEvent.click(trigger);
  const options = await screen.findAllByRole("option");
  await expect(options.map((option) => option.getAttribute("aria-selected"))).toEqual(["false", "false", "false"]);
};

export const UnknownEditableOpen: Story = {
  args: { circuitBreaker: onFire, editable: true, onChange: () => {} },
  play: openUnknownPicker,
};

export const UnknownEditableCompactOpen: Story = {
  args: { circuitBreaker: onFire, compact: true, editable: true, onChange: () => {} },
  play: openUnknownPicker,
};

const longStatus = "failing-over-to-the-secondary-region" as const;

/** A long text is cut: the compact picker stays to the 100 px the map gives it, give or take one. */
export const UnknownLongText: Story = {
  args: {
    circuitBreaker: { status: longStatus, failureRate: 12.8 } as unknown as Breaker,
    compact: true,
    editable: true,
    onChange: () => {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: /Circuit breaker state/ });
    await expect(trigger.getBoundingClientRect().width).toBeLessThanOrEqual(101);
    const text = canvas.getByText(longStatus);
    await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
  },
};

/** A backend that gives the state without a failure rate. */
export const NoRate: Story = { args: { circuitBreaker: { status: "open" } } };

/** The compact badge names the state in place of the rate. */
export const NoRateCompact: Story = { args: { circuitBreaker: { status: "half-open" }, compact: true } };

/** The longest name is whole, on one line: the picker grows past the 100 px the map lays it out with. */
export const NoRateEditableCompact: Story = {
  args: { circuitBreaker: { status: "half-open" }, compact: true, editable: true, onChange: () => {} },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByText("Half-Open");
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    await expect(name.getClientRects()).toHaveLength(1);
    const trigger = canvas.getByRole("button", { name: /Circuit breaker state/ });
    await expect(trigger.getBoundingClientRect().height).toBeLessThanOrEqual(24);
  },
};
