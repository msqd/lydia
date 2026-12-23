import { TabPanel as HeadlessTabPanel, Tab, TabGroup, TabList, TabPanels } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/16/solid";
import { type ComponentProps, type FC, Fragment, type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { twMerge } from "tailwind-merge";
import { DefaultLink, type LinkComponentType } from "../Navigation";

// Type for a single tab
export interface TabItem {
  name: string;
  href?: string;
  disabled?: boolean;
  id: string;
}

/**
 * Where a tab change comes from:
 * - `"tab"`: a tab was clicked or activated by keyboard.
 * - `"select"`: the small-screen `<select>` changed.
 */
export type TabChangeVia = "tab" | "select";

/** What `Tabs` reports about a change, next to the new index. */
export interface TabChangeDetails {
  via: TabChangeVia;
}

// Props for the Tabs component
export interface TabsProps
  extends Omit<ComponentProps<typeof TabGroup>, "children" | "defaultIndex" | "selectedIndex" | "onChange"> {
  tabs: TabItem[];
  children?: ReactNode;
  defaultIndex?: number;
  selectedIndex?: number;
  /**
   * Called with the new index and a {@link TabChangeDetails}. The second argument is additive: handlers taking
   * only the index keep working. With a `linkComponent`, a tab already routes through its link, so route in
   * `onChange` only when `via` is `"select"`. With a `linkComponent` and no `onChange`, the select of a tab that has an
   * `href` follows its link instead, as a click on the tab does; with an `onChange`, the select only calls it.
   */
  onChange?: (index: number, details?: TabChangeDetails) => void;
  className?: string;
  tabListClassName?: string;
  tabClassName?: string;
  /**
   * Component rendering the tabs that have an `href`, typically a router link. Tabs without an `href`
   * render a `<button>`. Below 640 px, the select follows the link of the chosen tab unless `onChange` is given.
   * With links, arrow keys only move focus; Enter, Space or a click activates the tab.
   * The link must forward `aria-controls` to the element it renders, as it must `href` and `className`.
   * The link must call its `onClick` before navigating, as router links do, so that `onChange` fires.
   * A Ctrl or Cmd click opens the link elsewhere but still selects the tab in the current window; a middle click
   * fires no `click`, so it does not select. Enter and Space carry their Ctrl, Cmd, Shift and Alt modifiers into
   * the click, and a held key activates the tab once.
   * Passing `manual={false}` with a `linkComponent` lets the arrow keys select (calling `onChange`) without
   * navigating; only Enter, Space or a click follows the link.
   * A modified Enter dispatches a modified click; whether that opens a new tab is the browser's call (Firefox may
   * treat a dispatched click as a plain one).
   */
  linkComponent?: LinkComponentType;
  /**
   * Prefix of the ids of the tabs, `${idPrefix}-tab-${TabItem.id}`, and, for panels you render yourself,
   * `${idPrefix}-panel-${TabItem.id}`. Defaults to a generated value. Pass it to render the panels yourself, outside
   * `Tabs`: spread {@link getTabPanelProps} on each panel, and every tab then carries the `aria-controls` that points
   * at it. Without it, a tab has no `aria-controls` unless `Tabs` renders its panels. The prefix must be unique on
   * the page, since it namespaces the DOM ids. Whitespace and `%` in the prefix or in a `TabItem.id` are
   * percent-encoded in the DOM ids.
   */
  idPrefix?: string;
  /** Accessible name of the tab list; `aria-labelledby` takes precedence over it. */
  "aria-label"?: string;
  /** Id of the element naming the tab list. */
  "aria-labelledby"?: string;
  /** Accessible name of the `<select>` that replaces the tab list below 640 px. */
  selectLabel?: string;
}

// Whitespace and `%` become their percent escape: ids stay distinct (the encoding is injective) and hold no whitespace.
const encodeIdPart = (value: string) => String(value).replace(/[\s%]/g, (char) => encodeURIComponent(char));

const joinId = (kind: "tab" | "panel", idPrefix: string, id: string) =>
  `${encodeIdPart(idPrefix)}-${kind}-${encodeIdPart(id)}`;

/**
 * Props of a tab panel rendered outside `Tabs`, linked to the tab of the same `id` under `idPrefix`: spread them on
 * the panel element. Throws when `idPrefix` is empty. Whitespace and `%` in either value are percent-encoded, as
 * `Tabs` does, so the same `(idPrefix, id)` gives the same DOM id on both sides.
 */
export const getTabPanelProps = (idPrefix: string, id: string) => {
  if (!idPrefix) throw new Error("Tabs: idPrefix must be a non-empty string.");
  return {
    id: joinId("panel", idPrefix, id),
    role: "tabpanel" as const,
    "aria-labelledby": joinId("tab", idPrefix, id),
    tabIndex: 0,
  };
};

// Headless UI swallows Enter and Space to select the tab, so the browser never clicks the link: click it instead,
// with the key event's modifiers, as a modified click would.
const activateLink = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  if (event.repeat) return;
  const { ctrlKey, metaKey, shiftKey, altKey } = event;
  event.currentTarget.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey, altKey }),
  );
};

