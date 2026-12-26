import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { expectListAtTrigger } from "../../Components/Inputs/Select/Select.play.samples";
import { NetworkMap } from "./NetworkMap";
import {
  crossingTopology,
  meshTopology,
  sampleTopology,
  sharedEntrypointTopology,
  unevenTopology,
} from "./NetworkMap.samples";
import { narrowFrameWidth } from "./System.samples";

const meta: Meta<typeof NetworkMap> = {
  title: "Elements/System/NetworkMap",
  component: NetworkMap,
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
type Story = StoryObj<typeof NetworkMap>;

/** The scroll box of the map: the element that holds the horizontal scrollbar. */
const scrollBox = (canvasElement: HTMLElement) => {
  const box = canvasElement.querySelector<HTMLElement>(".network-map-scroll");
  if (!box) throw new Error("No scroll box found");
  return box;
};

/**
 * No node covers another, no picker covers another or a node, and the middle of each picker is its own to click. Positions do not
 * depend on the width of the window.
 */
const nothingOverlaps: Story["play"] = async ({ canvasElement, args }) => {
  const box = scrollBox(canvasElement);
  const nodes = [...box.querySelectorAll<HTMLElement>(":scope > div > div.absolute[style*='height']")];
  const pickers = within(box).getAllByRole("button", { name: /Circuit breaker state/ });
  const { entrypoints, proxies, endpoints, connections } = args.topology as NonNullable<typeof args.topology>;
  await expect(nodes).toHaveLength(entrypoints.length + proxies.length + endpoints.length);
  await expect(pickers).toHaveLength(connections.filter((connection) => connection.type === "proxy-endpoint").length);

  const nodeRects = nodes.map((node) => node.getBoundingClientRect());
  const pickerRects = pickers.map((picker) => picker.getBoundingClientRect());
  const overlap = (a: DOMRect, b: DOMRect) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  for (const rects of [nodeRects, pickerRects]) {
    await expect(rects.flatMap((a, i) => rects.slice(i + 1).filter((b) => overlap(a, b)))).toEqual([]);
  }
  await expect(pickerRects.filter((picker) => nodeRects.some((node) => overlap(picker, node)))).toEqual([]);

  for (const picker of pickers) {
    picker.scrollIntoView({ block: "center", inline: "center" });
    const rect = picker.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await expect(picker.contains(hit)).toBe(true);
  }
};

/**
 * A frame the three columns fit in, whatever the width of the window. Not on the docs page, which plays no story: there
 * the map keeps the width of its preview and scrolls in its own box.
 */
const roomForTheMap: NonNullable<Story["decorators"]> = [
  (Story, { viewMode }) => (viewMode === "docs" ? Story() : <div style={{ width: 1200 }}>{Story()}</div>),
];

/** Where the map has room for its three columns, nothing scrolls and no scrollbar shows. */
export const Default: Story = {
  args: {},
  decorators: roomForTheMap,
  play: async ({ canvasElement }) => {
    const box = scrollBox(canvasElement);
    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);

    // Tab reaches the pickers from the top one down.
    const pickers = within(box).getAllByRole("button", { name: /Circuit breaker state/ });
    const reached: HTMLElement[] = [];
    for (let i = 0; i < pickers.length; i++) {
      await userEvent.tab();
      reached.push(document.activeElement as HTMLElement);
    }
    await expect(reached).toEqual(pickers);
    const tops = reached.map((picker) => picker.getBoundingClientRect().top);
    await expect(tops).toEqual([...tops].sort((a, b) => a - b));
  },
};

/** The sample's three services share a proxy: they are stacked around it, their pickers apart. */
export const SampleWithoutOverlap: Story = { play: nothingOverlaps };

export const TwoByTwo: Story = { args: { topology: meshTopology(2) }, play: nothingOverlaps };

/** Too many pickers for the room between the nodes: they stack from the first row down and the map grows. */
export const FiveByFive: Story = { args: { topology: meshTopology(5) }, play: nothingOverlaps };

