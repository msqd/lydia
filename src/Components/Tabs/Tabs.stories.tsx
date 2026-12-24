import { Button } from "@msqd/lydia/Components/Buttons";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { createContext, useContext, useState } from "react";
import { expect, fn, waitFor } from "storybook/test";
import type { LinkComponentType } from "../Navigation";
import { getTabPanelProps, TabPanel, Tabs } from "./Tabs";
import { isTabListShown, pressTab } from "./Tabs.play.samples";

const meta = {
  title: "Components/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  argTypes: {
    tabs: {
      control: "object",
      description: "List of tabs to display",
    },
    defaultIndex: {
      control: { type: "number", min: 0 },
      description: "Index of the default selected tab",
    },
    selectedIndex: {
      control: { type: "number", min: 0 },
      description: "Index of the selected tab (controlled mode)",
    },
    onChange: {
      action: "changed",
      description:
        'Called with the new index and `{ via: "tab" | "select" }`. With a `linkComponent`, route here only when `via` is `"select"`: a tab routes through its link. With a `linkComponent` and no `onChange`, the select follows the chosen tab\'s link; with an `onChange`, the select only calls it.',
    },
    linkComponent: {
      control: false,
      description:
        "Component rendering the tabs that have an `href`, typically a router link. Below 640 px, the select follows the link of the chosen tab unless `onChange` is given. It must call its `onClick` before navigating. Arrow keys only move focus; pass `manual={false}` to let them select (calling `onChange`) without navigating. A Ctrl or Cmd click still selects the tab in the current window (a middle click does not). Enter and Space carry their modifiers into the click; whether a modified Enter opens a new tab is the browser's call (Firefox may treat a dispatched click as a plain one). Tabs without an `href` render a button.",
    },
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

// Example data for stories
// Note: In a real application, tab href attributes can be used to
// navigate or preserve state in the URL. In Storybook, navigation is disabled
// to avoid disrupting the presentation interface.
const exampleTabs = [
  { id: "account", name: "My Account", href: "#account" },
  { id: "company", name: "Company", href: "#company" },
  { id: "team", name: "Team Members", href: "#team" },
  { id: "billing", name: "Billing", href: "#billing", disabled: true },
];

export const Default: Story = {
  args: {
    tabs: exampleTabs,
    onChange: fn(),
  },
  render: (args) => (
    <div>
      <Tabs {...args}>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">My Account</h3>
            <p className="mt-2 text-gray-700">Manage your account settings and preferences.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Company</h3>
            <p className="mt-2 text-gray-700">View and update your company information.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
            <p className="mt-2 text-gray-700">Manage your team members and their access permissions.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Billing</h3>
            <p className="mt-2 text-gray-700">Manage your subscription and payment information.</p>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  ),
};

export const WithCustomStyles: Story = {
  args: {
    tabs: exampleTabs,
    className: "border rounded-md bg-gray-50 p-4",
    tabListClassName: "bg-white rounded-md shadow-sm",
    tabClassName: "font-bold",
    onChange: fn(),
  },
  render: (args) => (
    <div>
      <Tabs {...args}>
        <TabPanel>
          <div className="p-4 rounded-lg bg-white">
            <h3 className="text-lg font-medium text-gray-900">My Account</h3>
            <p className="mt-2 text-gray-700">Manage your account settings and preferences.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-white">
            <h3 className="text-lg font-medium text-gray-900">Company</h3>
            <p className="mt-2 text-gray-700">View and update your company information.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-white">
            <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
            <p className="mt-2 text-gray-700">Manage your team members and their access permissions.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-white">
            <h3 className="text-lg font-medium text-gray-900">Billing</h3>
            <p className="mt-2 text-gray-700">Manage your subscription and payment information.</p>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  ),
};

export const WithDefaultIndex: Story = {
  args: {
    tabs: exampleTabs,
    defaultIndex: 2,
    onChange: fn(),
  },
  render: (args) => (
    <div>
      <Tabs {...args}>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">My Account</h3>
            <p className="mt-2 text-gray-700">Manage your account settings and preferences.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Company</h3>
            <p className="mt-2 text-gray-700">View and update your company information.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
            <p className="mt-2 text-gray-700">Manage your team members and their access permissions.</p>
          </div>
        </TabPanel>
        <TabPanel>
          <div className="p-4 rounded-lg bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Billing</h3>
            <p className="mt-2 text-gray-700">Manage your subscription and payment information.</p>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  ),
};

export const ControlledMode: Story = {
  args: { tabs: exampleTabs },
  render: () => {
    const [selectedTab, setSelectedTab] = useState(0);

    const handleTabChange = (index: number) => {
      setSelectedTab(index);
    };

    const changeTab = (index: number) => {
      setSelectedTab(index);
    };

    return (
      <div className="space-y-4">
        <div className="flex gap-2 justify-center">
          <Button onClick={() => changeTab(0)} disabled={selectedTab === 0} size="sm">
            Tab 1
          </Button>
          <Button onClick={() => changeTab(1)} disabled={selectedTab === 1} size="sm">
            Tab 2
          </Button>
          <Button onClick={() => changeTab(2)} disabled={selectedTab === 2} size="sm">
            Tab 3
          </Button>
        </div>

        <Tabs tabs={exampleTabs} selectedIndex={selectedTab} onChange={handleTabChange}>
          <TabPanel>
            <div className="p-4 rounded-lg bg-gray-50">
              <h3 className="text-lg font-medium text-gray-900">My Account</h3>
              <p className="mt-2 text-gray-700">Manage your account settings and preferences.</p>
              <p className="mt-2 text-gray-700">Selected index: {selectedTab}</p>
            </div>
          </TabPanel>
          <TabPanel>
            <div className="p-4 rounded-lg bg-gray-50">
              <h3 className="text-lg font-medium text-gray-900">Company</h3>
              <p className="mt-2 text-gray-700">View and update your company information.</p>
              <p className="mt-2 text-gray-700">Selected index: {selectedTab}</p>
            </div>
          </TabPanel>
          <TabPanel>
            <div className="p-4 rounded-lg bg-gray-50">
              <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
              <p className="mt-2 text-gray-700">Manage your team members and their access permissions.</p>
              <p className="mt-2 text-gray-700">Selected index: {selectedTab}</p>
            </div>
          </TabPanel>
          <TabPanel>
            <div className="p-4 rounded-lg bg-gray-50">
              <h3 className="text-lg font-medium text-gray-900">Billing</h3>
              <p className="mt-2 text-gray-700">Manage your subscription and payment information.</p>
              <p className="mt-2 text-gray-700">Selected index: {selectedTab}</p>
            </div>
          </TabPanel>
        </Tabs>
      </div>
    );
  },
};

const routeTabs = [
  { id: "overview", name: "Overview", href: "/system" },
  { id: "network", name: "Network", href: "/system/network" },
  { id: "storage", name: "Storage", href: "/system/storage" },
];

const buttonTabs = routeTabs.map(({ href: _href, ...tab }) => tab);

// Logged in the Actions panel, and asserted by the play functions: one call per navigation.
const onRoute = fn().mockName("route");

// The router owns the location: the link navigates through it, and `selectedIndex` derives from it.
const RouterContext = createContext<(href: string) => void>(onRoute);

// Stands in for the consumer's router link: it takes over the navigation instead of the browser.
const RoutedLink: LinkComponentType = ({ href, onClick, ...props }) => {
  const navigate = useContext(RouterContext);
  return (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
        navigate(href);
      }}
      {...props}
    />
  );
};

