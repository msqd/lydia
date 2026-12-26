import { ShowMore } from "@msqd/lydia/Components/Utilities/ShowMore";
import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  useCallback,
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
  /** The row that holds it, or `null` for the control under the list. */
  row: Element | null;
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

const rowAround = (list: Element, target: Element): Element | null => {
  let row: Element | null = target;
  while (row && row.parentElement !== list) row = row.parentElement;
  return row;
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
  // The rows held still while the arrows move through a radio group, for as long as the options are these
  const [pinned, setPinned] = useState<{ options: string; rows: string[] } | null>(null);
  const listRef = useRef<HTMLElement | null>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const held = useRef<Held | null>(null);
  // Position of the first row the last "Show more" added, which takes the focus
  const added = useRef<number | null>(null);

  const isLong = names.length > cap;
  const ticked: number[] = [];
  const others: number[] = [];
  names.forEach((_, index) => {
    (isLong && isTicked(index) ? ticked : others).push(index);
  });
  const limit = cap * batches;
  let shown = [...ticked, ...others.slice(0, limit)];

  if (isLong && pinned && pinned.options === names.join("\0")) {
    const still = pinned.rows.map((name) => names.indexOf(name));
    shown = [...ticked.filter((index) => !still.includes(index)), ...still];
  }

  const hold = (target: Element, clickedOn?: string) => {
    const list = listRef.current;
    if (!list) return;
    const row = rowAround(list, target);
    const rows = rowsOf(list);
    held.current = { target, row, at: row ? rows.indexOf(row) : rows.length, clickedOn };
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
    const rows = rowsOf(list);

    if (!last.target.isConnected) {
      held.current = null;
      // Only a focus that went nowhere is brought back: it is never taken from another control
      if (document.activeElement !== document.body) return;
      const row = last.row?.isConnected ? last.row : rows[Math.min(last.at, rows.length - 1)];
      const next = row?.querySelector("input");
      if (next) next.focus();
      else {
        // No row is left: the group itself, which carries the facet's name
        list.tabIndex = -1;
        list.focus();
      }
      return;
    }

    const row = rowAround(list, last.target);
    const at = row ? rows.indexOf(row) : rows.length;
    const { target } = last;
    // A keyboard user keeps their row in sight when it moves
    if (at !== last.at && target === document.activeElement && typeof target.scrollIntoView === "function") {
      if (target.matches(":focus-visible")) target.scrollIntoView({ block: "nearest" });
    }
    last.at = at;
    if (last.clickedOn !== undefined && last.clickedOn !== selection) held.current = null;
  });

  const focusProps = {
    onFocus: (event: FocusEvent) => hold(event.target),
    onBlur: (event: FocusEvent) => {
      // The window losing the focus leaves it where it is
      if (document.activeElement === event.target) return;
      const next = event.relatedTarget;
      if (listRef.current?.contains(next) || controlRef.current?.contains(next)) return;
      held.current = null;
      setPinned(null);
    },
  };

  const listProps = {
    ...focusProps,
    ref: useCallback((node: HTMLElement | null) => {
      listRef.current = node;
    }, []),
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
    if (!isLong || !event.key.startsWith("Arrow")) return;
    const options = names.join("\0");
    if (pinned?.options === options) return;
    setPinned({ options, rows: shown.map((index) => names[index] as string) });
  };

  const control = isLong ? (
    <ShowMore
      {...focusProps}
      ref={controlRef}
      className="pt-1"
      shown={shown.length}
      total={names.length}
      batch={cap}
      context={title}
      onShowMore={() => {
        added.current = ticked.length + limit;
        setPinned(null);
        setBatches(batches + 1);
      }}
    />
  ) : null;

  return { shown, listProps, holdOrder, control };
}
