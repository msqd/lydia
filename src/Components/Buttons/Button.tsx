import type { ComponentProps, FunctionComponent } from "react";

export type { ButtonSize, ButtonVariant } from "./buttonClassName";

import { type ButtonSize, type ButtonVariant, buttonClassName } from "./buttonClassName";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button: FunctionComponent<ButtonProps> = ({
  variant = "primary",
  size = "md",
  className,
  children,
  ...moreProps
}) => {
  return (
    <button type="button" className={buttonClassName({ variant, size, className })} {...moreProps}>
      {children}
    </button>
  );
};
