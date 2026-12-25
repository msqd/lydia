import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps, FormEvent } from "react";
import { useState } from "react";
import { expect, fn, userEvent } from "storybook/test";
import { ButtonGroup, type ButtonGroupButtons } from "./ButtonGroup";

const defaultButtons: ButtonGroupButtons = [
  { key: "profile", title: "Profile" },
  { key: "settings", title: "Settings" },
  { key: "messages", title: "Messages" },
];

const meta = {
  title: "Components/Buttons/ButtonGroup",
  component: ButtonGroup,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  argTypes: {
    buttonProps: {
      control: "object",
      description: "Array of button configurations, each with a `key` and `title`.",
    },
    current: {
      control: "text",
      description: "The key of the currently selected button.",
    },
    label: {
      control: "text",
      description:
        "Names the group for assistive technology. Required by the type. A blank label falls back to the `aria-label` passed through.",
    },
    setCurrent: {
      action: "setCurrent",
      description: "Callback function invoked when a button is clicked. Passes the key of the clicked button.",
    },
  },
  args: {
    buttonProps: defaultButtons,
    current: defaultButtons[0]!.key,
    label: "Section",
    setCurrent: fn(), // Default mock for setCurrent action
  },
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

// Helper for render function to keep stories DRY
const InteractiveButtonGroup = (args: ComponentProps<typeof ButtonGroup>) => {
  const [currentUI, setCurrentUI] = useState(args.current);
  return (
    <ButtonGroup
      {...args}
      current={currentUI}
      setCurrent={(newKey) => {
        setCurrentUI(newKey);
        if (args.setCurrent) {
          args.setCurrent(newKey); // Call the Storybook action mock
        }
      }}
    />
  );
};

export const Default: Story = {
  // Args are inherited from meta.args by default
  // If we need to override, we can do it here, e.g.:
  // args: {
  //   current: defaultButtons[1].key,
  // },
  render: InteractiveButtonGroup,
  play: async ({ canvas, args }) => {
    const group = canvas.getByRole("radiogroup", { name: "Section" });
    await expect(group).toBeInTheDocument();
    await expect(canvas.getByRole("radio", { checked: true })).toHaveAccessibleName("Profile");

    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await expect(args.setCurrent).toHaveBeenLastCalledWith("settings");
    await expect(canvas.getByRole("radio", { checked: true })).toHaveAccessibleName("Settings");
  },
};

export const AnotherSelected: Story = {
  args: {
    current: defaultButtons[1]!.key, // Override the current selection
  },
  render: InteractiveButtonGroup,
};

export const SingleButton: Story = {
  args: {
    buttonProps: [{ key: "home", title: "Home" }],
    current: "home",
  },
  render: InteractiveButtonGroup,
};

export const MoreButtons: Story = {
  args: {
    buttonProps: [
      { key: "one", title: "Option 1" },
      { key: "two", title: "Option 2" },
      { key: "three", title: "Option 3" },
      { key: "four", title: "Option 4" },
      { key: "five", title: "Option 5" },
    ],
    current: "three",
  },
  render: InteractiveButtonGroup,
};

/** A blank `label` falls back to the `aria-label` passed through. */
export const NamedByAriaLabel: Story = {
  args: {
    label: "",
    "aria-label": "Time range",
  },
  render: InteractiveButtonGroup,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radiogroup", { name: "Time range" })).toBeInTheDocument();
  },
};

/**
 * Enter on an option selects it and never submits the enclosing form, with or without a submit button, as at v0.10.0
 * (a native radio would submit it when the form has a submit button).
 */
const FormHarness = ({
  hasSubmitButton,
  onReactSubmit,
  ...args
}: ComponentProps<typeof ButtonGroup> & { hasSubmitButton: boolean; onReactSubmit?: (event: FormEvent) => void }) => (
  <form onSubmit={onReactSubmit}>
    <InteractiveButtonGroup {...args} />
    {hasSubmitButton ? <button type="submit">Send</button> : null}
  </form>
);