export const CrossingEdges: Story = { args: { topology: crossingTopology }, play: nothingOverlaps };

export const SharedEntrypoint: Story = { args: { topology: sharedEntrypointTopology }, play: nothingOverlaps };

export const UnevenProxies: Story = { args: { topology: unevenTopology }, play: nothingOverlaps };

export const FullWidth: Story = {
  args: {},
  parameters: {
    layout: "fullscreen",
  },
};

export const Constrained: Story = {
  args: {},
  decorators: [
    (Story) => (
      <div style={{ maxWidth: "800px", margin: "20px auto" }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "padded",
  },
};

/** At a phone width the map scrolls sideways inside its box, and a visible scrollbar says so. */
export const Narrow: Story = {
  args: {},
  decorators: [(Story) => <div style={{ width: narrowFrameWidth }}>{Story()}</div>],
  tags: ["!autodocs"],
  play: async ({ canvasElement }) => {
    const box = scrollBox(canvasElement);
    const frame = canvasElement.firstElementChild as HTMLElement;
    await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
    // The scrollbar is the page's own (not an overlay one that fades) and it is sized.
    await expect(getComputedStyle(box, "::-webkit-scrollbar").height).toBe("8px");
    // The page does not scroll sideways.
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    // The first column starts at the card's content edge, no margin of its own.
    // The box sits in the card's unpadded inner div: the padding is the card's own, one level up.
    const card = box.parentElement?.parentElement as HTMLElement;
    const contentEdge = card.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(card).paddingLeft);
    const heading = within(box).getByText("Entrypoints");
    await expect(heading.getBoundingClientRect().left - contentEdge).toBeLessThanOrEqual(4);
    // Every node stays reachable by scrolling.
    box.scrollLeft = box.scrollWidth;
    await expect(within(box).getByText("Endpoints")).toBeInTheDocument();
  },
};

/**
 * The consumer refuses the change, or it fails: it passes no new topology, and the map still shows the state it had.
 * The callback here does nothing but record the request.
 */
export const RefusedChange: Story = {
  play: async ({ canvasElement, args }) => {
    const trigger = within(canvasElement).getAllByRole("button", { name: /Circuit breaker state/ })[0] as HTMLElement;
    const shown = trigger.textContent;
    // In a narrow window the picker starts out of view, where its list stays hidden.
    trigger.scrollIntoView({ block: "center", inline: "center" });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Open" }));

    await expect(args.onCircuitBreakerChange).toHaveBeenCalledTimes(1);
    await expect(args.onCircuitBreakerChange).toHaveBeenCalledWith(
      args.topology?.connections.find((connection) => connection.type === "proxy-endpoint"),
      "open",
    );
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(trigger).toHaveTextContent(shown ?? "");
  },
};

/** Without `onCircuitBreakerChange` there is no picker, and the scroll box is the tab stop. */
export const ReadOnly: Story = {
  args: { onCircuitBreakerChange: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    await expect(canvas.getAllByText(/^Circuit breaker state:/)).toHaveLength(4);
    await userEvent.tab();
    await expect(canvas.getByRole("group", { name: "Network map" })).toHaveFocus();
  },
};

/** The smallest width the map is checked at, narrower than `narrowFrameWidth`. */
const smallestWidth = 320;

const atSmallestWidth: Story = {
  decorators: [(Story) => <div style={{ width: smallestWidth }}>{Story()}</div>],
  tags: ["!autodocs"],
  play: async ({ canvasElement }) => {
    const box = scrollBox(canvasElement);
    await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
  },
};

export const SmallestWidth: Story = { ...atSmallestWidth };

export const ReadOnlySmallestWidth: Story = { ...atSmallestWidth, args: { onCircuitBreakerChange: undefined } };

const unknownTopology = (status: string) =>
  ({
    ...sampleTopology,
    endpoints: sampleTopology.endpoints.map((endpoint, i) => (i === 1 ? { ...endpoint, health: status } : endpoint)),
    connections: sampleTopology.connections.map((connection) =>
      connection.to === "svc-orders" ? { ...connection, circuitBreaker: { status, failureRate: 15.3 } } : connection,
    ),
  }) as typeof sampleTopology;

/** A health and a breaker state the map does not know: grey badges with the received text. */
export const UnknownStatus: Story = {
  args: { topology: unknownTopology("on fire") },
  decorators: roomForTheMap,
  play: nothingOverlaps,
};

/** A long text is cut: the node keeps its size, its name stays readable, and the picker keeps to its 100 px, give or take one. */
export const UnknownLongStatus: Story = {
  args: { topology: unknownTopology("failing-over-to-the-secondary-region") },
  decorators: roomForTheMap,
  play: async (context) => {
    await nothingOverlaps(context);
    const canvas = within(context.canvasElement);
    const node = canvas.getByText("User Service").closest(".absolute") as HTMLElement;
    await expect([node.offsetWidth, node.offsetHeight]).toEqual([220, 70]);
    await expect(node.scrollWidth).toBeLessThanOrEqual(node.clientWidth);
    const name = canvas.getByText("User Service");
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    for (const picker of canvas.getAllByRole("button", { name: /Circuit breaker state/ })) {
      await expect(picker.getBoundingClientRect().width).toBeLessThanOrEqual(101);
    }
  },
};

const viewports = {
  options: {
    phone: { name: "Phone, 390 px", styles: { width: "390px", height: "844px" } },
    desktop: { name: "Desktop, 1280 px", styles: { width: "1280px", height: "800px" } },
  },
};

const optionsTakeTheHit = async (list: HTMLElement) => {
  for (const option of within(list).getAllByRole("option")) {
    const rect = option.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await expect(option.contains(hit)).toBe(true);
  }
};

/** Each of the four state lists opens whole, outside the map's scroll box, whatever the width. */
const picksWithinTheScrollBox: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const box = scrollBox(canvasElement);
  // No band under the map: the box is as tall as the map inside it.
  const map = box.firstElementChild as HTMLElement;
  await expect(box.getBoundingClientRect().height - map.getBoundingClientRect().height).toBeLessThan(24);
  const triggers = canvas.getAllByRole("button", { name: /Circuit breaker state/ });
  await expect(triggers).toHaveLength(4);
  for (const trigger of triggers) {
    trigger.scrollIntoView({ block: "center", inline: "center" });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expect(box).not.toContainElement(list);
    await waitFor(() => {
      const rect = list.getBoundingClientRect();
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
    });
    await optionsTakeTheHit(list);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  }
};