const routePanels = routeTabs.map((tab) => (
  <TabPanel key={tab.id}>
    <p className="p-4 rounded-lg bg-gray-50 text-gray-700">{tab.name} content</p>
  </TabPanel>
));

const useRoute = () => {
  const [route, setRoute] = useState(routeTabs[0]!.href);
  const navigate = (href: string) => {
    onRoute(href);
    setRoute(href);
  };
  return { route, navigate, selectedIndex: routeTabs.findIndex((tab) => tab.href === route) };
};

const RouteLabel = ({ route }: { route: string }) => (
  <p className="text-center text-xs text-gray-500">
    route: <code>{route}</code>
  </p>
);

/**
 * The router owns the location and `selectedIndex` derives from it. The link is the only thing that navigates:
 * a click, Enter or Space each navigate once through `linkComponent`, and `onChange` is not used for routing.
 * Arrow keys only move focus. Below 640 px the select follows the link of the chosen tab, since no `onChange` routes it.
 */
const RoutedTabs = () => {
  const { route, navigate, selectedIndex } = useRoute();
  return (
    <RouterContext value={navigate}>
      <div className="space-y-2">
        <Tabs tabs={routeTabs} selectedIndex={selectedIndex} linkComponent={RoutedLink}>
          {routePanels}
        </Tabs>
        <RouteLabel route={route} />
      </div>
    </RouterContext>
  );
};