// Utility functions
export const Tabs: FC<TabsProps> = ({
  tabs,
  children,
  defaultIndex = 0,
  selectedIndex,
  onChange,
  className,
  tabListClassName,
  tabClassName,
  linkComponent,
  idPrefix,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  selectLabel = "Select a tab",
  ...otherProps
}) => {
  const generatedPrefix = useId();
  const prefix = idPrefix || generatedPrefix;
  const hasPrefix = Boolean(idPrefix);
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const isControlled = selectedIndex !== undefined;
  const currentIndex = isControlled ? selectedIndex : internalIndex;
  const LinkComponent = linkComponent ?? DefaultLink;

  const handleChange = (index: number, via: TabChangeVia) => {
    if (!isControlled) setInternalIndex(index);
    onChange?.(index, { via });
  };

  // The select has no link to follow: when the consumer gives no `onChange` to route it, click the link of the chosen
  // tab (in the tab list, hidden below 640 px but in the DOM), as a tab click would.
  const handleSelect = (index: number) => {
    const tab = tabs[index];
    const link =
      linkComponent && !onChange && tab?.href ? document.getElementById(joinId("tab", prefix, tab.id)) : null;
    if (link) link.click();
    else handleChange(index, "select");
  };

  return (
    <div className={twMerge("w-full max-w-3xl mx-auto", className)}>
      <TabGroup
        selectedIndex={currentIndex}
        onChange={(index) => handleChange(index, "tab")}
        manual={linkComponent !== undefined && tabs.some((tab) => tab.href)}
        {...otherProps}
      >
        {/* Mobile view with dropdown */}
        <div className="grid grid-cols-1 sm:hidden">
          {/* The select draws its border with its outline: the focus ring is its container's. */}
          <div className="relative rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-600">
            <select
              aria-label={selectLabel}
              className="col-start-1 row-start-1 w-full appearance-none rounded-md bg-white py-2 pr-8 pl-3 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300"
              value={currentIndex}
              onChange={(e) => handleSelect(Number(e.target.value))}
            >
              {tabs.map((tab, index) => (
                <option key={tab.id} value={index} disabled={tab.disabled}>
                  {tab.name}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 size-5 fill-gray-500"
            />
          </div>
        </div>

        {/* Desktop view with tabs */}
        <div className="hidden sm:block">
          <TabList
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledby}
            className={twMerge(
              "border-b border-gray-200 -mb-px flex space-x-8 w-full justify-center",
              tabListClassName,
            )}
          >
            {tabs.map((tab) => (
              // Headless UI reads `id` but its types leave it out when rendering as a `Fragment`.
              <Tab key={tab.id} {...{ id: joinId("tab", prefix, tab.id) }} disabled={tab.disabled} as={Fragment}>
                {({ selected }) => {
                  const className = twMerge(
                    selected
                      ? "border-primary-500 text-primary-600"
                      : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700",
                    tab.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                    "border-b-2 px-4 py-4 text-sm font-medium whitespace-nowrap min-w-[100px] text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600",
                    tabClassName,
                  );
                  // Headless UI sets `aria-controls` only for the panels it renders: for panels rendered apart, point at them
                  // when the consumer gave the prefix, the only way to know their ids.
                  const controls = children || !hasPrefix ? undefined : joinId("panel", prefix, tab.id);
                  return tab.href ? (
                    <LinkComponent
                      href={tab.href}
                      className={className}
                      aria-disabled={tab.disabled}
                      aria-controls={controls}
                      onKeyDown={linkComponent ? activateLink : undefined}
                    >
                      {tab.name}
                    </LinkComponent>
                  ) : (
                    <button type="button" className={className} aria-disabled={tab.disabled} aria-controls={controls}>
                      {tab.name}
                    </button>
                  );
                }}
              </Tab>
            ))}
          </TabList>
        </div>

        {/* Tab content */}
        {children && <TabPanels className="mt-4">{children}</TabPanels>}
      </TabGroup>
    </div>
  );
};

// Component for tab content
export interface TabPanelProps extends ComponentProps<typeof HeadlessTabPanel> {
  children: ReactNode;
  className?: string;
}

export const TabPanel: FC<TabPanelProps> = ({ children, className, ...props }) => {
  return (
    <HeadlessTabPanel className={className} {...props}>
      {children}
    </HeadlessTabPanel>
  );
};
