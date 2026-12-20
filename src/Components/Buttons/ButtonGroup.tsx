import { Radio, RadioGroup } from "@headlessui/react";
import { type ComponentProps, type FunctionComponent, forwardRef, type KeyboardEvent } from "react";
import { twMerge } from "tailwind-merge";
import { buttonClassName } from "./buttonClassName";

interface ButtonProp {
  key: string;
  title: string;
}

export type ButtonGroupButtons = Array<ButtonProp>;

const optionClassName = ({
  isCurrent,
  isFirst,
  isLast,
}: {
  isCurrent: boolean;
  isFirst: boolean;
  isLast: boolean;
}): string => {
  const baseStyling = "relative inline-flex items-center focus:z-10 px-3 py-2";

  let positionalStyling = "rounded-none";
  if (!isFirst) {
    positionalStyling += " -ml-px";
  }
  if (isFirst) {
    positionalStyling += " rounded-l-sm";
  }
  if (isLast) {
    positionalStyling += " rounded-r-sm";
  }

  // Use primary button styles for the current (selected) button
  // Ensure hover state does not change appearance and ring matches primary button
  const currentSpecificClasses =
    "text-white bg-primary-600 hover:bg-primary-600 focus-visible:outline-primary-500 ring-1 ring-inset ring-primary-700";

  return buttonClassName({
    variant: isCurrent ? "primary" : "secondary",
    className: twMerge(baseStyling, positionalStyling, isCurrent ? currentSpecificClasses : ""),
  });
};

/**
 * The group element. Headless UI's `RadioGroup` always sets `aria-labelledby` itself (to nothing when it has no
 * `Label` child) and so drops the consumer's: this one puts it back.
 */
const GroupElement = forwardRef<HTMLSpanElement, ComponentProps<"span"> & { labelledBy?: string }>(
  ({ labelledBy, ...props }, ref) => (
    <span ref={ref} role="radiogroup" {...props} aria-labelledby={labelledBy ?? props["aria-labelledby"]} />
  ),
);
GroupElement.displayName = "ButtonGroupElement";

export interface ButtonGroupProps extends Omit<ComponentProps<"span">, "defaultValue" | "onChange"> {
  buttonProps: ButtonGroupButtons;
  current: string;
  setCurrent: (current: string) => void;
  /** Names the group for assistive technology. A blank label falls back to the `aria-label` passed through. */
  label: string;
}

/** A single choice among a few options, shown as joined buttons: a radio group, one tab stop, arrows move and select. */
export const ButtonGroup: FunctionComponent<ButtonGroupProps> = ({
  buttonProps,
  current,
  setCurrent,
  label,
  className: incomingSpanClassName,
  ...moreProps
}) => {
  // Untyped consumers may pass no label, null or a non-string: all count as blank.
  const hasLabel = typeof label === "string" && label.trim() !== "";
  const accessibleName = hasLabel ? label : moreProps["aria-label"];
  return (
    <RadioGroup
      as={GroupElement}
      {...moreProps}
      aria-label={accessibleName}
      labelledBy={moreProps["aria-labelledby"]}
      value={current}
      onChange={setCurrent}
      className={twMerge("isolate inline-flex rounded-md shadow-xs", incomingSpanClassName)}
    >
      {buttonProps.map((buttonProp, index) => {
        const { key, title } = buttonProp;
        return (
          <Radio
            as="button"
            type="button"
            // Headless UI's group submits the form on Enter, as a native radio does with a submit button. An option
            // is a button: Enter only selects it (the click it fires), never submits.
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key === "Enter") event.stopPropagation();
            }}
            key={key}
            value={key}
            className={optionClassName({
              isCurrent: key === current,
              isFirst: index === 0,
              isLast: index === buttonProps.length - 1,
            })}
          >
            {title}
          </Radio>
        );
      })}
    </RadioGroup>
  );
};
