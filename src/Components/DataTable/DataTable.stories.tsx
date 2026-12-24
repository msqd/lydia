import type { Meta, StoryObj } from "@storybook/react-vite";
import React from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";
import { Checkbox } from "../Inputs/Checkbox";
import { Select } from "../Inputs/Select";
import type { BaseRow, Column } from "./DataTable";
import { columnsFor, DataTable } from "./DataTable";

interface Musician extends BaseRow {
  firstName: string;
  lastName: string;
  instrument: string;
  country: string;
}

const musicians: Musician[] = [
  {
    firstName: "John",
    lastName: "Coltrane",
    instrument: "Saxophone",
    country: "USA",
  },
  {
    firstName: "Miles",
    lastName: "Davis",
    instrument: "Trumpet",
    country: "USA",
  },
  {
    firstName: "Thelonious",
    lastName: "Monk",
    instrument: "Piano",
    country: "USA",
  },
  {
    firstName: "Charles",
    lastName: "Mingus",
    instrument: "Double Bass",
    country: "USA",
  },
];

const musicianColumn = columnsFor<Musician>();

const musicianTypes = {
  firstName: { label: "First name" },
  lastName: { label: "Last name" },
  instrument: { label: "Instrument" },
  country: { label: "Country" },
} satisfies Record<string, Column<Musician, unknown>>;

const meta = {
  title: "Components/DataTable/DataTable",
  component: DataTable<Musician>,
  tags: ["autodocs"],
  args: {
    rows: musicians,
    types: musicianTypes,
    columns: ["firstName", "lastName", "instrument", "country"],
    rowKey: "firstName",
  },
  argTypes: {
    rows: {
      description: "Array of data objects to be displayed in the table",
      control: { type: "object" },
    },
    types: {
      description: "Configuration for each column",
      control: { type: "object" },
    },
    columns: {
      description: "Array of column keys to display (in order)",
      control: { type: "object" },
    },
    onRowClick: {
      description: "Function to call when a row is clicked",
      action: "row clicked",
    },
    selected: {
      description: "Currently selected row",
      control: { type: "object" },
    },
    rowKey: {
      description: "Property used to identify rows for selection",
      control: { type: "text" },
    },
  },
} satisfies Meta<typeof DataTable<Musician>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithSelection: Story = {
  args: {
    selected: musicians[2],
    rowKey: "firstName",
    onRowClick: (row: unknown) => console.log("Row clicked:", row),
  },
};

export const InteractiveSelection: Story = {
  render: () => {
    const [selectedMusician, setSelectedMusician] = React.useState<Musician>(musicians[0]!);

    return (
      <div>
        <p className="mb-4">
          <strong>Selected musician:</strong> {selectedMusician.firstName} {selectedMusician.lastName}
        </p>
        <DataTable
          rows={musicians}
          types={musicianTypes}
          columns={["firstName", "lastName", "instrument", "country"]}
          selected={selectedMusician}
          rowKey="firstName"
          onRowClick={(row) => setSelectedMusician(row as Musician)}
        />
      </div>
    );
  },
};

// Selection driven from the keyboard alone, which is the one way this table
// could not be operated before.
export const KeyboardSelection: Story = {
  render: () => {
    const [selectedMusician, setSelectedMusician] = React.useState<Musician | undefined>(undefined);

    return (
      <div>
        <p className="mb-4 text-sm text-gray-600">
          Put the mouse down. <kbd>Tab</kbd> reaches the table — once, not once per row — then <kbd>↑</kbd> <kbd>↓</kbd>{" "}
          <kbd>Home</kbd> <kbd>End</kbd> move between rows and <kbd>Enter</kbd> or <kbd>Space</kbd> chooses one. Tab
          again and the table is behind you; come back and focus returns to the row you chose, not to the top.
        </p>
        <p className="mb-4">
          <strong>Selected musician:</strong>{" "}
          {selectedMusician ? `${selectedMusician.firstName} ${selectedMusician.lastName}` : "none yet"}
        </p>
        <DataTable
          rows={musicians}
          types={musicianTypes}
          columns={["firstName", "lastName", "instrument", "country"]}
          selected={selectedMusician}
          rowKey="firstName"
          onRowClick={(row) => setSelectedMusician(row as Musician)}
        />
        <p className="mt-6 text-sm text-gray-600">
          The same table without <code>onRowClick</code>: no tab stop, no pointer cursor, and it stays a plain table
          rather than announcing itself as a grid nobody can operate.
        </p>
        <DataTable
          rows={musicians}
          types={musicianTypes}
          columns={["firstName", "lastName", "instrument", "country"]}
        />
      </div>
    );
  },
};

