import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { type LinkComponentType, NavBar } from "./NavBar";

describe("NavBar", () => {
  it("draws only the lydia brand when given nothing", () => {
    render(<NavBar />);

    expect(screen.getByRole("link", { name: "lydia" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByTestId("navbar").querySelectorAll("a")).toHaveLength(1);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders custom brand as string", () => {
    render(<NavBar brand="Custom Brand" />);

    const brandName = screen.getByText("Custom Brand");
    expect(brandName).toBeInTheDocument();
  });

  it("renders custom brand component", () => {
    const CustomBrand = () => <div data-testid="custom-brand">Custom Brand Component</div>;
    render(<NavBar brand={<CustomBrand />} />);

    const customBrand = screen.getByTestId("custom-brand");
    expect(customBrand).toBeInTheDocument();
    expect(screen.queryByText("lydia")).not.toBeInTheDocument();
  });

  it("renders navigation items", () => {
    const navigation = [
      { name: "Overview", href: "#", current: true },
      { name: "Transactions", href: "#", current: false },
    ];

    render(<NavBar navigation={navigation} />);

    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Transactions")).toBeInTheDocument();
  });

  it("accepts user information via props", () => {
    const user = {
      name: "Test User",
      email: "test@example.com",
    };

    render(<NavBar user={user} />);

    // Check that the user menu button is present
    const userMenuButton = screen.getByRole("button", { name: "Open user menu" });
    expect(userMenuButton).toBeInTheDocument();
  });

  it("renders custom logo component", () => {
    const CustomLogo = () => <div data-testid="custom-logo">Custom Logo Component</div>;
    render(<NavBar logo={<CustomLogo />} />);

    const customLogo = screen.getByTestId("custom-logo");
    expect(customLogo).toBeInTheDocument();
  });

  it("renders user avatar and settings button when signed in", () => {
    render(<NavBar user={{ name: "Test User", email: "test@example.com" }} onSettings={vi.fn()} />);

    // Check that the user menu button is present
    const userMenuButton = screen.getByRole("button", { name: "Open user menu" });
    expect(userMenuButton).toBeInTheDocument();

    // Check that the settings button is present
    const settingsButton = screen.getByRole("button", { name: "Settings" });
    expect(settingsButton).toBeInTheDocument();
  });

  it("draws no settings control when there is nothing behind it", () => {
    render(<NavBar />);

    // Same argument the bar already makes about `user`: a placeholder is
    // indistinguishable from the real thing to whoever reaches for it. A cog
    // that names itself "Settings", takes a tab stop and does nothing is worse
    // than absent, because absent is at least honest.
    expect(screen.queryByRole("button", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("opens the settings it was given", () => {
    const onSettings = vi.fn();
    render(<NavBar onSettings={onSettings} />);

    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    expect(onSettings).toHaveBeenCalledOnce();
  });

  // Name, email and the user navigation live in the mobile panel, which headlessui only
  // renders once opened. Asserting on them without opening it passes for the wrong reason.
  const openMobileMenu = () => fireEvent.click(screen.getByRole("button", { name: "Open main menu" }));

  it("shows the name and email it was given", () => {
    render(<NavBar user={{ name: "Ada Lovelace", email: "ada@example.com" }} />);
    openMobileMenu();

    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["empty", ""],
    ["blank", "  \t\n "],
    ["made of Unicode spaces", "\u00a0\u3000"],
    ["a number", 42 as unknown as string],
  ])("shows the name alone when the email is %s", (_, email) => {
    render(<NavBar user={{ name: "Ada Lovelace", email }} />);
    openMobileMenu();

    const identity = screen.getByText("Ada Lovelace").parentElement;
    expect(identity?.children).toHaveLength(1);
    expect(identity).toHaveTextContent(/^Ada Lovelace$/);
  });

  it("draws neither the name nor the email on the bar itself", () => {
    render(<NavBar user={{ name: "Ada Lovelace", email: "ada@example.com" }} />);

    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
    expect(screen.queryByText("ada@example.com")).not.toBeInTheDocument();
  });

  it("invents no identity when no user is given", () => {
    render(<NavBar />);

    expect(screen.queryByRole("button", { name: "Open user menu" })).not.toBeInTheDocument();
    expect(screen.queryByText("Tom Cook")).not.toBeInTheDocument();
    expect(screen.queryByText(/@example\.com/)).not.toBeInTheDocument();
  });

  it("keeps the bar usable when signed out", () => {
    render(<NavBar navigation={[{ name: "Overview", href: "/" }]} onSettings={vi.fn()} />);

    // The bar is a navbar with its navigation and settings, not a truncated one. Being signed
    // out costs it an identity and nothing else -- the settings are the consumer's, not the
    // user's, so they survive having nobody signed in.
    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByText("Overview")).toBeInTheDocument();
  });

  it("offers no user menu entries when signed out", () => {
    render(
      <NavBar
        navigation={[{ name: "Overview", href: "/" }]}
        userNavigation={[{ name: "Sign out", href: "/logout" }]}
      />,
    );
    openMobileMenu();

    // The navigation itself is still there, so this is not asserting an empty panel.
    expect(screen.getAllByText("Overview").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sign out")).not.toBeInTheDocument();
  });

  it("invents no user menu entries for a signed-in user", () => {
    render(<NavBar user={{ name: "Ada Lovelace", email: "ada@example.com" }} />);
    openMobileMenu();

    expect(screen.queryByText("Sign out")).not.toBeInTheDocument();
    expect(screen.queryByText("Your Profile")).not.toBeInTheDocument();
  });

  describe("items", () => {
    const user = { name: "Ada Lovelace", email: "ada@example.com" };
    const RoutedLink: LinkComponentType = ({ href, ...props }) => <a data-routed="" href={href} {...props} />;

    it("routes a user item through linkComponent and runs its onClick, in the desktop menu", () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
      render(
        <NavBar
          user={user}
          userNavigation={[{ name: "Sign out", href: "/logout", onClick }]}
          linkComponent={RoutedLink}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Open user menu" }));
      const item = screen.getByRole("menuitem", { name: "Sign out" });
      expect(item).toHaveAttribute("data-routed");
      fireEvent.click(item);

      expect(onClick).toHaveBeenCalledOnce();
    });

    it("disables the user menu button of a signed-in user with no userNavigation", () => {
      render(<NavBar user={user} />);

      expect(screen.getByRole("button", { name: "Open user menu" })).toBeDisabled();
    });

    it("keeps the user menu button enabled when userNavigation has items", () => {
      render(<NavBar user={user} userNavigation={[{ name: "Sign out", href: "/logout" }]} />);

      expect(screen.getByRole("button", { name: "Open user menu" })).toBeEnabled();
    });

    it("shows the not-allowed cursor on the disabled user menu button", () => {
      render(<NavBar user={user} />);

      expect(screen.getByRole("button", { name: "Open user menu" })).toHaveClass("data-disabled:cursor-not-allowed");
    });

    it("opens the user menu by keyboard and reaches each item", async () => {
      const keys = userEvent.setup();
      render(
        <NavBar
          user={user}
          userNavigation={[
            { name: "Your Profile", href: "/profile" },
            { name: "Settings", href: "/settings" },
            { name: "Sign out", href: "/logout" },
          ]}
        />,
      );
      const menuButton = screen.getByRole("button", { name: "Open user menu" });
      const activeItem = () => {
        const id = screen.getByRole("menu").getAttribute("aria-activedescendant");
        return id ? document.getElementById(id) : null;
      };

      await keys.tab();
      await keys.tab();
      expect(menuButton).toHaveFocus();
      await keys.keyboard("{Enter}");
      await waitFor(() => {
        expect(activeItem()).not.toBeNull();
        expect(screen.getByRole("menu")).not.toHaveAttribute("data-transition");
      });

      expect(activeItem()).toHaveTextContent("Your Profile");
      await keys.keyboard("{ArrowDown}");
      expect(activeItem()).toHaveTextContent("Settings");
      await keys.keyboard("{ArrowDown}");
      expect(activeItem()).toHaveTextContent("Sign out");
      expect(activeItem()).toHaveAttribute("href", "/logout");
    });

    it("routes a user item through linkComponent and runs its onClick, in the mobile menu", () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
      render(
        <NavBar
          user={user}
          userNavigation={[{ name: "Sign out", href: "/logout", onClick }]}
          linkComponent={RoutedLink}
        />,
      );

      openMobileMenu();
      const item = screen.getByRole("link", { name: "Sign out" });
      expect(item).toHaveAttribute("data-routed");
      expect(item).toHaveAttribute("href", "/logout");
      fireEvent.click(item);

      expect(onClick).toHaveBeenCalledOnce();
    });

    it("routes navigation items through linkComponent and runs their onClick, desktop and mobile", () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
      render(<NavBar navigation={[{ name: "Overview", href: "/", onClick }]} linkComponent={RoutedLink} />);

      const [desktop] = screen.getAllByRole("link", { name: "Overview" });
      expect(desktop).toHaveAttribute("data-routed");
      fireEvent.click(desktop!);
      expect(onClick).toHaveBeenCalledTimes(1);

      openMobileMenu();
      const mobile = screen.getAllByRole("link", { name: "Overview" })[1]!;
      expect(mobile).toHaveAttribute("data-routed");
      fireEvent.click(mobile);
      expect(onClick).toHaveBeenCalledTimes(2);
    });
  });
});

/*
 * The mobile menu button is the third control on this bar that could name
 * itself and do nothing.
 *
 * `user` and `onSettings` are both drawn only when there is something behind
 * them, for a reason the component states in its own docs: a control that
 * announces itself and does nothing is indistinguishable from a working one to
 * whoever reaches for it. The hamburger was drawn unconditionally, so a
 * consumer with no navigation and no user -- a single-screen application, which
 * is exactly what `navigation={[]}` is for -- shipped an "Open main menu"
 * button on every narrow viewport that opened an empty panel.
 */
describe("NavBar with nothing in its menu", () => {
  it("draws no menu button when there is no navigation and no user", () => {
    render(<NavBar navigation={[]} />);

    expect(screen.queryByRole("button", { name: "Open main menu" })).not.toBeInTheDocument();
  });

  it("still draws it for navigation alone", () => {
    render(<NavBar navigation={[{ name: "Overview", href: "/" }]} />);

    expect(screen.getByRole("button", { name: "Open main menu" })).toBeInTheDocument();
  });

  it("still draws it for a signed-in user alone", () => {
    // The panel carries the name, email and user navigation, so a user is
    // something to open even with no navigation at all.
    render(<NavBar navigation={[]} user={{ name: "Ada Lovelace", email: "ada@example.com" }} />);

    expect(screen.getByRole("button", { name: "Open main menu" })).toBeInTheDocument();
  });

  it("keeps the bar itself, and the settings on it", () => {
    // Losing the menu costs the bar nothing else: the brand still shows, and
    // settings are the consumer's rather than the menu's.
    render(<NavBar navigation={[]} onSettings={vi.fn()} />);

    expect(screen.getByTestId("navbar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });

  /**
   * The home link is named by the brand it shows, not by a label nobody sees:
   * "Go to homepage" over a visible brand left a speech user with no words
   * to reach it by (WCAG 2.5.3, axe `label-content-name-mismatch`).
   */
  it("names the home link by the brand it shows", () => {
    render(<NavBar brand="Acme" />);

    expect(screen.getByRole("link", { name: /Acme/ })).toHaveAttribute("href", "/");
  });

  /**
   * The logo mark beside the brand says the brand again when it carries an alt
   * (axe `image-redundant-alt`). The brand names the link; the mark is decoration.
   */
  it("names the home link once, by its brand", () => {
    render(<NavBar brand="Acme" logo={<img src="logo.svg" alt="Acme" />} />);
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
  });
});
