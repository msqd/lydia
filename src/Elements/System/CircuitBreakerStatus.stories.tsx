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
