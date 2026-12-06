import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { ErrorFallback } from "./ErrorFallback";
import { Bomb, SampleErrorBoundary } from "./ErrorFallback.samples";

const meta: Meta<typeof ErrorFallback> = {
  title: "Components/ErrorFallback",
  component: ErrorFallback,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
  args: {
    error: Object.assign(new TypeError("Cannot read properties of undefined (reading 'id')"), {
      stack:
        "TypeError: Cannot read properties of undefined (reading 'id')\n    at TransactionRow (TransactionRow.tsx:42:18)\n    at renderWithHooks (react-dom.development.js:15486:18)\n    at updateFunctionComponent (react-dom.development.js:19617:20)",
    }),
    resetErrorBoundary: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof ErrorFallback>;

export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: "Report" })).not.toBeInTheDocument();
    await expect(canvas.queryByLabelText("Error details")).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.resetErrorBoundary).toHaveBeenCalledOnce();
  },
};

export const WithReport: Story = {
  args: { onReport: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Report" }));
    await expect(args.onReport).toHaveBeenCalledWith(args.error);
  },
};

export const WithDetails: Story = {
  args: { showDetails: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText("Error details")).toHaveTextContent("TransactionRow.tsx:42:18");
  },
};

export const WithReportAndDetails: Story = {
  args: { showDetails: true, onReport: fn() },
};

export const CustomHome: Story = {
  args: { homeHref: "/overview" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/overview");
  },
};

/** The fallback of a boundary catching a child that throws, the way `react-error-boundary`'s `FallbackComponent` is used. */
export const InBoundary: Story = {
  render: () => (
    <SampleErrorBoundary FallbackComponent={ErrorFallback}>
      <Bomb />
    </SampleErrorBoundary>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
  },
};
