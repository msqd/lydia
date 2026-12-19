import { Radio, RadioGroup } from "@headlessui/react";
import type { ComponentProps, FunctionComponent } from "react";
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
  const accessibleName = label.trim() === "" ? moreProps["aria-label"] : label;
  return (
    <RadioGroup
      as="span"
      {...moreProps}
      aria-label={accessibleName}
      value={current}
      onChange={setCurrent}
      className={twMerge("isolate inline-flex rounded-md shadow-xs", incomingSpanClassName)}
    >
      {buttonProps.map((buttonProp, index) => {
        const { key, title } = buttonProp;
        return (
          <Radio
            as="button"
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