/** Presses Enter on each option in turn and counts the `submit` events the form emits meanwhile. */
const enterSubmitsNothing = async (
  canvasElement: HTMLElement,
  canvas: Parameters<NonNullable<Story["play"]>>[0]["canvas"],
  args: { setCurrent: (key: string) => void },
  submits: { count: () => number },
): Promise<void> => {
  const form = canvasElement.querySelector("form");
  await expect(form).not.toBeNull();
  for (const name of ["Profile", "Settings", "Messages"]) {
    const option = canvas.getByRole("radio", { name });
    option.focus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("radio", { checked: true })).toHaveAccessibleName(name);
    await expect(option).toHaveFocus();
  }
  await expect(args.setCurrent).toHaveBeenLastCalledWith("messages");
  await expect(submits.count()).toBe(0);
};

const nativeSubmits = (canvasElement: HTMLElement) => {
  let count = 0;
  canvasElement.querySelector("form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    count += 1;
  });
  return { count: () => count };
};

export const EnterInReactFormWithSubmitButton: Story = {
  render: (args) => <FormHarness {...args} hasSubmitButton onReactSubmit={(event) => event.preventDefault()} />,
  play: async ({ canvasElement, canvas, args }) => {
    const submits = nativeSubmits(canvasElement);
    await enterSubmitsNothing(canvasElement, canvas, args, submits);
  },
};

export const EnterInReactFormWithoutSubmitButton: Story = {
  render: (args) => <FormHarness {...args} hasSubmitButton={false} onReactSubmit={(event) => event.preventDefault()} />,
  play: async ({ canvasElement, canvas, args }) => {
    const submits = nativeSubmits(canvasElement);
    await enterSubmitsNothing(canvasElement, canvas, args, submits);
  },
};

export const EnterInNativeFormWithSubmitButton: Story = {
  render: (args) => <FormHarness {...args} hasSubmitButton />,
  play: async ({ canvasElement, canvas, args }) => {
    await enterSubmitsNothing(canvasElement, canvas, args, nativeSubmits(canvasElement));
  },
};

export const EnterInNativeFormWithoutSubmitButton: Story = {
  render: (args) => <FormHarness {...args} hasSubmitButton={false} />,
  play: async ({ canvasElement, canvas, args }) => {
    await enterSubmitsNothing(canvasElement, canvas, args, nativeSubmits(canvasElement));
  },
};

const keyDownSpies = { group: fn(), ancestor: fn() };

/**
 * Enter and Ctrl/Cmd+Enter on an option reach the group's own `onKeyDown`, an ancestor's and the document's, as at
 * v0.10.0 (a dialog confirming on Enter, a form saving on Ctrl+Enter), and still submit nothing.
 */
export const EnterReachesKeyDownListeners: Story = {
  render: (args) => (
    // biome-ignore lint/a11y/noStaticElementInteractions: the ancestor only listens to keys bubbling from the options.
    <div onKeyDown={(event) => keyDownSpies.ancestor(event.key, event.ctrlKey, event.metaKey)}>
      <FormHarness
        {...args}
        hasSubmitButton
        onKeyDown={(event) => keyDownSpies.group(event.key, event.ctrlKey, event.metaKey)}
      />
    </div>
  ),
  play: async ({ canvasElement, canvas }) => {
    keyDownSpies.group.mockClear();
    keyDownSpies.ancestor.mockClear();
    const documentSpy = fn();
    const onDocumentKeyDown = (event: KeyboardEvent) => documentSpy(event.key, event.ctrlKey, event.metaKey);
    document.addEventListener("keydown", onDocumentKeyDown);
    const submits = nativeSubmits(canvasElement);
    try {
      const option = canvas.getByRole("radio", { name: "Settings" });
      option.focus();
      await userEvent.keyboard("{Enter}");
      await expect(option).toBeChecked();
      await expect(option).toHaveFocus();
      await userEvent.keyboard("{Control>}{Enter}{/Control}");
      await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
      for (const spy of [keyDownSpies.group, keyDownSpies.ancestor, documentSpy]) {
        await expect(spy).toHaveBeenCalledWith("Enter", false, false);
        await expect(spy).toHaveBeenCalledWith("Enter", true, false);
        await expect(spy).toHaveBeenCalledWith("Enter", false, true);
      }
      await expect(submits.count()).toBe(0);
      await userEvent.keyboard("{ArrowRight}");
      await expect(keyDownSpies.group).toHaveBeenLastCalledWith("ArrowRight", false, false);
      await expect(canvas.getByRole("radio", { name: "Messages" })).toBeChecked();
    } finally {
      document.removeEventListener("keydown", onDocumentKeyDown);
    }
  },
};
