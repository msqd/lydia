import { Label, Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/16/solid";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { twMerge } from "tailwind-merge";
import { isDevelopment } from "../../Utilities/useSelection";

export interface SelectOption {
  value: string;
  label: string;
  /** Decorative, drawn before the label in the list and, once chosen, in the trigger. Colour it with a text class. */
  icon?: ReactNode;
}

export interface SelectProps
  extends Omit<ComponentProps<"div">, "onChange" | "children" | "aria-label" | "defaultValue"> {
  /** The choices. Empty or missing: the trigger is disabled and reads "No options". With two equal values, the first wins. */
  options: SelectOption[];
  /** The chosen value. Missing, `null` or not among `options`: the trigger shows the placeholder and nothing is chosen. */
  value?: string | null;
  /** Called with the picked value. Missing: the select is read-only (disabled). */
  onChange?: (value: string) => void;
  /** Names the select, shown above the trigger. Blank: `aria-label` names it instead. */
  label: string;
  /** Names the select when `label` is blank, read before the chosen value. */
  "aria-label"?: string;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: string;
  /** Replaces the trigger's content (icon and label of the chosen option) with a denser one; the chevron stays. */
  renderValue?: (selected: SelectOption | null) => ReactNode;
  /** Classes merged over the trigger's, to size it (a compact trigger, one that does not fill its container). */
  triggerClassName?: string;
}

function OptionContent({ option, reserveIcon }: { option: SelectOption; reserveIcon: boolean }) {
  return (
    <>
      {reserveIcon ? (
        <span aria-hidden="true" className="inline-flex size-4 shrink-0 items-center justify-center">
          {option.icon}
        </span>
      ) : null}
      <span className="truncate">{option.label}</span>
    </>
  );
}

/**
 * The list is portalled, so scrolling the trigger out of a clipping box (sideways, by keyboard or trackpad: no
 * pointer event) would leave it floating, hit-testable, outside the box. An intersection observer sees that
 * clipping, whatever the ancestor and the viewport included, and reports whether any part of the trigger shows.
 */
function WatchTriggerVisibility({
  open,
  triggerRef,
  onHiddenChange,
}: {
  open: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onHiddenChange: (hidden: boolean) => void;
}) {
  useEffect(() => {
    const trigger = triggerRef.current;
    if (!open || !trigger || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest) onHiddenChange(!latest.isIntersecting);
    });
    observer.observe(trigger);
    // The observer's first answer, one frame after opening, sets the state left by a previous opening.
    return () => observer.disconnect();
  }, [open, triggerRef, onHiddenChange]);
  return null;
}

/**
 * A pick-one control following the WAI-ARIA listbox pattern, built on Headless UI's `Listbox`. The trigger looks
 * like a secondary `Button` with a chevron; the chosen option is tinted in the list. The list renders in a portal
 * anchored under the trigger (above it when there is no room), so no scrolling or `overflow-hidden` parent clips it.
 * While its trigger is scrolled fully out of view (out of a scroll container or the viewport), the open list is
 * hidden, not closed: transparent and out of hit testing, it shows again, anchored, when the trigger comes back.
 * Focus inside it stays there (`visibility: hidden` would drop it on `body`), and no remount resets the select.
 */
export function Select({
  options,
  value,
  onChange,
  label,
  "aria-label": ariaLabel,
  placeholder = "Select…",
  renderValue,
  triggerClassName,
  className,
  ...containerProps
}: SelectProps) {
  const uniqueOptions = useMemo(() => {
    const seen = new Set<string>();
    return (options ?? []).filter((option) => !seen.has(option.value) && seen.add(option.value));
  }, [options]);
  const hasDuplicates = (options ?? []).length !== uniqueOptions.length;

  useEffect(() => {
    if (hasDuplicates && isDevelopment()) {
      console.warn("Select: two options share a value, the first one wins.");
    }
  }, [hasDuplicates]);

  const selected = uniqueOptions.find((option) => option.value === value) ?? null;
  const hasIcons = uniqueOptions.some((option) => option.icon);
  const hasLabel = label.trim() !== "";
  const disabled = uniqueOptions.length === 0 || !onChange;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [triggerHidden, setTriggerHidden] = useState(false);

  return (
    <Listbox
      as="div"
      value={selected?.value ?? null}
      onChange={(next: string | null) => {
        if (next !== null) onChange?.(next);
      }}
      disabled={disabled}
      {...containerProps}
      className={twMerge("relative", className)}
    >
      {({ open }) => (
        <>
          {hasLabel ? (
            <Label className="block text-sm text-gray-500 mb-1">{label}</Label>
          ) : ariaLabel ? (
            <Label className="sr-only">{ariaLabel}</Label>
          ) : null}
          <WatchTriggerVisibility open={open} triggerRef={triggerRef} onHiddenChange={setTriggerHidden} />
          <ListboxButton
            ref={triggerRef}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
              // Headless UI answers Enter on the closed trigger by submitting the enclosing form, and the click the
              // browser makes of Enter opens nothing once a mouse pressed the trigger (its toggle ignores a click
              // while the last pointer was a mouse). Its Space handler opens the list, so the trigger reads Enter as
              // Space: this handler runs first, and Headless UI's right after it on the same element. Everything
              // else, the native event and every other element's handler, keeps seeing Enter.
              if (event.key === "Enter") {
                const trigger = event.currentTarget;
                Object.defineProperty(event, "key", {
                  configurable: true,
                  get: () => (event.currentTarget === trigger ? " " : "Enter"),
                });
              }
            }}
            className={twMerge(
              "flex w-full items-center gap-2 rounded-sm bg-white px-2.5 py-1.5 text-left text-sm font-semibold text-gray-900",
              "shadow-xs ring-1 ring-inset ring-gray-300 cursor-pointer hover:bg-gray-50",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900",
              "disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400",
              triggerClassName,
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {uniqueOptions.length === 0 ? (
                "No options"
              ) : renderValue ? (
                renderValue(selected)
              ) : selected ? (
                <OptionContent option={selected} reserveIcon={hasIcons} />
              ) : (
                <span className="truncate font-normal text-gray-500">{placeholder}</span>
              )}
            </span>
            <ChevronUpDownIcon aria-hidden="true" className="size-4 shrink-0 text-gray-400" />
          </ListboxButton>
          <ListboxOptions
            anchor={{ to: "bottom start", gap: 4, padding: 8 }}
            modal={false}
            className={twMerge(
              "z-50 max-h-64 min-w-(--button-width) overflow-auto rounded-sm bg-white p-1 text-sm shadow-lg ring-1 ring-gray-300 focus:outline-none",
              triggerHidden && "pointer-events-none opacity-0",
            )}
          >
            {uniqueOptions.map((option) => (
              <ListboxOption
                key={option.value}
                value={option.value}
                className="flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-1.5 text-gray-900 data-focus:bg-gray-100 data-selected:bg-primary-50 data-selected:font-semibold data-selected:text-primary-900"
              >
                <OptionContent option={option} reserveIcon={hasIcons} />
              </ListboxOption>
            ))}
          </ListboxOptions>
        </>
      )}
    </Listbox>
  );
}
