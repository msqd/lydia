import type { Meta, StoryObj } from "@storybook/react-vite";

/**
 * A story with a violation on purpose, listed in `a11y-known.ts`. `main.ts`
 * loads it in the story tests only, never in the published Storybook.
 */
const meta = {
  title: "Testing/Known accessibility violation",
} satisfies Meta;

export default meta;

export const UnnamedButton: StoryObj<typeof meta> = {
  render: () => <button type="button" />,
};