export const PickerOpenPhone: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "phone" } },
  play: picksWithinTheScrollBox,
};

export const PickerOpenDesktop: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "desktop" } },
  play: picksWithinTheScrollBox,
};

/**
 * Scrolling the map sideways until the trigger leaves the box hides the open list: no option keeps the hit. Scrolled
 * back, the list shows again under its trigger.
 */
export const PickerHidesWhenScrolledOutPhone: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = scrollBox(canvasElement);
    const trigger = canvas.getAllByRole("button", { name: /Circuit breaker state/ })[0]!;
    trigger.scrollIntoView({ block: "center", inline: "center" });
    const scrolledIn = box.scrollLeft;
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    const rects = within(list)
      .getAllByRole("option")
      .map((option) => option.getBoundingClientRect());

    // Scroll the trigger out of the box without any pointer event, as a keyboard or a trackpad does.
    box.scrollLeft = 0;
    await waitFor(() =>
      expect(trigger.getBoundingClientRect().left).toBeGreaterThanOrEqual(box.getBoundingClientRect().right),
    );
    await waitFor(() => expect(list).not.toBeVisible());
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    // Neither where the options were, nor where the list now floats, outside the box.
    const now = [...list.querySelectorAll('[role="option"]')].map((option) => option.getBoundingClientRect());
    for (const rect of [...rects, ...now]) {
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await expect(hit?.closest('[role="option"]') ?? null).toBeNull();
    }

    box.scrollLeft = scrolledIn;
    await waitFor(() => expect(list).toBeVisible());
    await waitFor(() =>
      expect(Math.abs(list.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom)).toBeLessThan(12),
    );
    await optionsTakeTheHit(list);
  },
};

