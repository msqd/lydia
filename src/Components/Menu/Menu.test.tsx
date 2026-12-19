import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { LinkComponentType } from "../Navigation";
import { Menu, type MenuItemSpec } from "./Menu";

const items: MenuItemSpec[] = [
  { label: "Profile", href: "/profile" },
  { label: "Rename", onClick: vi.fn() },
  { label: "Delete", onClick: vi.fn() },
];

const setup = (props: Partial<React.ComponentProps<typeof Menu>> = {}) => {
  const user = userEvent.setup();
  render(<Menu trigger="Actions" items={items} {...props} />);
  return { user, trigger: screen.getByRole("button", { name: "Actions" }) };
};

/** The item Headless UI marks as current: focus stays on the menu, which points at it. */
const activeItem = () => {
  const id = screen.getByRole("menu").getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
};

/**
 * Opening runs an enter transition and focuses the first item a frame after the key: wait for it to
 * end, inside Testing Library's act-aware wait, before the next key.
 */
const opened = () =>
  waitFor(() => {
    expect(activeItem()).not.toBeNull();
    expect(screen.getByRole("menu")).not.toHaveAttribute("data-transition");
  });

/** Closing runs a leave transition before the panel leaves the document. */
const closed = () => waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

describe("Menu", () => {
  it("announces a menu button, closed", () => {
    const { trigger } = setup();

    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens on click with the items as menu items", async () => {
    const { user, trigger } = setup();

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Profile", "Rename", "Delete"]);
  });

  describe("keyboard", () => {
    const openByKey = async (props: Partial<React.ComponentProps<typeof Menu>> = {}, key = "{Enter}") => {
      const { user, trigger } = setup(props);
      await user.tab();
      await user.keyboard(key);
      await opened();
      return { user, trigger };
    };

    it("opens with Enter and focuses the first item", async () => {
      await openByKey();

      expect(screen.getByRole("menu")).toBeInTheDocument();
      expect(activeItem()).toHaveTextContent("Profile");
    });

    it("opens with Space", async () => {
      await openByKey({}, " ");

      expect(screen.getByRole("menu")).toBeInTheDocument();
      expect(activeItem()).toHaveTextContent("Profile");
    });

    it("opens with Arrow Down on the first item", async () => {
      await openByKey({}, "{ArrowDown}");

      expect(activeItem()).toHaveTextContent("Profile");
    });

    it("opens with Arrow Up on the last item", async () => {
      await openByKey({}, "{ArrowUp}");

      expect(activeItem()).toHaveTextContent("Delete");
    });

    it("moves with Arrow Down and Arrow Up", async () => {
      const { user } = await openByKey();

      await user.keyboard("{ArrowDown}");
      expect(activeItem()).toHaveTextContent("Rename");

      await user.keyboard("{ArrowUp}");
      expect(activeItem()).toHaveTextContent("Profile");
    });

    it("jumps to the ends with End and Home", async () => {
      const { user } = await openByKey();

      await user.keyboard("{End}");
      expect(activeItem()).toHaveTextContent("Delete");

      await user.keyboard("{Home}");
      expect(activeItem()).toHaveTextContent("Profile");
    });

    it("runs the focused item with Enter and closes", async () => {
      const onClick = vi.fn();
      const { user } = await openByKey({ items: [{ label: "Rename", onClick }] });

      await user.keyboard("{Enter}");
      await closed();

      expect(onClick).toHaveBeenCalledOnce();
    });

    it("runs the focused item with Space and closes", async () => {
      const onClick = vi.fn();
      const { user } = await openByKey({ items: [{ label: "Rename", onClick }] });

      await user.keyboard(" ");
      await closed();

      expect(onClick).toHaveBeenCalledOnce();
    });

    it("closes with Escape and returns the focus to the trigger", async () => {
      const { user, trigger } = await openByKey();

      await user.keyboard("{Escape}");
      await closed();

      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });
  });

  describe("items", () => {
    it("renders an item with an href as a link and runs its onClick", async () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
      const { user, trigger } = setup({ items: [{ label: "Profile", href: "/profile", onClick }] });

      await user.click(trigger);
      const item = screen.getByRole("menuitem", { name: "Profile" });
      expect(item).toHaveAttribute("href", "/profile");
      await user.click(item);

      expect(onClick).toHaveBeenCalledOnce();
    });

    it("renders the links through linkComponent", async () => {
      const Routed: LinkComponentType = ({ href, ...props }) => <a data-routed="" href={href} {...props} />;
      const { user, trigger } = setup({ linkComponent: Routed });

      await user.click(trigger);

      expect(screen.getByRole("menuitem", { name: "Profile" })).toHaveAttribute("data-routed");
    });
  });

  describe("absent or invalid values", () => {
    it("disables the trigger when items is empty", () => {
      const { trigger } = setup({ items: [] });

      expect(trigger).toBeDisabled();
    });

    it("disables the trigger when items is missing", () => {
      const { trigger } = setup({ items: undefined });

      expect(trigger).toBeDisabled();
    });

    it("disables an item with neither onClick nor href, and a click on it does nothing", async () => {
      const onClick = vi.fn();
      const { user, trigger } = setup({ items: [{ label: "Nothing" }, { label: "Rename", onClick }] });

      await user.click(trigger);
      const nothing = screen.getByRole("menuitem", { name: "Nothing" });

      expect(nothing).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByRole("menuitem", { name: "Rename" })).not.toHaveAttribute("aria-disabled");
      await user.click(nothing);
      expect(screen.getByRole("menu")).toBeInTheDocument();
      expect(onClick).not.toHaveBeenCalled();
    });

    it("skips a disabled item when moving with the keyboard", async () => {
      const { user } = setup({
        items: [{ label: "First", onClick: vi.fn() }, { label: "Nothing" }, { label: "Last", onClick: vi.fn() }],
      });
      await user.tab();
      await user.keyboard("{Enter}");
      await opened();

      await user.keyboard("{ArrowDown}");

      expect(activeItem()).toHaveTextContent("Last");
    });
  });

  describe("alignment", () => {
    it("lines the panel up with the trigger's left edge by default", async () => {
      const { user, trigger } = setup();
      await user.click(trigger);

      expect(screen.getByRole("menu")).toHaveClass("left-0");
    });

    it("lines the panel up with the trigger's right edge when aligned right", async () => {
      const { user, trigger } = setup({ align: "right" });
      await user.click(trigger);

      expect(screen.getByRole("menu")).toHaveClass("right-0");
    });
  });
});