export const ControlsInRows: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "A control, and the label of one, acts on its own, while a click elsewhere in the row, the caption included, opens the row.",
      },
    },
  },
  args: {
    "aria-label": "Musicians",
    onRowClick: (row: unknown) => console.log("Row clicked:", row),
    columns: ["firstName", "lastName", "instrument", "country"],
    types: {
      ...musicianTypes,
      country: musicianColumn({
        label: "Controls",
        get: (row) => row,
        format: (musician) => (
          <div className="flex items-center gap-x-4">
            <a href="#profile" className="text-blue-600 underline">
              Profile
            </a>
            <button type="button" className="rounded border border-gray-300 px-2 py-1 text-sm">
              Follow
            </button>
            <Checkbox
              name={`favourite-${musician.firstName}`}
              label="Favourite"
              containerProps={{ className: "w-auto" }}
            />
            {/* biome-ignore lint/a11y/noLabelWithoutControl: a caption with no control is the case shown: the row opens */}
            <label className="text-sm text-gray-600">Caption</label>
          </div>
        ),
      }),
    },
  },
  // The controls beside the checkbox get their own click: the checkbox's label overlay stays on its own row.
  play: async ({ canvasElement }) => {
    const row = within(canvasElement).getAllByRole("row")[1]!;
    const box = within(row).getByRole("checkbox", { name: "Favourite" });
    const atCentre = (element: Element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2);
    };
    const follow = within(row).getByRole("button", { name: "Follow" });
    await expect(atCentre(follow)).toBe(follow);
    const profile = within(row).getByRole("link", { name: "Profile" });
    await expect(atCentre(profile)).toBe(profile);
    await userEvent.click(follow);
    await expect(box).not.toBeChecked();
    await userEvent.click(atCentre(within(row).getByText("Favourite"))!);
    await expect(box).toBeChecked();
    await userEvent.click(atCentre(box)!);
    await expect(box).not.toBeChecked();
  },
};

function SeatSelect({ firstName }: { firstName: string }) {
  const [seat, setSeat] = React.useState("left");
  return (
    <Select
      label=""
      aria-label={`Seat of ${firstName}`}
      options={[
        { value: "left", label: "Left" },
        { value: "right", label: "Right" },
      ]}
      value={seat}
      onChange={setSeat}
      triggerClassName="w-28"
    />
  );
}

/** A widget opened from a cell in a portal acts on its own: picking an option of its list does not open the row. */
export const SelectInRows: Story = {
  args: {
    "aria-label": "Musicians",
    onRowClick: fn(),
    types: {
      ...musicianTypes,
      country: musicianColumn({
        label: "Seat",
        get: (row) => row.firstName,
        format: (firstName) => <SeatSelect firstName={firstName} />,
      }),
    },
  },
  play: async ({ args, canvasElement }) => {
    const row = within(canvasElement).getAllByRole("row")[1]!;
    const trigger = within(row).getByRole("button", { name: /Seat of John/ });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Right" }));
    await expect(trigger).toHaveTextContent("Right");
    await expect(args.onRowClick).not.toHaveBeenCalled();

    await userEvent.click(within(row).getByText("Coltrane"));
    await expect(args.onRowClick).toHaveBeenCalledTimes(1);
  },
};

// Built through `columnsFor`, which is what lets `format` see what `get`
// returned. Written straight into the map, the value arrives as `unknown` and
// has to be cast back to something renderable -- which is a cast that asserts
// rather than checks, and this story carried one until the helper existed.
export const CustomFormatting: Story = {
  args: {
    types: {
      ...musicianTypes,
      instrument: musicianColumn({
        label: "Instrument",
        get: (row) => row.instrument,
        format: (instrument) => <span className="font-bold text-blue-600">{instrument}</span>,
      }),
      country: {
        label: "Country",
        className: "text-emerald-600",
        headerClassName: "bg-emerald-50",
      },
    },
  },
};

export const ClickableColumns: Story = {
  args: {
    types: {
      ...musicianTypes,
      lastName: {
        ...musicianTypes.lastName,
        onClick: (row: unknown) => {
          const musician = row as Musician;
          alert(`Selected musician: ${musician.firstName} ${musician.lastName}`);
        },
        className: "cursor-pointer text-blue-600 hover:underline",
      },
    },
  },
};

/**
 * A table with a name, which is what a page holding more than one of them needs.
 *
 * `DataTableProps` extends `ComponentProps<"table">`, so anything a `<table>`
 * takes now reaches the element — `aria-label` here, but equally `id` or a
 * class of the caller's own. Without it every table on a page is announced as
 * an unlabelled "table", or an unlabelled "grid" once its rows can be chosen,
 * and a reader listing them cannot tell one from another.
 *
 * No tool reports this: nothing requires a grid to be named, so an axe run
 * stays clean either way. It is a navigation cost rather than a violation,
 * which is why it went unnoticed.
 */