/**
 * A picker opened at the right edge of the map, partly visible, then the map scrolled sideways to several offsets, by
 * both ways: at each, the list is attached to its picker, under it, by the placement `expectListAtTrigger` names, and
 * fully on screen; never left behind where it opened. Out of view, it is hidden there; back, it shows there.
 */
const listFollowsPickerOnScroll: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const box = scrollBox(canvasElement);
  const trigger = canvas.getAllByRole("button", { name: /Circuit breaker state/ })[0]!;
  const shown = () => box.getBoundingClientRect().left + box.clientLeft + box.clientWidth;
  // 30 px of the picker show at the box's right edge.
  box.scrollLeft += trigger.getBoundingClientRect().left - (shown() - 30);
  await waitFor(() => expect(shown() - trigger.getBoundingClientRect().left).toBeCloseTo(30, 0));
  await userEvent.click(trigger);
  const list = await screen.findByRole("listbox");
  await expectListAtTrigger(list, trigger);
  const opened = box.scrollLeft;
  for (const delta of [-20, 74, 148, 30, -60, 0]) {
    box.scrollLeft = opened + delta;
    await waitFor(() => expect(box.scrollLeft).toBe(opened + delta));
    await expectListAtTrigger(list, trigger);
    const rect = list.getBoundingClientRect();
    await expect(rect.top).toBeGreaterThanOrEqual(0);
    await expect(rect.bottom).toBeLessThanOrEqual(document.documentElement.clientHeight);
    if (trigger.getBoundingClientRect().left < shown()) await waitFor(() => expect(list).toBeVisible());
  }
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
};

export const PickerFollowsScrollPhone: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "phone" } },
  play: listFollowsPickerOnScroll,
};

/** The desktop map, in a narrower card so that it scrolls sideways. */
export const PickerFollowsScrollDesktop: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "desktop" } },
  decorators: [(Story) => <div style={{ width: 640 }}>{Story()}</div>],
  play: listFollowsPickerOnScroll,
};

/** The sample with the first breaker's rate only: the others name their state. */
const partlyRated: typeof sampleTopology = {
  ...sampleTopology,
  connections: sampleTopology.connections.map((connection) =>
    connection.type === "proxy-endpoint" && connection.to !== "svc-payments"
      ? {
          ...connection,
          circuitBreaker: {
            status: ({ "svc-users": "closed", "svc-orders": "half-open" } as const)[connection.to] ?? "open",
          },
        }
      : connection,
  ),
};

/** No state's name is cut or wraps. */
const namesAreWhole = async (canvasElement: HTMLElement) => {
  for (const name of within(canvasElement).getAllByText(/^(Closed|Half-Open|Open)$/, { ignore: ".sr-only" })) {
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    await expect(name.getClientRects()).toHaveLength(1);
  }
};

export const WithoutRate: Story = {
  args: { topology: partlyRated },
  decorators: roomForTheMap,
  play: async (context) => {
    await nothingOverlaps(context);
    await namesAreWhole(context.canvasElement);
  },
};

export const WithoutRateReadOnly: Story = {
  args: { topology: partlyRated, onCircuitBreakerChange: undefined },
  decorators: roomForTheMap,
  play: async ({ canvasElement }) => {
    await namesAreWhole(canvasElement);
  },
};

/** The widest pickers, too many for the room between the nodes. */
export const WithoutRateStacked: Story = {
  args: {
    topology: {
      ...meshTopology(5),
      connections: meshTopology(5).connections.map((connection) =>
        connection.type === "proxy-endpoint"
          ? { ...connection, circuitBreaker: { status: "half-open" as const } }
          : connection,
      ),
    },
  },
  play: async (context) => {
    await nothingOverlaps(context);
    await namesAreWhole(context.canvasElement);
  },
};
