import { Label, Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/16/solid";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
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

/** The share of the trigger that must stay visible, in its scroll containers and the viewport, for the list to stay. */
const MIN_VISIBLE_TRIGGER = 0.5;

/**
 * The list is portalled, so scrolling the trigger out of a clipping box (sideways, by keyboard or trackpad: no
 * pointer event) would leave it floating, hit-testable, outside the box. An intersection observer sees that
 * clipping, whatever the ancestor, and asks for the list to close.
 */
function CloseWhenTriggerHidden({
  open,
  triggerRef,
  onHidden,
}: {
  open: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onHidden: () => void;
}) {
  useEffect(() => {
    const trigger = triggerRef.current;
    if (!open || !trigger || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (latest && latest.intersectionRatio < MIN_VISIBLE_TRIGGER) onHidden();
      },
      { threshold: [0, MIN_VISIBLE_TRIGGER, 1] },
    );
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [open, triggerRef, onHidden]);
  return null;
}

/**
 * A pick-one control following the WAI-ARIA listbox pattern, built on Headless UI's `Listbox`. The trigger looks
 * like a secondary `Button` with a chevron; the chosen option is tinted in the list. The list renders in a portal
 * anchored under the trigger (above it when there is no room), so no scrolling or `overflow-hidden` parent clips it;
 * it closes when its trigger scrolls out of view.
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
  const listRef = useRef<HTMLElement>(null);
  // Headless UI 2.2.9 offers no way to close a Listbox from outside (no `close` in its slot, no close provider, its
  // state machine not exported): a new key mounts it closed. The remount drops the list's focus on `body`, so focus
  // held in the list goes back to the trigger, without scrolling it into view.
  const [closeCount, setCloseCount] = useState(0);
  const refocusTrigger = useRef(false);
  const closeList = useCallback(() => {
    refocusTrigger.current = listRef.current?.contains(document.activeElement) ?? false;
    setCloseCount((count) => count + 1);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs after each remount, which `closeCount` keys.
  useLayoutEffect(() => {
    if (!refocusTrigger.current) return;
    refocusTrigger.current = false;
    triggerRef.current?.focus({ preventScroll: true });
  }, [closeCount]);

  return (
    <Listbox
      key={closeCount}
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
          <CloseWhenTriggerHidden open={open} triggerRef={triggerRef} onHidden={closeList} />
          <ListboxButton
            ref={triggerRef}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
              // Headless UI ignores Enter on the closed trigger; the listbox pattern opens the list.
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.click();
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
            ref={listRef}
            anchor={{ to: "bottom start", gap: 4, padding: 8 }}
            modal={false}
            className="z-50 max-h-64 min-w-(--button-width) overflow-auto rounded-sm bg-white p-1 text-sm shadow-lg ring-1 ring-gray-300 focus:outline-none"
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