export const Named: Story = {
  args: {
    "aria-label": "Musicians",
  },
};

/**
 * The last name heads each row, `<th scope="row">`, so a screen reader moving
 * down the Instrument column says "Davis, Trumpet" rather than "Trumpet".
 *
 * It looks like every other cell. A row header is structure, not emphasis, and
 * a browser's own `th` style (bold, centred) would make one column shout.
 */
export const RowHeaders: Story = {
  args: {
    "aria-label": "Musicians",
    types: { ...musicianTypes, lastName: { label: "Last name", rowHeader: true } },
  },
  play: async ({ canvasElement }) => {
    const header = canvasElement.querySelector('tbody th[scope="row"]');
    const cell = header?.parentElement?.querySelector("td");
    if (!header || !cell) throw new Error("no row header drawn beside a cell");

    const look = (element: Element) => {
      const { fontWeight, textAlign, paddingTop, paddingLeft, color, fontSize } = getComputedStyle(element);
      return { fontWeight, textAlign, paddingTop, paddingLeft, color, fontSize };
    };
    await expect(look(header)).toEqual(look(cell));
  },
};

/** No rows, not loading: one row spanning every column, so the table keeps its header and its semantics. */
export const EmptyDefault: Story = {
  args: {
    "aria-label": "Musicians",
    rows: [],
  },
  play: async ({ canvasElement }) => {
    const cell = canvasElement.querySelector("tbody td");
    await expect(cell?.getAttribute("colspan")).toBe("4");
    await expect(cell?.textContent).toContain("No data");
  },
};

/** `emptyState` replaces the default, pictogram included. */
export const EmptyCustom: Story = {
  args: {
    "aria-label": "Musicians",
    rows: [],
    emptyState: <p>No musician has played yet.</p>,
  },
};

/** Pulsing placeholder rows under the real header. The table is `aria-busy`; the empty state takes the same height, so loading then empty does not jump. */
export const Loading: Story = {
  args: {
    "aria-label": "Musicians",
    rows: [],
    isLoading: true,
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("table")?.getAttribute("aria-busy")).toBe("true");
  },
};

/** Reloading a page of rows: as many placeholders as there were rows, so the table keeps its height. */
export const LoadingOverRows: Story = {
  args: {
    "aria-label": "Musicians",
    isLoading: true,
  },
};

/**
 * The width of the primary bar painted at a row's left edge, in CSS pixels, read from a screenshot of the row. Only
 * the browser test can take one.
 */
async function paintedBarWidth(row: Element) {
  const { page } = await import("vitest/browser");
  const png = await page.screenshot({ element: row, base64: true, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const pixel = (x: number) => context.getImageData(x, Math.floor(image.height / 2), 1, 1).data.join();
  context.fillStyle = getComputedStyle(row).getPropertyValue("--color-primary-600");
  context.fillRect(0, 0, image.width, image.height);
  const bar = pixel(0);
  context.drawImage(image, 0, 0);
  const scale = image.width / row.getBoundingClientRect().width;
  // The screenshot may start a pixel before a row that sits between two pixels, so the bar is counted, not located.
  const painted = Array.from({ length: Math.round(8 * scale) }, (_, x) => pixel(x)).filter((colour) => colour === bar);
  return Math.round(painted.length / scale);
}

const barOnSelectedRowOnly: NonNullable<Story["play"]> = async ({ canvasElement }) => {
  if (!("__vitest_browser__" in globalThis)) return;

  for (const row of canvasElement.querySelectorAll("tbody tr")) {
    await expect(await paintedBarWidth(row)).toBe(row.getAttribute("aria-selected") === "true" ? 4 : 0);
  }
};

const selectedRow = (firstName: Partial<Column<Musician, unknown>> = {}): Story => ({
  args: {
    "aria-label": "Musicians",
    types: { ...musicianTypes, firstName: { ...musicianTypes.firstName, ...firstName } },
    selected: musicians[2],
    onRowClick: () => {},
  },
  play: barOnSelectedRowOnly,
});

/** The selected row's bar, on the left edge of the row. */
export const SelectedRow: Story = selectedRow();

/** The bar stays when the first column has a shadow of its own. */
export const SelectedRowShadowedColumn: Story = selectedRow({ className: "shadow-sm" });

/** The bar stays when the first column is hidden, as on a narrow screen here. */
export const SelectedRowHiddenColumn: Story = {
  ...selectedRow({ className: "hidden sm:table-cell", headerClassName: "hidden sm:table-cell" }),
  globals: { viewport: { value: "mobile1" } },
};

/** The bar stays over a background on the first column. */
export const SelectedRowTintedColumn: Story = selectedRow({ className: "bg-emerald-50" });
