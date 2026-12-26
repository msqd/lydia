import { ShowMore } from "@msqd/lydia/Components/Utilities/ShowMore";
import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const DEFAULT_MAX_OPTIONS = 15;

/** `maxOptions` as a number of rows: anything but a number from 1 up is the default. `Infinity` is no cap. */
export function readMaxOptions(value: unknown): number {
  return typeof value === "number" && value >= 1 ? Math.floor(value) : DEFAULT_MAX_OPTIONS;
}

/** Where the focus was in the list, so that it can stay there when what held it is gone. */
interface Held {
  target: Element;
  /** The place of its row, the one after the last row for the control under the list. */
  at: number;
  /** For a click that gave no focus: the selection it was made on. The record lasts until the answer. */
  clickedOn?: string;
}

interface CappedOptionsArgs {
  /** The name of each option, in the list's order. */
  names: string[];
  isTicked: (index: number) => boolean;
  /** The selection as one string: it changes when the consumer answers. */
  selection: string;
  maxOptions: number | null | undefined;
  /** The facet's title, naming its control. */
  title: string;
}

const rowsOf = (list: Element) => Array.from(list.children).filter((child) => child.tagName !== "LEGEND");

const placeOf = (list: Element, target: Element): number => {
  const rows = rowsOf(list);
  const at = rows.findIndex((row) => row.contains(target));
  return at < 0 ? rows.length : at;
};

/**
 * The options a choice facet draws, by index, and the control that shows more of them.
 *
 * A list longer than the cap draws the ticked options first, all of them, then as many others as the cap, one more cap
 * at each click. Rows move and leave as the selection and the options change: the focus follows its row, or, when the
 * row is gone, takes the one now in its place.
 */
export function useCappedOptions({ names, isTicked, selection, maxOptions, title }: CappedOptionsArgs) {
  const cap = readMaxOptions(maxOptions);
  const [batches, setBatches] = useState(1);
  // The rows held still once the arrows have moved through a radio group, for as long as the options are these
  const [pinned, setPinned] = useState<{ options: string; rows: number[] } | null>(null);
  const listRef = useRef<HTMLElement | null>(null);
  const held = useRef<Held | null>(null);
  // Position of the first row the last "Show more" added, which takes the focus
  const added = useRef<number | null>(null);

  const isLong = names.length > cap;
  const ticked: number[] = [];
  const others: number[] = [];
  names.forEach((_, index) => {
    (isLong && isTicked(index) ? ticked : others).push(index);
  });
  const still = isLong && pinned && pinned.options === names.join("\0") ? pinned.rows : null;
  const shown = still
    ? [...ticked.filter((index) => !still.includes(index)), ...still]
    : [...ticked, ...others.slice(0, cap * batches)];

  const pin = (rows: number[]) => setPinned({ options: names.join("\0"), rows });

  // The rows held are let go once the focus is out of the facet and no pointer is down: rows that moved between a press
  // and its release would lose the click.
  const isPinned = pinned !== null;
  useEffect(() => {
    if (!isPinned) return;
    let isPressed = false;
    const letGo = () => {
      // The parent holds the control too
      const isInside = listRef.current?.parentElement?.contains(document.activeElement);
      if (!isPressed && !isInside) setPinned(null);
    };
    const onEvent = ({ type }: Event) => {
      if (type !== "focusout") isPressed = type === "pointerdown";
      // In a task of its own: by then the focus is where it goes, and the click that follows a release is done
      setTimeout(letGo);
    };
    const events = ["focusout", "pointerdown", "pointerup", "pointercancel"];
    for (const type of events) document.addEventListener(type, onEvent, true);
    return () => {
      for (const type of events) document.removeEventListener(type, onEvent, true);
    };
  }, [isPinned]);

  const hold = (target: Element, clickedOn?: string) => {
    const list = listRef.current;
    if (list) held.current = { target, at: placeOf(list, target), clickedOn };
  };

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    if (added.current !== null) {
      const row = rowsOf(list)[added.current];
      added.current = null;
      row?.querySelector("input")?.focus();
    }

    const last = held.current;
    if (!last) return;

    if (!last.target.isConnected) {
      held.current = null;
      // Only a focus that went nowhere is brought back: it is never taken from another control
      if (document.activeElement !== document.body) return;
      const rows = rowsOf(list);
      const next = rows[Math.min(last.at, rows.length - 1)]?.querySelector("input");
      if (next) next.focus();
      else {
        // No row is left: the group itself, which carries the facet's name
        list.tabIndex = -1;
        list.focus();
      }
      return;
    }

    const at = placeOf(list, last.target);
    // A keyboard user keeps their row in sight when it moves
    if (at !== last.at && last.target.matches(":focus-visible")) last.target.scrollIntoView?.({ block: "nearest" });
    last.at = at;
    if (last.clickedOn !== undefined && last.clickedOn !== selection) held.current = null;
  });

  const focusProps = {
    onFocus: (event: FocusEvent) => hold(event.target),
    onBlur: (event: FocusEvent) => {
      // The window losing the focus leaves it where it is
      if (document.activeElement !== event.target) held.current = null;
    },
  };

  const listProps = {
    ...focusProps,
    ref: (node: HTMLElement | null) => {
      listRef.current = node;
    },
    // A screen reader may click a box without focusing it
    onChange: (event: FormEvent) => {
      if (document.activeElement === document.body) hold(event.target as Element, selection);
    },
  };

  /**
   * In a radio group the arrows pick as they move. Were the picked row to go to the top at once, the next arrow would
   * only come back, so the rows stay where they are until the focus leaves the facet.
   */
  const holdOrder = (event: KeyboardEvent) => {
    if (event.key.startsWith("Arrow")) pin(shown);
  };

  const control = isLong ? (
    <ShowMore
      {...focusProps}
      className="pt-1"
      shown={shown.length}
      total={names.length}
      batch={cap}
      context={title}
      onShowMore={() => {
        added.current = shown.length;
        if (still) pin([...shown, ...others.filter((index) => !shown.includes(index)).slice(0, cap)]);
        setBatches(batches + 1);
      }}
    />
  ) : null;

  return { shown, listProps, holdOrder, control };
}
