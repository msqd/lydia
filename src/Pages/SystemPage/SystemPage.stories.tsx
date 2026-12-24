import { isTabListShown } from "@msqd/lydia/Components/Tabs/Tabs.play.samples";
import { sampleTopology } from "@msqd/lydia/Elements/System/NetworkMap.samples";
import {
  narrowFrameWidth,
  sampleDependencies,
  sampleSettings,
  sampleStorage,
} from "@msqd/lydia/Elements/System/System.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { SystemPage, type SystemTab } from "./SystemPage";

const meta: Meta<typeof SystemPage> = {
  title: "Pages/SystemPage",
  component: SystemPage,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    topology: sampleTopology,
    onCircuitBreakerChange: fn(),
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof SystemPage>;

export const Default: Story = {
  args: {},
};

export const WithCustomClass: Story = {
  args: {
    className: "bg-gray-50 p-4",
  },
};

const allViews = { settings: sampleSettings, storage: sampleStorage, dependencies: sampleDependencies };

export const WithTabs: Story = {
  args: allViews,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    if (isTabListShown()) {
      await expect(canvas.getAllByRole("tab")).toHaveLength(4);
      canvas.getByRole("tab", { name: "Topology" }).focus();
      await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    } else {
      await expect(canvas.getByRole("combobox", { name: "System views" }).querySelectorAll("option")).toHaveLength(4);
      await userEvent.selectOptions(canvas.getByRole("combobox", { name: "System views" }), "Storage");
    }
    await expect(canvas.getByRole("tabpanel", { name: "Storage" })).toBeVisible();
  },
};

export const SettingsTab: Story = { args: { ...allViews, selectedTab: "settings" } };

export const StorageTab: Story = { args: { ...allViews, selectedTab: "storage" } };

export const DependenciesTab: Story = { args: { ...allViews, selectedTab: "dependencies" } };

export const OnlyStorage: Story = { args: { storage: sampleStorage } };

const emptyViews = { storage: { backend: "SQLite", url: "sqlite:///harp.db", counts: {} }, dependencies: [] };

export const EmptyStorage: Story = {
  args: { ...emptyViews, selectedTab: "storage" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No stored items")).toBeVisible();
  },
};

export const EmptyDependencies: Story = {
  args: { ...emptyViews, selectedTab: "dependencies" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No dependencies")).toBeVisible();
  },
};

/** A 390 px phone, the width the topology map is held to. */
const onAPhone = {
  parameters: { viewport: { options: { phone: { name: "Phone", styles: { width: "390px", height: "844px" } } } } },
  globals: { viewport: { value: "phone" } },
  tags: ["!autodocs"],
} satisfies Story;

export const Narrow: Story = {
  ...onAPhone,
  args: allViews,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(window.innerWidth).toBe(narrowFrameWidth);
    await expect(canvas.getByRole("combobox", { name: "System views" })).toBeVisible();
    await expect(canvas.queryByRole("tablist")).toBeNull();
    const page = document.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};

export const Controlled: Story = {
  args: allViews,
  render: (args) => {
    const [tab, setTab] = useState<SystemTab>("dependencies");
    return <SystemPage {...args} selectedTab={tab} onSelectTab={setTab} />;
  },
};

/** At a phone width a select replaces the tab list; the test browser otherwise runs at 1200 px. */
export const WithTabsNarrow: Story = {
  ...WithTabs,
  tags: ["!autodocs"],
  globals: { viewport: { value: "mobile1" } },
  play: async (context) => {
    await expect(isTabListShown()).toBe(false);
    await WithTabs.play?.(context);
  },
};

/** On a phone the map scrolls inside its box, the page does not. */
export const TopologyNarrow: Story = {
  ...onAPhone,
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(narrowFrameWidth);
    const page = document.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
    const box = canvasElement.querySelector<HTMLElement>(".network-map-scroll");
    await expect(box?.scrollWidth).toBeGreaterThan(box?.clientWidth ?? 0);
  },
};
