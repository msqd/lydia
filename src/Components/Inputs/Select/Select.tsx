import { Label, Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/16/solid";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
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

/** Space between the trigger and the list, and the least space kept between the list and the screen's edges. */
const gap = 4;
const padding = 8;

/**
 * Keeps the open list at its trigger and on screen (`padding` from its edges): `gap` under the trigger, or above it
 * when it does not fit below and there is more room above, its height capped to that room. Sideways, its start edge on
 * the trigger's when it fits (the left edge, the right one when the trigger reads right to left), else its other edge
 * on the trigger's, else, neither fitting, pinned on screen as close to the trigger's start edge as it can: still over
 * part of the trigger. Its width is that of its longest option, at least the trigger's, capped to the screen's. Not
 * Headless UI's `anchor`: it slides the list sideways to keep it on screen whatever fits, so at a screen edge the list
 * stayed put while its trigger scrolled past it. Placed every frame while open, as floating-ui's `animationFrame` mode
 * does: a scroll of any ancestor or of the window, a resize and a layout shift all move the trigger, and none is
 * missed. The list is `fixed`, placed relative to its containing block, wherever the portal target puts it.
 */
function FollowTrigger({
  triggerRef,
  list,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>;
  list: HTMLElement | null;
}) {
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    if (!list || !trigger) return;
    // Live: they cost no layout while nothing changed.
    const listStyle = getComputedStyle(list);
    const triggerStyle = getComputedStyle(trigger);
    // The containing block's scale: the list's rect is in viewport pixels, its computed size in that block's. Read
    // again only when the rect's size changes, which a change of scale does.
    const scale = { width: -1, height: -1, x: 1, y: 1 };
    // What this effect last wrote: a frame that would write the same writes nothing, so an idle list costs no layout.
    const written = new Map<string, string>();
    const write = (property: "maxHeight" | "maxWidth" | "minWidth", value: string) => {
      if (written.get(property) === value) return false;
      written.set(property, value);
      list.style[property] = value;
      return true;
    };
    // The position, in the containing block's pixels. Its origin, recovered from the laid-out box, carries the layout's
    // rounding (1/64 px): a move under a hundredth of a pixel is that rounding, not a move.
    const position = { left: 0, top: 0 };
    const moveTo = (left: number, top: number) => {
      if (Math.abs(left - position.left) >= 0.01) {
        position.left = left;
        list.style.left = `${left}px`;
      }
      if (Math.abs(top - position.top) >= 0.01) {
        position.top = top;
        list.style.top = `${top}px`;
      }
    };
    // Set once: from then on each frame derives where the containing block (the viewport, or an ancestor with a
    // transform, filter, `contain` or `will-change`) starts, and its scale, from the list's box, without writing first.
    list.style.left = "0px";
    list.style.top = "0px";
    let frame = 0;
    const place = () => {
      const at = trigger.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      let box = list.getBoundingClientRect();
      if (box.width !== scale.width || box.height !== scale.height) {
        scale.width = box.width;
        scale.height = box.height;
        scale.x = box.width / Number.parseFloat(listStyle.width) || 1;
        scale.y = box.height / Number.parseFloat(listStyle.height) || 1;
      }
      const { x: scaleX, y: scaleY } = scale;
      const below = clientHeight - at.bottom - gap - padding;
      const above = at.top - gap - padding;
      const flip = list.scrollHeight * scaleY > below && above > below;
      // Set here, not left to Headless UI's `--button-width`, which arrives a render late: the first frame painted
      // would place a narrower list, then jump.
      const resized = [
        write("maxHeight", `min(16rem, ${Math.max(0, flip ? above : below) / scaleY}px)`),
        write("maxWidth", `${Math.max(0, clientWidth - 2 * padding) / scaleX}px`),
        write("minWidth", `${at.width / scaleX}px`),
      ].includes(true);
      if (resized) box = list.getBoundingClientRect();
      const originX = box.left - position.left * scaleX;
      const originY = box.top - position.top * scaleY;
      const width = box.width;
      const fits = (left: number) => left >= padding && left + width <= clientWidth - padding;
      const rtl = triggerStyle.direction === "rtl";
      const start = rtl ? at.right - width : at.left;
      const end = rtl ? at.left : at.right - width;
      const left = fits(start)
        ? start
        : fits(end)
          ? end
          : Math.max(padding, Math.min(start, clientWidth - padding - width));
      const top = flip ? at.top - gap - box.height : at.bottom + gap;
      moveTo((left - originX) / scaleX, (top - originY) / scaleY);
    };
    const follow = () => {
      place();
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [triggerRef, list]);
  return null;
}

/**
 * A pick-one control following the WAI-ARIA listbox pattern, built on Headless UI's `Listbox`. The trigger looks
 * like a secondary `Button` with a chevron; the chosen option is tinted in the list. The list renders in a portal
 * under the trigger (above it when there is no room), following it as anything scrolls, so no scrolling or
 * `overflow-hidden` parent clips it.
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
  const [list, setList] = useState<HTMLElement | null>(null);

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
          <FollowTrigger triggerRef={triggerRef} list={list} />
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
            ref={setList}
            portal
            modal={false}
            className={twMerge(
              "fixed z-50 overflow-auto rounded-sm bg-white p-1 text-sm shadow-lg ring-1 ring-gray-300 focus:outline-none",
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