export const RoutedLinks: Story = {
  args: { tabs: routeTabs },
  render: () => <RoutedTabs />,
  play: async ({ canvas, userEvent }) => {
    onRoute.mockClear();
    if (!isTabListShown()) {
      await expect(canvas.queryByRole("tab")).not.toBeInTheDocument();
      const select = canvas.getByRole("combobox", { name: "Select a tab" });
      await expect(select).toHaveDisplayValue("Overview");

      await userEvent.selectOptions(select, "Network");
      await expect(onRoute).toHaveBeenCalledTimes(1);
      await expect(onRoute).toHaveBeenLastCalledWith("/system/network");
      await expect(select).toHaveDisplayValue("Network");
      await expect(canvas.getByRole("tabpanel")).toHaveTextContent("Network content");
      await expect(canvas.getByText("/system/network")).toBeVisible();
      return;
    }
    const network = canvas.getByRole("tab", { name: "Network" });
    const storage = canvas.getByRole("tab", { name: "Storage" });

    await userEvent.click(network);
    await expect(onRoute).toHaveBeenCalledTimes(1);
    await expect(onRoute).toHaveBeenLastCalledWith("/system/network");
    await expect(network).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowRight}");
    await expect(storage).toHaveFocus();
    await expect(onRoute).toHaveBeenCalledTimes(1);

    await userEvent.keyboard("{Enter}");
    await expect(onRoute).toHaveBeenCalledTimes(2);
    await expect(onRoute).toHaveBeenLastCalledWith("/system/storage");
    await expect(storage).toHaveAttribute("aria-selected", "true");
    await expect(canvas.getByText("/system/storage")).toBeVisible();

    await userEvent.keyboard("{Home}");
    await userEvent.keyboard(" ");
    await expect(onRoute).toHaveBeenCalledTimes(3);
    await expect(onRoute).toHaveBeenLastCalledWith("/system");
  },
};

/**
 * On a small screen the tabs become a select. Without `onChange` it follows the tab's link; with one, the consumer
 * owns the select: `onChange` says where a change comes from, the consumer routes there only when `via` is
 * `"select"`, and the link alone routes a tab click, so nothing navigates twice.
 */
const SelectRoutedTabs = () => {
  const { route, navigate, selectedIndex } = useRoute();
  return (
    <RouterContext value={navigate}>
      <div className="space-y-2">
        <Tabs
          tabs={routeTabs}
          selectedIndex={selectedIndex}
          linkComponent={RoutedLink}
          onChange={(index, details) => {
            if (details?.via === "select") navigate(routeTabs[index]!.href);
          }}
        >
          {routePanels}
        </Tabs>
        <RouteLabel route={route} />
      </div>
    </RouterContext>
  );
};

// A phone width, pinned by the story: the test browser otherwise runs at 1200 px, where the tab list shows.
const narrow = { viewport: { value: "mobile1" } };

// A narrow variant first checks the select replaces the tab list, then runs the play of the story it repeats.
const playNarrow = (story: Story): NonNullable<Story["play"]> => {
  return async (context) => {
    await expect(isTabListShown()).toBe(false);
    await story.play?.(context);
  };
};

