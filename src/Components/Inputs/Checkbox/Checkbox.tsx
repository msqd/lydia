import type { MouseEvent, Ref } from "react";
import { useCallback, useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";
import { type ChoiceInputProps, useChoiceInputId } from "../choiceInput";

export interface CheckboxProps extends ChoiceInputProps {
  /** Draws a partial tick: some, not all, of what the box stands for. Not an HTML attribute, so set on the DOM node. */
  indeterminate?: boolean;
}

export function Checkbox({
  name,
  label = undefined,
  checked = undefined,
  containerProps = {},
  labelProps = {},
  disabled = false,
  indeterminate = false,
  ref: consumerRef,
  ...inputProps
}: CheckboxProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const id = useChoiceInputId(inputProps.id);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      return assignRef(consumerRef, node);
    },
    [consumerRef],
  );

  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  // A click on the container itself (its padding, its extra height, an empty grid track) lands outside the row the
  // label's overlay covers: hand it to the input. A click inside the row targets the label or the input, never this.
  const handleContainerClick = (event: MouseEvent<HTMLDivElement>) => {
    containerProps.onClick?.(event);
    if (event.target !== event.currentTarget) return;
    inputRef.current?.click();
    inputRef.current?.focus();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pointer shortcut to the input, which the keyboard reaches itself
    // biome-ignore lint/a11y/useKeyWithClickEvents: the input takes Tab and Space on its own
    <div
      {...containerProps}
      className={twMerge("flex select-none w-full", containerProps.className, disabled ? "" : "cursor-pointer")}
      onClick={handleContainerClick}
    >
      {/* The row the label's overlay covers: positioned here, out of reach of the consumer's container classes. */}
      <div className="relative flex flex-1 gap-x-3 min-w-0">
        <div className="flex h-6 items-center">
          <input
            name={name}
            type="checkbox"
            checked={checked}
            {...inputProps}
            id={id}
            ref={setInputRef}
            className={twMerge(
              "lydia-input h-4 w-4 border-gray-300 text-primary-600 focus:ring-primary-600 cursor-pointer",
              inputProps.className,
            )}
            disabled={disabled}
          />
        </div>
        <div className="text-sm leading-6 flex-1 min-w-0">
          <label
            htmlFor={id}
            {...labelProps}
            // The label's `after` covers the whole row, so a click anywhere on it toggles the input natively.
            className={twMerge(
              "font-medium text-gray-900 block after:absolute after:inset-0",
              labelProps.className,
              disabled ? "" : "cursor-pointer",
            )}
          >
            {label ?? name}
          </label>
        </div>
      </div>
    </div>
  );
}

/** Sets an object or callback ref, and returns the cleanup of a callback ref when it has one. */
// biome-ignore lint/suspicious/noConfusingVoidType: mirrors the return type of a React callback ref
function assignRef<T>(ref: Ref<T> | undefined, node: T | null): (() => void) | void {
  if (typeof ref === "function") return ref(node);
  if (ref) ref.current = node;
}
