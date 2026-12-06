import { TabPanel as HeadlessTabPanel, Tab, TabGroup, TabList, TabPanels } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/16/solid";
import { type ComponentProps, type FC, Fragment, type KeyboardEvent, type ReactNode, useState } from "react";
import { twMerge } from "tailwind-merge";
import { DefaultLink, type LinkComponentType } from "../Navigation";

// Type for a single tab
export interface TabItem {
  name: string;
  href?: string;
  disabled?: boolean;
  id: string;
}

export type TabChangeSource = "tab" | "select";

export interface TabChangeDetails {
  source: TabChangeSource;
}

// Props for the Tabs component
export interface TabsProps
  extends Omit<ComponentProps<typeof TabGroup>, "children" | "defaultIndex" | "selectedIndex" | "onChange"> {
  tabs: TabItem[];
  children?: ReactNode;
  defaultIndex?: number;
  selectedIndex?: number;
  /**
   * Called with the new index and where the change comes from: `"tab"` for a tab (click or key), `"select"` for
   * the small-screen `<select>`. The second argument is additive: handlers taking only the index keep working.
   * With a `linkComponent`, a tab already routes through its link, so route in `onChange` only when `source` is
   * `"select"`.
   */
  onChange?: (index: number, details?: TabChangeDetails) => void;
  className?: string;
  tabListClassName?: string;
  tabClassName?: string;
  /**
   * Component rendering the tabs that have an `href`, typically a router link. Tabs without an `href`
   * render a `<button>`. With links, arrow keys only move focus; Enter, Space or a click activates the tab.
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
}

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
  ...otherProps
}) => {
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const isControlled = selectedIndex !== undefined;
  const currentIndex = isControlled ? selectedIndex : internalIndex;
  const LinkComponent = linkComponent ?? DefaultLink;

  const handleChange = (index: number, source: TabChangeSource) => {
    if (!isControlled) setInternalIndex(index);
    onChange?.(index, { source });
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
          <div className="relative">
            <select
              aria-label="Select a tab"
              className="col-start-1 row-start-1 w-full appearance-none rounded-md bg-white py-2 pr-8 pl-3 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-primary-600 focus-visible:outline-primary-600 focus:outline-none"
              value={currentIndex}
              onChange={(e) => handleChange(Number(e.target.value), "select")}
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
            className={twMerge(
              "border-b border-gray-200 -mb-px flex space-x-8 w-full justify-center",
              tabListClassName,
            )}
          >
            {tabs.map((tab) => (
              <Tab key={tab.id} disabled={tab.disabled} as={Fragment}>
                {({ selected }) => {
                  const className = twMerge(
                    selected
                      ? "border-primary-500 text-primary-600"
                      : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700",
                    tab.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
                    "border-b-2 px-4 py-4 text-sm font-medium whitespace-nowrap min-w-[100px] text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600",
                    tabClassName,
                  );
                  return tab.href ? (
                    <LinkComponent
                      href={tab.href}
                      className={className}
                      aria-disabled={tab.disabled}
                      onKeyDown={linkComponent ? activateLink : undefined}
                    >
                      {tab.name}
                    </LinkComponent>
                  ) : (
                    <button type="button" className={className} aria-disabled={tab.disabled}>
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