/** With an `onChange` that routes on `via === "select"`, a tab click still navigates once, through its link. */
export const RoutedLinksWithOnChange: Story = {
  args: { tabs: routeTabs },
  render: () => <SelectRoutedTabs />,
  play: async ({ canvas, userEvent }) => {
    await expect(isTabListShown()).toBe(true);
    onRoute.mockClear();

    await userEvent.click(canvas.getByRole("tab", { name: "Network" }));
    await expect(onRoute).toHaveBeenCalledTimes(1);
    await expect(onRoute).toHaveBeenLastCalledWith("/system/network");
    await expect(canvas.getByRole("tab", { name: "Network" })).toHaveAttribute("aria-selected", "true");
  },
};

export const RoutedSmallScreenSelect: Story = {
  args: { tabs: routeTabs },
  tags: ["!autodocs"],
  globals: narrow,
  render: () => <SelectRoutedTabs />,
  play: async ({ canvas, userEvent }) => {
    await expect(isTabListShown()).toBe(false);
    onRoute.mockClear();
    const select = canvas.getByRole("combobox", { name: "Select a tab" });

    await userEvent.selectOptions(select, "Network");
    await expect(onRoute).toHaveBeenCalledTimes(1);
    await expect(onRoute).toHaveBeenLastCalledWith("/system/network");

    await userEvent.selectOptions(select, "Storage");
    await expect(onRoute).toHaveBeenCalledTimes(2);
    await expect(onRoute).toHaveBeenLastCalledWith("/system/storage");
    await expect(canvas.getByText("/system/storage")).toBeVisible();
    await expect(select).toHaveDisplayValue("Storage");
  },
};

/** Tabs without an `href` are buttons: they add no history entry and need no router. */
export const ButtonTabs: Story = {
  args: { tabs: buttonTabs },
  render: (args) => <Tabs {...args}>{routePanels}</Tabs>,
  play: async ({ canvas, userEvent }) => {
    if (!isTabListShown()) {
      await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Select a tab" }), "Storage");
      await expect(canvas.getByRole("combobox", { name: "Select a tab" })).toHaveDisplayValue("Storage");
      return;
    }
    const tab = canvas.getByRole("tab", { name: "Storage" });
    await expect(tab.tagName).toBe("BUTTON");
    const length = window.history.length;
    await userEvent.click(tab);
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(window.history.length).toBe(length);
  },
};

const expectVisibleFocusRing = async (tab: HTMLElement) => {
  await waitFor(() => expect(tab).toHaveFocus());
  await expect(getComputedStyle(tab).outlineStyle).not.toBe("none");
  await expect(Number.parseFloat(getComputedStyle(tab).outlineWidth)).toBeGreaterThan(0);
};

/** A link tab reached with the keyboard shows a focus ring. */
export const FocusedLinkTab: Story = {
  args: { tabs: routeTabs },
  render: (args) => (
    <Tabs {...args} linkComponent={RoutedLink}>
      {routePanels}
    </Tabs>
  ),
  play: async ({ canvas, userEvent }) => {
    if (!isTabListShown()) return;
    await userEvent.tab();
    await expectVisibleFocusRing(canvas.getByRole("tab", { name: "Overview" }));
  },
};

/** A button tab reached with the keyboard shows the same focus ring. */
export const FocusedButtonTab: Story = {
  args: { tabs: buttonTabs },
  render: (args) => <Tabs {...args}>{routePanels}</Tabs>,
  play: async ({ canvas, userEvent }) => {
    if (!isTabListShown()) return;
    await userEvent.tab();
    await expectVisibleFocusRing(canvas.getByRole("tab", { name: "Overview" }));
  },
};

