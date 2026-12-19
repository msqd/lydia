import { Menu as HeadlessMenu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import type { MouseEventHandler, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { buttonClassName } from "../Buttons/buttonClassName";
import { DefaultLink, type LinkComponentType } from "../Navigation";

export interface MenuItemSpec {
  label: string;
  /** Runs when the item is chosen. With `href`, it runs on the link's click. */
  onClick?: MouseEventHandler<HTMLElement>;
  /** Makes the item a link. */
  href?: string;
}

export interface MenuProps {
  /** What the trigger shows. It names the trigger for assistive technology, so give it text. */
  trigger: ReactNode;
  /**
   * The actions. Empty or missing, the trigger is disabled: a menu with nothing in it is not
   * announced as one that opens. An item with neither `onClick` nor `href` is disabled.
   */
  items?: MenuItemSpec[];
  /** The side of the trigger the panel lines up with. */
  align?: "left" | "right";
  /** Replaces the trigger's default look (a secondary button), for a trigger that is not a button, like an avatar. */
  triggerClassName?: string;
  /** Component rendering the items that have an `href`. Plain anchors by default. */
  linkComponent?: LinkComponentType;
}

const itemClassName =
  "block w-full rounded-md px-3 py-2 text-left text-sm text-gray-700 cursor-pointer " +
  "data-focus:bg-primary-50 data-focus:text-primary-900 data-focus:outline-hidden " +
  "data-disabled:cursor-not-allowed data-disabled:text-gray-400 data-disabled:data-focus:bg-transparent";

const alignClassNames = {
  left: "left-0 origin-top-left",
  right: "right-0 origin-top-right",
};

export function Menu({
  trigger,
  items = [],
  align = "left",
  triggerClassName,
  linkComponent: LinkComponent = DefaultLink,
}: MenuProps) {
  return (
    <HeadlessMenu as="div" className="relative inline-block">
      <MenuButton
        disabled={items.length === 0}
        className={triggerClassName ?? buttonClassName({ variant: "secondary" })}
      >
        {trigger}
      </MenuButton>
      <MenuItems
        transition
        className={twMerge(
          "absolute z-10 mt-2 min-w-48 rounded-md border border-gray-200 bg-white p-1 shadow-md transition focus:outline-hidden",
          "data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in",
          alignClassNames[align],
        )}
      >
        {items.map(({ label, onClick, href }) => (
          <MenuItem key={label} disabled={!onClick && !href}>
            {href !== undefined ? (
              <LinkComponent href={href} onClick={onClick} className={itemClassName}>
                {label}
              </LinkComponent>
            ) : (
              <button type="button" onClick={onClick} className={itemClassName}>
                {label}
              </button>
            )}
          </MenuItem>
        ))}
      </MenuItems>
    </HeadlessMenu>
  );
}
