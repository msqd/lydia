import type { FilterMeta } from "@msqd/lydia/Models/Filters";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { useFacetState } from "../FacetList";
import { SingleChoiceFacet } from "./SingleChoiceFacet";

const meta: Meta<typeof SingleChoiceFacet> = {
  title: "Components/Facets/Variants/SingleChoiceFacet",
  component: SingleChoiceFacet,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

const categoryOptions: FilterMeta[] = [
  { name: "electronics", label: "Electronics", count: 23 },
  { name: "clothing", label: "Clothing", count: 18 },
  { name: "books", label: "Books", count: 15 },
  { name: "home", label: "Home & Garden", count: 12 },
];

const defaultArgs = {
  name: "category",
  title: "Category",
  filters: {},
  onFiltersChange: fn(),
  options: categoryOptions,
  defaultOpen: true,
};

export const Default: Story = {
  args: defaultArgs,
};

/** The counts are of all transactions, and the caption under the heading says so. */
export const CountsCaption: Story = {
  args: defaultArgs,
};

export const CountsCaptionReworded: Story = {
  args: { ...defaultArgs, countsCaption: "Totals for the whole period" },
};

export const WithoutCounts: Story = {
  args: { ...defaultArgs, options: defaultArgs.options.map(({ count: _count, ...option }) => option) },
};

export const WithSelectedValue: Story = {
  args: {
    ...defaultArgs,
    filters: {
      category: "electronics",
    },
  },
};

export const Closed: Story = {
  args: {
    ...defaultArgs,
    defaultOpen: false,
  },
};

export const WithFallbackName: Story = {
  args: {
    ...defaultArgs,
    options: [{ name: "NULL", label: "No Category", count: 5 }, ...categoryOptions],
    fallbackName: "Uncategorized",
  },
};

export const InteractiveExample: Story = {
  render: (args) => {
    const { filters, handleFilterChange } = useFacetState();

    return (
      <div className="w-80">
        <SingleChoiceFacet {...args} filters={filters} onFiltersChange={handleFilterChange} />
        <div className="mt-4 p-2 bg-gray-100 rounded text-sm">
          <strong>Current filters:</strong>
          <pre>{JSON.stringify(filters, null, 2)}</pre>
        </div>
      </div>
    );
  },
  args: defaultArgs,
};

const serviceOptions: FilterMeta[] = Array.from({ length: 40 }, (_, index) => ({
  name: `service-${index + 1}`,
  count: 4200 - index * 100,
}));

function ServiceFacet(args: ComponentProps<typeof SingleChoiceFacet>) {
  const { filters, handleFilterChange } = useFacetState({ service: "service-1" });
  return (
    <div className="w-64">
      <SingleChoiceFacet {...args} filters={filters} onFiltersChange={handleFilterChange} />
      <button type="button" className="mt-2 text-sm">
        after
      </button>
    </div>
  );
}

/** A facet with more than 15 options (`maxOptions`) draws the chosen one first, then 15 others, and more on demand. */
export const MoreOptionsThanTheCap: Story = {
  args: { ...defaultArgs, name: "service", title: "Service", options: serviceOptions },
  render: (args) => <ServiceFacet {...args} />,
};

/**
 * The arrows of a radio group pick as they move: the rows stay put until the focus leaves the facet, or the arrows
 * would only swap the first two. Run in a browser, whose own radio navigation this is about.
 */
export const ArrowsWalkTheList: Story = {
  ...MoreOptionsThanTheCap,
  tags: ["!dev", "!autodocs"],
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const radio = (name: string) => canvas.getByRole("radio", { name: new RegExp(`^${name}\\b`) });

    radio("service-1").focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    await expect(radio("service-4")).toBeChecked();
    await expect(document.activeElement).toBe(radio("service-4"));
    await expect(canvas.getAllByRole("radio")[0]).toBe(radio("service-1"));

    await user.tab();
    await user.tab();
    await expect(canvas.getAllByRole("radio")[0]).toBe(radio("service-4"));

    radio("service-9").focus();
    await user.keyboard(" ");
    await expect(canvas.getAllByRole("radio")[0]).toBe(radio("service-9"));
    await expect(document.activeElement).toBe(radio("service-9"));
  },
};