const ExternalPanels = () => {
  const [index, setIndex] = useState(0);
  const idPrefix = "external";
  const tab = buttonTabs[index]!;
  return (
    <div>
      <Tabs tabs={buttonTabs} idPrefix={idPrefix} aria-label="System views" selectedIndex={index} onChange={setIndex} />
      <div {...getTabPanelProps(idPrefix, tab.id)} className="mt-4 rounded-lg bg-gray-50 p-4">
        {tab.name} content, rendered outside Tabs.
      </div>
    </div>
  );
};

/** Panels rendered by the page: `idPrefix` and `getTabPanelProps` link each panel to its tab. */
export const ExternalPanel: Story = {
  args: { tabs: buttonTabs },
  render: () => <ExternalPanels />,
  play: async ({ canvas, userEvent }) => {
    if (isTabListShown()) await expect(canvas.getByRole("tablist", { name: "System views" })).toBeVisible();
    await expect(canvas.getByRole("tabpanel", { name: "Overview" })).toBeVisible();

    if (isTabListShown()) {
      const network = canvas.getByRole("tab", { name: "Network" });
      await expect(network).toHaveAttribute("aria-controls", "external-panel-network");
      await userEvent.click(network);
    } else {
      await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Select a tab" }), "Network");
    }
    await expect(canvas.getByRole("tabpanel", { name: "Network" })).toHaveAttribute("id", "external-panel-network");
  },
};

export const RoutedLinksNarrow: Story = {
  ...RoutedLinks,
  tags: ["!autodocs"],
  globals: narrow,
  play: playNarrow(RoutedLinks),
};

export const ButtonTabsNarrow: Story = {
  ...ButtonTabs,
  tags: ["!autodocs"],
  globals: narrow,
  play: playNarrow(ButtonTabs),
};

export const ExternalPanelNarrow: Story = {
  ...ExternalPanel,
  tags: ["!autodocs"],
  globals: narrow,
  play: playNarrow(ExternalPanel),
};

const outlineOf = (element: Element) => {
  const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(element);
  return { outlineStyle, outlineWidth, outlineOffset, outlineColor };
};

// A theme colour, as `getComputedStyle` reports it.
const themeColor = (name: string) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.color = `var(${name})`;
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
};

/**
 * The small-screen select reached with the keyboard keeps its gray border, the outline it draws on itself, and shows
 * the focus ring of the desktop tabs around it, drawn by its container.
 */
export const FocusedSmallScreenSelect: Story = {
  ...Default,
  tags: ["!autodocs"],
  parameters: {
    layout: "fullscreen",
    viewport: { options: { phone: { name: "Phone", styles: { width: "375px", height: "812px" } } } },
  },
  // The 16 px of a page's padding, on each side.
  decorators: [
    (Story) => (
      <div className="p-4">
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: "phone" } },
  play: async ({ canvas }) => {
    await expect(window.innerWidth).toBe(375);
    const select = canvas.getByRole("combobox", { name: "Select a tab" });
    const container = select.parentElement as HTMLElement;
    const border = {
      outlineStyle: "solid",
      outlineWidth: "1px",
      outlineOffset: "-1px",
      outlineColor: themeColor("--color-gray-300"),
    };
    const size = () => {
      const { width, height } = select.getBoundingClientRect();
      return { width, height };
    };
    await expect(outlineOf(select)).toEqual(border);
    await expect(outlineOf(container).outlineStyle).toBe("none");
    await expect(size()).toEqual({ width: 343, height: 40 });

    await pressTab();
    await waitFor(() => expect(select).toHaveFocus());
    await expect(outlineOf(select)).toEqual(border);
    await expect(outlineOf(container)).toEqual({
      outlineStyle: "solid",
      outlineWidth: "2px",
      outlineOffset: "2px",
      outlineColor: themeColor("--color-primary-600"),
    });
    await expect(size()).toEqual({ width: 343, height: 40 });

    // The ring follows the box of the select, and nothing around it clips it.
    await expect(container.getBoundingClientRect()).toEqual(select.getBoundingClientRect());
    for (let element = container.parentElement; element; element = element.parentElement) {
      await expect(getComputedStyle(element).overflow).toBe("visible");
    }
  },
};
