import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { describe, expect, it, vi } from "vitest";
import { Dialog } from "../Dialog/Dialog";
import { Drawer } from "../Dialog/Drawer";
import { Checkbox } from "../Inputs/Checkbox";
import { Radio } from "../Inputs/Radio";
import { Select } from "../Inputs/Select";
import type { Column, TypedColumn } from "./DataTable";
import { columnsFor, DataTable } from "./DataTable";

describe("DataTable", () => {
  // Test data setup
  const types: Record<string, Column> = {
    firstName: { label: "First name" },
    lastName: { label: "Last name" },
    instrument: { label: "Instrument" },
    country: { label: "Country" },
  };

  const columns = ["firstName", "lastName", "instrument", "country"];
  const rows = [
    {
      firstName: "John",
      lastName: "Coltrane",
      instrument: "Saxophone",
      country: "USA",
      id: 1,
    },
    {
      firstName: "Miles",
      lastName: "Davis",
      instrument: "Trumpet",
      country: "USA",
      id: 2,
    },
    {
      firstName: "Thelonious",
      lastName: "Monk",
      instrument: "Piano",
      country: "USA",
      id: 3,
    },
    {
      firstName: "Charles",
      lastName: "Mingus",
      instrument: "Double Bass",
      country: "USA",
      id: 4,
    },
  ];

  // Basic rendering tests
  it("renders correctly", () => {
    const { container } = render(<DataTable types={types} columns={columns} rows={rows} />);
    expect(container).toMatchSnapshot();
  });

  it("renders the table headers", () => {
    const { getByText } = render(<DataTable types={types} columns={columns} rows={rows} />);

    expect(getByText("First name")).toBeInTheDocument();
    expect(getByText("Last name")).toBeInTheDocument();
    expect(getByText("Instrument")).toBeInTheDocument();
    expect(getByText("Country")).toBeInTheDocument();
  });

  it("renders the table rows", () => {
    const { getByText, getAllByText } = render(<DataTable types={types} columns={columns} rows={rows} />);

    expect(getByText("John")).toBeInTheDocument();
    expect(getByText("Coltrane")).toBeInTheDocument();
    expect(getByText("Saxophone")).toBeInTheDocument();
    expect(getByText("Miles")).toBeInTheDocument();
    expect(getByText("Davis")).toBeInTheDocument();
    expect(getByText("Trumpet")).toBeInTheDocument();
    expect(getAllByText("USA").length).toBe(4);
  });

  // Interactive functionality tests
  it("calls onRowClick when a row is clicked", () => {
    const onRowClick = vi.fn();
    const { getByText } = render(<DataTable types={types} columns={columns} rows={rows} onRowClick={onRowClick} />);

    fireEvent.click(getByText("John"));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });

  // Column configuration tests
  it("uses provided get function to retrieve data", () => {
    const getfn = vi.fn((row: (typeof rows)[0]) => row.firstName);

    const customTypes = {
      firstName: { label: "First name", get: getfn } satisfies TypedColumn<(typeof rows)[0], string>,
      lastName: { label: "Last name" },
      instrument: { label: "Instrument" },
      country: { label: "Country" },
    };

    render(<DataTable types={customTypes} columns={columns} rows={rows} />);

    rows.forEach((row) => {
      expect(getfn).toHaveBeenCalledWith(row);
    });
  });

  it("uses provided format function to display data", () => {
    const formatfn = vi.fn((firstName: string) => firstName);

    const customTypes = {
      firstName: { label: "First name", format: formatfn },
      lastName: { label: "Last name" },
      instrument: { label: "Instrument" },
      country: { label: "Country" },
    };

    render(<DataTable types={customTypes} columns={columns} rows={rows} />);

    rows.forEach((row) => {
      expect(formatfn).toHaveBeenCalledWith(row.firstName);
    });
  });

  // Edge case handling tests
  it("shows '-' when a cell has no value", () => {
    const incompleteRows = [{ firstName: "Charles", lastName: "Mingus", instrument: "Double Bass" }];

    const { getByText } = render(<DataTable types={types} columns={columns} rows={incompleteRows} />);

    expect(getByText("-")).toBeInTheDocument();
  });

  it("allows specific onClick actions for individual columns", () => {
    const onClick = vi.fn();
    const clickableTypes = {
      firstName: { label: "First name", onClick },
      lastName: { label: "Last name" },
      instrument: { label: "Instrument" },
      country: { label: "Country" },
    };

    const { getByText } = render(<DataTable types={clickableTypes} columns={columns} rows={rows} />);

    fireEvent.click(getByText("John"));
    expect(onClick).toHaveBeenCalledWith(rows[0]);
  });

  // Error handling tests
  it("handles errors in get or format function and shows 'n/a'", () => {
    const getfn = vi.fn(() => {
      throw new Error("test error");
    });

    const errorTypes = {
      firstName: { label: "First name", get: getfn },
      lastName: { label: "Last name" },
      instrument: { label: "Instrument" },
      country: { label: "Country" },
    };

    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { getAllByText } = render(<DataTable types={errorTypes} columns={columns} rows={rows} />);

    expect(getAllByText("n/a").length).toBe(4);
    consoleErrorSpy.mockRestore();
  });

  it("tints only the selected row, with the same slate-50 a hovered row gets", () => {
    const { container } = render(
      <DataTable types={types} columns={columns} rows={rows} selected={rows[1]} rowKey="id" />,
    );

    const tableRows = container.querySelectorAll("tbody tr");
    expect(tableRows.length).toBe(4);

    expect(tableRows[1].classList).toContain("bg-slate-50");
    expect(tableRows[1].classList).not.toContain("bg-slate-100");
    // Hovered rows keep the same tint: the bar alone tells selected from hovered.
    for (const index of [0, 2, 3]) {
      expect(tableRows[index].classList).not.toContain("bg-slate-50");
      expect(tableRows[index].classList).toContain("hover:bg-slate-50");
    }
    expect(tableRows[1].classList).toContain("hover:bg-slate-50");
  });

  it("marks the selected row with a 4px primary bar on it and on its first cell, and no other cell or row", () => {
    const { container } = render(
      <DataTable types={types} columns={columns} rows={rows} selected={rows[1]} rowKey="id" />,
    );

    const bar = "shadow-[inset_4px_0_0_var(--color-primary-600)]";
    const tableRows = container.querySelectorAll("tbody tr");
    const cells = tableRows[1].querySelectorAll("th, td");
    expect(tableRows[1].classList).toContain(bar);
    expect(cells[0].classList).toContain(bar);
    for (const cell of Array.from(cells).slice(1)) expect(cell.classList).not.toContain(bar);
    for (const index of [0, 2, 3]) {
      expect(tableRows[index].classList).not.toContain(bar);
      expect(tableRows[index].querySelector("th, td")?.classList).not.toContain(bar);
    }
  });

  it("shows no bar when nothing is selected", () => {
    const { container } = render(<DataTable types={types} columns={columns} rows={rows} rowKey="id" />);

    expect(container.querySelector("tbody [class*='inset_4px']")).toBeNull();
  });

  // Edge case and robustness tests
  it("handles selection correctly even when rowKey value is missing in some rows", () => {
    // Rows with missing id values
    const rowsWithMissingIds = [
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
        id: 2,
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
        id: 4,
      },
    ];

    // Selected row should have the id property
    const { container } = render(
      <DataTable
        types={types}
        columns={columns}
        rows={rowsWithMissingIds}
        selected={rowsWithMissingIds[1]}
        rowKey="id"
      />,
    );

    const tableRows = container.querySelectorAll("tbody tr");

    // Only the second row (with id=2) should be selected
    expect(tableRows[1].classList).toContain("bg-slate-50");
    expect(tableRows[0].classList).not.toContain("bg-slate-50");
    expect(tableRows[2].classList).not.toContain("bg-slate-50");
    expect(tableRows[3].classList).not.toContain("bg-slate-50");
  });

  it("keeps each column's cells when the columns are reordered", () => {
    const { rerender } = render(<DataTable types={types} columns={["firstName", "lastName"]} rows={rows} />);
    const lastNameHeader = screen.getByRole("columnheader", { name: "Last name" });
    const lastNameCell = screen.getAllByText("Coltrane")[0];

    rerender(<DataTable types={types} columns={["lastName", "firstName"]} rows={rows} />);

    expect(screen.getByRole("columnheader", { name: "Last name" })).toBe(lastNameHeader);
    expect(screen.getAllByText("Coltrane")[0]).toBe(lastNameCell);
  });

  /**
   * The table underneath is a `<table>`, and a caller should be able to say so.
   *
   * Nothing could be passed to it: no `aria-label`, no `id`, no `className`.
   * A grid with no accessible name is announced as an unlabelled "grid" to
   * anyone listing the tables on a page, and a product with two of them cannot
   * tell them apart. It is not a violation a tool will report — no axe rule
   * requires a grid to be named — which is why it survived: a clean
   * accessibility run stays clean either way.
   */
  describe("the table's own attributes", () => {
    it("can be given an accessible name", () => {
      render(<DataTable types={types} columns={columns} rows={rows} aria-label="Musicians" />);

      expect(screen.getByRole("table", { name: "Musicians" })).toBeInTheDocument();
    });

    it("names the grid too, which is the case the name is most needed in", () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} aria-label="Musicians" />);

      expect(screen.getByRole("grid", { name: "Musicians" })).toBeInTheDocument();
    });

    it("passes an ordinary table attribute through", () => {
      render(<DataTable types={types} columns={columns} rows={rows} id="musicians" />);

      expect(screen.getByRole("table")).toHaveAttribute("id", "musicians");
    });

    it("adds a caller's classes to its own rather than replacing them", () => {
      render(<DataTable types={types} columns={columns} rows={rows} className="mt-4" />);

      const table = screen.getByRole("table");
      expect(table).toHaveClass("mt-4");
      expect(table).toHaveClass("min-w-full");
    });

    /**
     * The role is the component's, and deliberately not a caller's to set.
     *
     * It is derived from whether rows can be chosen, and `aria-selected` on
     * the rows is derived from the same answer. A caller who set `role="table"`
     * on a table whose rows are selectable would produce `aria-selected` on
     * rows that are not in a grid, which is invalid — and the inverse announces
     * a grid nobody can operate. Both are the lie this component stopped
     * telling.
     */
    it("does not let a caller contradict the role it derived", () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} role="table" />);

      expect(screen.getByRole("grid")).toBeInTheDocument();
    });
  });

  /**
   * A row that answers the mouse and nothing else.
   *
   * `onRowClick` made rows clickable and left them unreachable: no tabIndex, no
   * key handler, no role saying they could be chosen. Any product whose central
   * gesture is picking a row was unusable without a mouse — a WCAG 2.1.1 level A
   * failure, which is the floor rather than the aspiration.
   *
   * The pattern is the one the ARIA authoring practices describe for a grid
   * navigated by row: one tab stop for the whole table, arrows to move within
   * it, Enter or Space to choose. A hundred rows must not be a hundred tab
   * stops.
   */
  describe("row identity", () => {
    function Star() {
      const [on, setOn] = useState(false);
      return (
        <button type="button" aria-pressed={on} onClick={() => setOn(!on)}>
          star
        </button>
      );
    }
    const starred: Record<string, Column> = {
      name: { label: "Name" },
      star: { label: "Star", get: () => null, format: () => <Star /> },
    };
    const page = (...names: string[]) => names.map((name) => ({ id: name, name }));

    it("moves a stateful cell with its row when the rows change", () => {
      const { rerender } = render(<DataTable types={starred} columns={["name", "star"]} rows={page("a", "b")} />);
      fireEvent.click(screen.getAllByRole("button")[0]);

      rerender(<DataTable types={starred} columns={["name", "star"]} rows={page("c", "a")} />);

      const [first, second] = screen.getAllByRole("button");
      expect(first).toHaveAttribute("aria-pressed", "false");
      expect(second).toHaveAttribute("aria-pressed", "true");
    });

    it("keys by the given rowKey", () => {
      const keyed = (...slugs: string[]) => slugs.map((slug) => ({ slug, name: slug }));
      const { rerender } = render(
        <DataTable types={starred} columns={["name", "star"]} rows={keyed("a", "b")} rowKey="slug" />,
      );
      fireEvent.click(screen.getAllByRole("button")[0]);

      rerender(<DataTable types={starred} columns={["name", "star"]} rows={keyed("b", "a")} rowKey="slug" />);

      expect(screen.getAllByRole("button")[1]).toHaveAttribute("aria-pressed", "true");
    });

    it("falls back to the position for rows without the key", () => {
      const anonymous = (...names: string[]) => names.map((name) => ({ name }));
      const { rerender } = render(<DataTable types={starred} columns={["name", "star"]} rows={anonymous("a", "b")} />);
      fireEvent.click(screen.getAllByRole("button")[0]);

      rerender(<DataTable types={starred} columns={["name", "star"]} rows={anonymous("c", "d")} />);

      expect(screen.getAllByRole("button")[0]).toHaveAttribute("aria-pressed", "true");
    });
  });

  describe("keyboard", () => {
    const body = () => within(screen.getAllByRole("rowgroup")[1]);
    const bodyRows = () => body().getAllByRole("row");

    it("leaves a table nobody can click as a plain table", () => {
      // Without `onRowClick` there is nothing to operate, and announcing an
      // interactive grid to a screen reader would be a promise the table does
      // not keep.
      render(<DataTable types={types} columns={columns} rows={rows} />);

      expect(screen.getByRole("table")).toBeInTheDocument();
      expect(screen.queryByRole("grid")).not.toBeInTheDocument();
      for (const row of bodyRows()) {
        expect(row).not.toHaveAttribute("tabindex");
        expect(row).not.toHaveAttribute("aria-selected");
      }
    });

    it("is a grid once its rows can be chosen", () => {
      // `aria-selected` on a row is only meaningful inside a grid; on a plain
      // table it is not allowed at all.
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} />);

      expect(screen.getByRole("grid")).toBeInTheDocument();
    });

    it("takes one tab stop, not one per row", () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} />);

      const focusable = bodyRows().filter((row) => row.getAttribute("tabindex") === "0");
      expect(focusable).toHaveLength(1);
      expect(focusable[0]).toBe(bodyRows()[0]);
    });

    it("puts that tab stop on the chosen row, so returning lands where you left", () => {
      render(
        <DataTable types={types} columns={columns} rows={rows} selected={rows[2]} rowKey="id" onRowClick={vi.fn()} />,
      );

      expect(bodyRows()[2]).toHaveAttribute("tabindex", "0");
      expect(bodyRows()[0]).toHaveAttribute("tabindex", "-1");
    });

    it("reaches the rows with the Tab key", async () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} />);

      await userEvent.tab();

      expect(bodyRows()[0]).toHaveFocus();
    });

    it("chooses a row with Enter", async () => {
      const onRowClick = vi.fn();
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={onRowClick} />);

      await userEvent.tab();
      await userEvent.keyboard("{Enter}");

      expect(onRowClick).toHaveBeenCalledWith(rows[0]);
    });

    it("chooses a row with Space", async () => {
      const onRowClick = vi.fn();
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={onRowClick} />);

      await userEvent.tab();
      await userEvent.keyboard("{ }");

      expect(onRowClick).toHaveBeenCalledWith(rows[0]);
    });

    it("moves between rows with the arrows, and stops at the ends", async () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} />);

      await userEvent.tab();
      await userEvent.keyboard("{ArrowDown}");
      expect(bodyRows()[1]).toHaveFocus();

      await userEvent.keyboard("{ArrowUp}");
      expect(bodyRows()[0]).toHaveFocus();

      // Not a wrap: at the first row, up is where you already are. Wrapping
      // hides the edge of the list from someone who cannot see it.
      await userEvent.keyboard("{ArrowUp}");
      expect(bodyRows()[0]).toHaveFocus();
    });

    it("jumps to the first and last rows with Home and End", async () => {
      render(<DataTable types={types} columns={columns} rows={rows} onRowClick={vi.fn()} />);

      await userEvent.tab();
      await userEvent.keyboard("{End}");
      expect(bodyRows()[3]).toHaveFocus();

      await userEvent.keyboard("{Home}");
      expect(bodyRows()[0]).toHaveFocus();
    });

    it("says which row is chosen, and not only in a colour", () => {
      // The selection was a background class, which is nothing to a reader who
      // is not looking at it — and a colour alone is a WCAG 1.4.1 failure.
      render(
        <DataTable types={types} columns={columns} rows={rows} selected={rows[1]} rowKey="id" onRowClick={vi.fn()} />,
      );

      expect(body().getAllByRole("row", { selected: true })).toHaveLength(1);
      expect(bodyRows()[1]).toHaveAttribute("aria-selected", "true");
      expect(bodyRows()[0]).toHaveAttribute("aria-selected", "false");
    });
  });

  /**
   * A control inside a clickable row (a link, a button, a field) owns the keys
   * and clicks aimed at it; the row only answers what is aimed at itself.
   */
  describe("controls inside a clickable row", () => {
    type Row = (typeof rows)[number];
    const withControls: Record<string, Column<Row, unknown>> = {
      ...types,
      firstName: {
        label: "First name",
        get: (row) => row.firstName,
        format: (name) => (
          <>
            <a href="#profile">{`Profile of ${name}`}</a>
            <button type="button">{`Star ${name}`}</button>
            <input aria-label={`Note on ${name}`} defaultValue="abc" />
            <span role="switch" aria-checked="false" tabIndex={0}>{`Switch ${name}`}</span>
            <button type="button">
              <b>{`Inner ${name}`}</b>
            </button>
          </>
        ),
      } as Column<Row, unknown>,
    };

    const setup = () => {
      const onRowClick = vi.fn();
      const onButtonClick = vi.fn();
      const onLinkClick = vi.fn((event: Event) => event.preventDefault());
      render(<DataTable types={withControls} columns={columns} rows={rows} onRowClick={onRowClick} />);
      const link = screen.getByRole("link", { name: "Profile of John" });
      const button = screen.getByRole("button", { name: "Star John" });
      button.addEventListener("click", onButtonClick);
      link.addEventListener("click", onLinkClick);
      return {
        onRowClick,
        onButtonClick,
        onLinkClick,
        link,
        button,
        input: screen.getByLabelText<HTMLInputElement>("Note on John"),
      };
    };

    it("activates a button on Enter and Space, not the row", async () => {
      const { onRowClick, onButtonClick, button } = setup();

      button.focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("{ }");

      expect(onButtonClick).toHaveBeenCalledTimes(2);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("follows a link on Enter, not the row", async () => {
      const { onRowClick, onLinkClick, link } = setup();

      link.focus();
      await userEvent.keyboard("{Enter}");

      expect(onLinkClick).toHaveBeenCalledTimes(1);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("types Space in an input instead of opening the row", async () => {
      const { onRowClick, input } = setup();

      await userEvent.type(input, " x{Enter}");

      expect(input).toHaveValue("abc x");
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("leaves Enter and Space on a role=switch to the control", async () => {
      const { onRowClick } = setup();

      screen.getByRole("switch", { name: "Switch John" }).focus();
      await userEvent.keyboard("{Enter}{ }");

      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("moves the caret with arrows, Home and End in an input, not the row focus", async () => {
      const { input } = setup();

      input.focus();
      input.setSelectionRange(1, 1);
      await userEvent.keyboard("{ArrowRight}");
      expect(input.selectionStart).toBe(2);
      await userEvent.keyboard("{Home}");
      expect(input.selectionStart).toBe(0);
      await userEvent.keyboard("{End}");
      expect(input.selectionStart).toBe(3);
      await userEvent.keyboard("{ArrowDown}{ArrowUp}");

      expect(input).toHaveFocus();
    });

    it("acts on a clicked link, button or input, not the row", async () => {
      const { onRowClick, onButtonClick, onLinkClick, link, button, input } = setup();

      await userEvent.click(link);
      await userEvent.click(button);
      await userEvent.click(input);

      expect(onLinkClick).toHaveBeenCalledTimes(1);
      expect(onButtonClick).toHaveBeenCalledTimes(1);
      expect(input).toHaveFocus();
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("acts on the control when the click lands on an element inside it", async () => {
      const { onRowClick } = setup();

      await userEvent.click(screen.getByText("Inner John"));

      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("still answers the row's own keys and clicks", async () => {
      const { onRowClick } = setup();

      screen.getAllByRole("row")[1].focus();
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("{ }");
      await userEvent.click(screen.getByText("Coltrane"));
      await userEvent.keyboard("{ArrowDown}");

      expect(onRowClick).toHaveBeenCalledTimes(3);
      expect(screen.getAllByRole("row")[2]).toHaveFocus();
    });

    describe("every kind of control", () => {
      const controls: Array<[string, () => ReactElement]> = [
        [
          "a[href]",
          () => (
            <a data-testid="target" href="#x">
              Profile
            </a>
          ),
        ],
        ["button", () => <button data-testid="target" type="button" />],
        ["input", () => <input data-testid="target" aria-label="Field" />],
        [
          "select",
          () => (
            <select data-testid="target" aria-label="Choice">
              <option>One</option>
            </select>
          ),
        ],
        ["textarea", () => <textarea data-testid="target" aria-label="Notes" />],
        [
          "[contenteditable]",
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a contenteditable div is a control, its tab stop is the case
          () => <div data-testid="target" contentEditable suppressContentEditableWarning tabIndex={0} />,
        ],
        // biome-ignore lint/a11y/useSemanticElements: a div standing in for the native control is the case under test
        ['role="button"', () => <div data-testid="target" role="button" tabIndex={0} />],
        // biome-ignore lint/a11y/useSemanticElements: a div standing in for the native control is the case under test
        ['role="link"', () => <div data-testid="target" role="link" tabIndex={0} />],
        // biome-ignore lint/a11y/useSemanticElements: a div standing in for the native control is the case under test
        ['role="checkbox"', () => <div data-testid="target" role="checkbox" aria-checked="false" tabIndex={0} />],
        ['role="switch"', () => <div data-testid="target" role="switch" aria-checked="false" tabIndex={0} />],
        ['role="menuitem"', () => <div data-testid="target" role="menuitem" tabIndex={0} />],
      ];
      const nonControls: Array<[string, () => ReactElement]> = [
        [
          "an a without href",
          () => (
            // biome-ignore lint/a11y/useValidAnchor: the fixture is the invalid anchor the row must not treat as a control
            <a data-testid="target" tabIndex={0}>
              Anchor
            </a>
          ),
        ],
        [
          'contenteditable="false"',
          // biome-ignore lint/a11y/noNoninteractiveTabindex: a div with a tab stop that is not editable is the case
          () => <div data-testid="target" contentEditable={false} suppressContentEditableWarning tabIndex={0} />,
        ],
        [
          'contenteditable="False"',
          // React types accept only booleans and "inherit"; HTML accepts any case.
          () => (
            <div
              data-testid="target"
              {...({ contentEditable: "False" } as object)}
              suppressContentEditableWarning
              // biome-ignore lint/a11y/noNoninteractiveTabindex: a div with a tab stop that is not editable is the case
              tabIndex={0}
            />
          ),
        ],
      ];

      const renderIn = (element: () => ReactElement) => {
        const onRowClick = vi.fn();
        const withElement: Record<string, Column<Row, unknown>> = {
          firstName: {
            label: "First name",
            get: (row) => row.firstName,
            format: element,
          } as Column<Row, unknown>,
        };
        render(<DataTable types={withElement} columns={["firstName"]} rows={rows} onRowClick={onRowClick} />);
        return { onRowClick, target: screen.getAllByTestId("target")[0] };
      };

      it.each(controls)("leaves Enter, Space and a click on %s to the control", async (_name, element) => {
        const { onRowClick, target } = renderIn(element);

        await userEvent.click(target);
        target.focus();
        await userEvent.keyboard("{Enter}");
        await userEvent.keyboard("{ }");

        expect(onRowClick).not.toHaveBeenCalled();
      });

      it.each(nonControls)("still opens the row on Enter, Space and a click on %s", async (_name, element) => {
        const { onRowClick, target } = renderIn(element);

        await userEvent.click(target);
        target.focus();
        await userEvent.keyboard("{Enter}");
        await userEvent.keyboard("{ }");

        expect(onRowClick).toHaveBeenCalledTimes(3);
      });

      it("still opens the row of a table inside a link", async () => {
        const onRowClick = vi.fn();
        render(
          // biome-ignore lint/a11y/useValidAnchor: the fixture is a link wrapping the table, whose navigation the test cancels
          <a href="#around" onClick={(event) => event.preventDefault()}>
            <DataTable types={types} columns={columns} rows={rows} onRowClick={onRowClick} />
          </a>,
        );

        await userEvent.click(screen.getByText("Coltrane"));
        screen.getAllByRole("row")[1].focus();
        await userEvent.keyboard("{Enter}");

        expect(onRowClick).toHaveBeenCalledTimes(2);
      });
    });

    describe("the label of a control", () => {
      const renderChoice = (choice: ReactElement) => {
        const onRowClick = vi.fn();
        const withChoice: Record<string, Column<Row, unknown>> = {
          firstName: { label: "First name", get: (row) => row.firstName, format: () => choice } as Column<Row, unknown>,
        };
        render(
          <DataTable types={withChoice} columns={["firstName"]} rows={rows.slice(0, 1)} onRowClick={onRowClick} />,
        );
        return onRowClick;
      };

      it("ticks a Checkbox from its label text, not opening the row", async () => {
        const onRowClick = renderChoice(<Checkbox name="done" label="Done" />);

        await userEvent.click(screen.getByText("Done"));

        expect(screen.getByRole("checkbox", { name: "Done" })).toBeChecked();
        expect(onRowClick).not.toHaveBeenCalled();
      });

      it("selects a Radio from its label text, not opening the row", async () => {
        const onRowClick = renderChoice(<Radio name="size" label="Large" />);

        await userEvent.click(screen.getByText("Large"));

        expect(screen.getByRole("radio", { name: "Large" })).toBeChecked();
        expect(onRowClick).not.toHaveBeenCalled();
      });

      it("opens the row from a label that labels nothing", async () => {
        const onRowClick = renderChoice(
          // biome-ignore lint/a11y/noLabelWithoutControl: a label with no control is the case under test
          <label data-testid="caption">Caption</label>,
        );

        await userEvent.click(screen.getByTestId("caption"));

        expect(onRowClick).toHaveBeenCalledTimes(1);
      });

      it("opens the row from a label whose htmlFor names no element", async () => {
        const onRowClick = renderChoice(
          <label data-testid="caption" htmlFor="missing">
            Caption
          </label>,
        );

        await userEvent.click(screen.getByTestId("caption"));

        expect(onRowClick).toHaveBeenCalledTimes(1);
      });
    });
  });

  /**
   * React bubbles an event along the component tree, so what happens in a widget portalled out of a cell reaches the
   * row's handlers although its target is nowhere in the row.
   */
  describe("events from outside the row", () => {
    const renderCell = (cell: () => ReactElement) => {
      const onRowClick = vi.fn();
      const withCell: Record<string, Column> = { firstName: { label: "First name", format: cell } };
      render(<DataTable types={withCell} columns={["firstName"]} rows={rows.slice(0, 2)} onRowClick={onRowClick} />);
      return onRowClick;
    };
    const keys = ["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"];

    it.each(keys)("leaves the key %j from a portalled element alone", (key) => {
      const onRowClick = renderCell(() => (
        <>{createPortal(<div data-testid="outside" tabIndex={-1} />, document.body)}</>
      ));
      const outside = screen.getAllByTestId("outside")[0];
      outside.focus();

      const notPrevented = fireEvent.keyDown(outside, { key });

      expect(notPrevented).toBe(true);
      expect(outside).toHaveFocus();
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("leaves a click on a portalled element alone", () => {
      const onRowClick = renderCell(() => <>{createPortal(<div data-testid="outside">Outside</div>, document.body)}</>);

      const notPrevented = fireEvent.click(screen.getAllByTestId("outside")[0]);

      expect(notPrevented).toBe(true);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("lets a click on a portalled element bubble on to the table", () => {
      const onTableClick = vi.fn();
      const withCell: Record<string, Column> = {
        firstName: {
          label: "First name",
          format: () => <>{createPortal(<div data-testid="outside">Outside</div>, document.body)}</>,
        },
      };
      render(
        <DataTable
          types={withCell}
          columns={["firstName"]}
          rows={rows.slice(0, 1)}
          onRowClick={() => {}}
          onClick={onTableClick}
        />,
      );

      fireEvent.click(screen.getByTestId("outside"));

      expect(onTableClick).toHaveBeenCalledTimes(1);
    });

    function Vanishing({ portal = false }: { portal?: boolean }) {
      const [gone, setGone] = useState(false);
      // `flushSync`: the element has left the document by the time the row is asked about the click.
      const element = gone ? null : (
        // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: a plain element removing itself is the case
        <span data-testid="vanishing" onClick={() => flushSync(() => setGone(true))}>
          Dismiss
        </span>
      );
      return <>{portal ? createPortal(element, document.body) : element}</>;
    }

    it("leaves alone a portalled element that its own click removes", () => {
      const onRowClick = renderCell(() => <Vanishing portal />);
      const target = screen.getAllByTestId("vanishing")[0];

      fireEvent.click(target);

      expect(target).not.toBeInTheDocument();
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("still opens the row from a descendant of its own that its click removes", () => {
      const onRowClick = renderCell(() => <Vanishing />);
      const target = screen.getAllByTestId("vanishing")[0];

      fireEvent.click(target);

      expect(target).not.toBeInTheDocument();
      expect(onRowClick).toHaveBeenCalledTimes(1);
    });

    it("still opens the row from a text node and from an icon inside a cell", () => {
      const onRowClick = renderCell(() => (
        <>
          Name
          <svg aria-hidden="true">
            <path data-testid="path" />
          </svg>
        </>
      ));
      const cell = screen.getByRole("grid").querySelector("tbody td") as Element;

      fireEvent.click(cell.firstChild as Text);
      fireEvent.click(screen.getAllByTestId("path")[0]);

      expect(onRowClick).toHaveBeenCalledTimes(2);
    });

    it("does not stop a press on the row's text, so it can be selected", () => {
      const onRowClick = renderCell(() => <>Name</>);

      expect(fireEvent.mouseDown(screen.getAllByText("Name")[0])).toBe(true);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it("does not open the row when an option of a Select in a cell is picked", async () => {
      const onChange = vi.fn();
      const onRowClick = renderCell(() => (
        <Select
          label="State"
          options={[
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ]}
          value="open"
          onChange={onChange}
        />
      ));
      const trigger = screen.getAllByRole("button", { name: /State/ })[0];

      await userEvent.click(trigger);
      await userEvent.click(await screen.findByRole("option", { name: "Closed" }));
      await userEvent.click(trigger);
      await screen.findByRole("listbox");
      await userEvent.keyboard("{Home}{ArrowDown}{Enter}");

      expect(onChange.mock.calls).toEqual([["closed"], ["closed"]]);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it.each([
      ["Dialog", Dialog],
      ["Drawer", Drawer],
    ])("leaves what happens in a %s opened from a cell to it", async (_name, Modal) => {
      const onConfirm = vi.fn();
      const onClose = vi.fn();
      const onRowClick = vi.fn();
      const withModal: Record<string, Column> = {
        firstName: {
          label: "First name",
          format: () => (
            <Modal isOpen onClose={onClose} title="Note">
              <input aria-label="Text" />
              <button type="button" onClick={onConfirm}>
                Confirm
              </button>
            </Modal>
          ),
        },
      };
      render(<DataTable types={withModal} columns={["firstName"]} rows={rows.slice(0, 1)} onRowClick={onRowClick} />);
      const field = await screen.findByRole<HTMLInputElement>("textbox", { name: "Text" });

      await userEvent.type(field, "a b");
      await userEvent.keyboard("{Home}{ArrowDown}{ArrowUp}{End}");
      expect(field).toHaveValue("a b");
      expect(field).toHaveFocus();

      screen.getByRole("button", { name: "Confirm" }).focus();
      await userEvent.keyboard("{Enter}{ }");
      expect(onConfirm).toHaveBeenCalledTimes(2);

      const backdrop = document.querySelector(".bg-black\\/25") as Element;
      await userEvent.click(backdrop);

      expect(onClose).toHaveBeenCalled();
      expect(onRowClick).not.toHaveBeenCalled();
    });
  });

  /**
   * A column whose cells explain themselves (a star, a checkbox) still owes its
   * header a name: an empty `th` tells a screen reader nothing about the cells
   * under it (axe `empty-table-header`). `labelHidden` keeps the name and hides
   * the text.
   */
  describe("a hidden column label", () => {
    it("names the header for assistive technology while drawing no text", () => {
      render(
        <DataTable
          types={{ ...types, firstName: { label: "First name", labelHidden: true } }}
          columns={columns}
          rows={rows}
        />,
      );

      const header = screen.getByRole("columnheader", { name: "First name" });
      expect(header.querySelector(".sr-only")).toHaveTextContent("First name");
    });
  });

  /**
   * A row is named by one of its cells, the way a person reads it: "Coltrane,
   * Saxophone" rather than "row 1". Without a row header a screen reader has no
   * cell to announce when moving down a column, so each value arrives without
   * the row it belongs to.
   */
  describe("row headers", () => {
    const withHeader: Record<string, Column> = {
      ...types,
      lastName: { label: "Last name", rowHeader: true },
    };
    const body = () => within(screen.getAllByRole("rowgroup")[1]);

    it("draws the column it is asked to as the header of each row", () => {
      render(<DataTable types={withHeader} columns={columns} rows={rows} />);

      const headers = body().getAllByRole("rowheader");
      expect(headers.map((cell) => cell.textContent)).toEqual(["Coltrane", "Davis", "Monk", "Mingus"]);
      for (const cell of headers) {
        expect(cell.tagName).toBe("TH");
        expect(cell).toHaveAttribute("scope", "row");
      }
    });

    it("keeps every other cell a cell", () => {
      render(<DataTable types={withHeader} columns={columns} rows={rows} />);

      expect(body().getAllByRole("cell")).toHaveLength(rows.length * (columns.length - 1));
    });

    it("is one in a grid too, which is where rows are moved between", () => {
      render(<DataTable types={withHeader} columns={columns} rows={rows} onRowClick={() => {}} />);

      expect(body().getAllByRole("rowheader")).toHaveLength(rows.length);
      expect(body().getAllByRole("cell")).toHaveLength(rows.length * (columns.length - 1));
    });

    it("leaves the keyboard as it was: one tab stop, arrows between rows", async () => {
      const user = userEvent.setup();
      render(<DataTable types={withHeader} columns={columns} rows={rows} onRowClick={() => {}} />);

      await user.tab();
      expect(body().getAllByRole("row")[0]).toHaveFocus();
      await user.keyboard("{ArrowDown}");
      expect(body().getAllByRole("row")[1]).toHaveFocus();
      expect(
        body()
          .getAllByRole("rowheader")
          .every((cell) => !cell.hasAttribute("tabindex")),
      ).toBe(true);
    });

    it("draws no row header unless a column asks for one", () => {
      render(<DataTable types={types} columns={columns} rows={rows} />);

      expect(body().queryAllByRole("rowheader")).toEqual([]);
    });
  });

  /**
   * What `columnsFor` promises the compiler is asserted in `DataTable.test-d.tsx`,
   * where it belongs: it is a typing helper and the defect it answers is a typing
   * defect. What is asserted here is the half a type check cannot see -- that
   * what it hands back is a column this component actually reads.
   */
  describe("cell values", () => {
    it.each([
      ["0", 0, "0"],
      ["false", false, "false"],
      ["true", true, "true"],
      ["a string", "text", "text"],
      ["a plain object", { a: 1 }, '{"a":1}'],
      ["an array", [1, 2], "[1,2]"],
      ["undefined", undefined, "-"],
      ["null", null, "-"],
      ["an empty string", "", "-"],
    ])("renders %s", (_, value, text) => {
      render(<DataTable types={{ v: { label: "V" } }} columns={["v"]} rows={[{ id: 1, v: value }]} />);
      expect(screen.getByRole("cell")).toHaveTextContent(text);
    });

    it("renders a React element as is", () => {
      render(<DataTable types={{ v: { label: "V" } }} columns={["v"]} rows={[{ id: 1, v: <b>bold</b> }]} />);
      expect(screen.getByText("bold").tagName).toBe("B");
    });

    it("renders n/a when the value cannot be turned into text", () => {
      const circular: Record<string, unknown> = {};
      circular.self = circular;
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      render(<DataTable types={{ v: { label: "V" } }} columns={["v"]} rows={[{ id: 1, v: circular }]} />);
      expect(screen.getByRole("cell")).toHaveTextContent("n/a");
      expect(error).toHaveBeenCalledTimes(1);
      error.mockRestore();
    });
  });

  describe("empty and loading states", () => {
    const body = (container: HTMLElement) => container.querySelector("tbody") as HTMLElement;

    it("reads No data, in one row spanning every column, when there are no rows", () => {
      const { container } = render(<DataTable rows={[]} types={types} columns={columns} />);

      const cells = body(container).querySelectorAll("td");
      expect(cells).toHaveLength(1);
      expect(cells[0]).toHaveAttribute("colspan", String(columns.length));
      expect(cells[0]).toHaveTextContent("No data");
      expect(screen.getAllByRole("columnheader")).toHaveLength(columns.length);
    });

    it("draws the empty state it is given instead of the default", () => {
      render(<DataTable rows={[]} types={types} columns={columns} emptyState={<p>Nothing played yet</p>} />);

      expect(within(screen.getByRole("table")).getByText("Nothing played yet")).toBeInTheDocument();
      expect(screen.queryByText("No data")).not.toBeInTheDocument();
    });

    it("shows no empty state when there are rows", () => {
      render(<DataTable rows={rows} types={types} columns={columns} emptyState={<p>Nothing</p>} />);

      expect(screen.queryByText("Nothing")).not.toBeInTheDocument();
      expect(screen.queryByText("No data")).not.toBeInTheDocument();
    });

    it("marks the table busy and draws placeholders instead of the empty state while loading", () => {
      const { container } = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
      expect(screen.queryByText("No data")).not.toBeInTheDocument();
      expect(body(container).querySelectorAll("tr").length).toBeGreaterThan(0);
      expect(body(container).querySelectorAll("tr")[0].querySelectorAll("td")).toHaveLength(columns.length);
    });

    it("replaces the rows with as many placeholders while loading", () => {
      const { container } = render(<DataTable rows={rows} types={types} columns={columns} isLoading />);

      expect(screen.queryByText("Coltrane")).not.toBeInTheDocument();
      expect(body(container).querySelectorAll("tr")).toHaveLength(rows.length);
    });

    it("is not busy when it is not loading", () => {
      render(<DataTable rows={rows} types={types} columns={columns} />);

      expect(screen.getByRole("table")).not.toHaveAttribute("aria-busy");
    });

    it("gives the empty body the height of the loading placeholders", () => {
      const loading = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);
      const placeholderRows = body(loading.container).querySelectorAll("tr");
      const rowHeight = placeholderRows[0].className.match(/\bh-(\d+)\b/);
      loading.unmount();
      const empty = render(<DataTable rows={[]} types={types} columns={columns} />);

      expect(rowHeight).not.toBeNull();
      const emptyHeight = (empty.container.querySelector("tbody td") as HTMLElement).className.match(/\bh-(\d+)\b/);
      expect(Number(emptyHeight?.[1])).toBe(placeholderRows.length * Number(rowHeight?.[1]));
    });

    it("draws at most 10 placeholders over many rows, 5 over none", () => {
      const many = Array.from({ length: 200 }, (_, id) => ({ id, firstName: "A" }));
      const over = render(<DataTable rows={many} types={types} columns={columns} isLoading />);
      expect(body(over.container).querySelectorAll("tr")).toHaveLength(10);
      over.unmount();

      const some = render(<DataTable rows={rows.slice(0, 3)} types={types} columns={columns} isLoading />);
      expect(body(some.container).querySelectorAll("tr")).toHaveLength(3);
      some.unmount();

      const none = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);
      expect(body(none.container).querySelectorAll("tr")).toHaveLength(5);
    });

    it.each([false, ""])("falls back to No data for emptyState %j", (emptyState) => {
      render(<DataTable rows={[]} types={types} columns={columns} emptyState={emptyState} />);

      expect(within(screen.getByRole("table")).getByText("No data")).toBeInTheDocument();
    });

    it("draws an emptyState of 0 rather than the default", () => {
      render(<DataTable rows={[]} types={types} columns={columns} emptyState={0} />);

      expect(screen.queryByText("No data")).not.toBeInTheDocument();
      expect(screen.getByRole("table")).toHaveTextContent("0");
    });

    describe("status region", () => {
      const statusText = () => screen.getByRole("status").textContent;

      it("exists before anything happens, outside the table, empty", () => {
        render(<DataTable rows={rows} types={types} columns={columns} />);

        const status = screen.getByRole("status");
        expect(status).toBeEmptyDOMElement();
        expect(screen.getByRole("table")).not.toContainElement(status);
      });

      it("says nothing on mount of an initially empty table", () => {
        render(<DataTable rows={[]} types={types} columns={columns} />);

        expect(statusText()).toBe("");
      });

      it("says Loading when loading starts, and stays out of the busy table", () => {
        const { rerender } = render(<DataTable rows={rows} types={types} columns={columns} />);
        const status = screen.getByRole("status");

        rerender(<DataTable rows={rows} types={types} columns={columns} isLoading />);

        expect(screen.getByRole("status")).toBe(status);
        expect(statusText()).toBe("Loading");
        expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
        expect(screen.getByRole("table")).not.toContainElement(status);
      });

      it("says Loading once, not also inside the table", () => {
        render(<DataTable rows={[]} types={types} columns={columns} isLoading />);

        expect(screen.getAllByText("Loading")).toHaveLength(1);
        expect(screen.getByRole("table")).not.toHaveTextContent("Loading");
      });

      it("goes quiet when loading ends on rows", () => {
        const { rerender } = render(<DataTable rows={rows} types={types} columns={columns} isLoading />);

        rerender(<DataTable rows={rows} types={types} columns={columns} />);

        expect(statusText()).toBe("");
      });

      it("announces the empty announcement when loading ends empty", () => {
        const { rerender } = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);

        rerender(<DataTable rows={[]} types={types} columns={columns} />);

        expect(statusText()).toBe("No data");
      });

      it("announces a string emptyState when no announcement is given", () => {
        const { rerender } = render(
          <DataTable rows={[]} types={types} columns={columns} isLoading emptyState="Nothing" />,
        );

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyState="Nothing" />);

        expect(statusText()).toBe("Nothing");
      });

      it("falls back to the default when emptyAnnouncement is an empty string", () => {
        const { rerender } = render(
          <DataTable rows={[]} types={types} columns={columns} isLoading emptyState="Nothing" emptyAnnouncement="" />,
        );

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyState="Nothing" emptyAnnouncement="" />);

        expect(statusText()).toBe("Nothing");
      });

      it("falls back to the default when emptyAnnouncement is blank", () => {
        const { rerender } = render(
          <DataTable rows={[]} types={types} columns={columns} isLoading emptyState="Nothing" emptyAnnouncement="  " />,
        );

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyState="Nothing" emptyAnnouncement="  " />);

        expect(statusText()).toBe("Nothing");
      });

      it("falls back to No data when emptyState is a blank string and no announcement is given", () => {
        const { rerender } = render(<DataTable rows={[]} types={types} columns={columns} isLoading emptyState="  " />);

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyState="  " />);

        expect(statusText()).toBe("No data");
      });

      describe.each([
        ["a number", 5 as unknown as string, "5"],
        ["a node", (<b>Nothing</b>) as unknown as string, "Nothing"],
      ])("when emptyAnnouncement is %s", (_label, value, text) => {
        it("does not throw with rows", () => {
          render(<DataTable rows={rows} types={types} columns={columns} emptyAnnouncement={value} />);

          expect(screen.getByRole("table")).toBeInTheDocument();
          expect(statusText()).toBe("");
        });

        it("announces it when a load ends empty", () => {
          const { rerender } = render(
            <DataTable rows={[]} types={types} columns={columns} isLoading emptyAnnouncement={value} />,
          );

          rerender(<DataTable rows={[]} types={types} columns={columns} emptyAnnouncement={value} />);

          expect(statusText()).toBe(text);
        });
      });

      it("announces nothing when rows disappear without a load", () => {
        const { rerender } = render(
          <DataTable rows={rows} types={types} columns={columns} emptyAnnouncement="None match" />,
        );

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyAnnouncement="None match" />);

        expect(statusText()).toBe("");
      });

      it("announces a changed emptyAnnouncement while the table stays empty", () => {
        const { rerender } = render(
          <DataTable rows={[]} types={types} columns={columns} isLoading emptyAnnouncement="None yet" />,
        );
        rerender(<DataTable rows={[]} types={types} columns={columns} emptyAnnouncement="None yet" />);

        rerender(<DataTable rows={[]} types={types} columns={columns} emptyAnnouncement="None match" />);

        expect(statusText()).toBe("None match");
      });

      it("announces emptyAnnouncement, not the text of a node emptyState", () => {
        const emptyState = (
          <>
            <p>Nothing played yet</p>
            <button type="button">Reset</button>
          </>
        );
        const { rerender } = render(
          <DataTable
            rows={[]}
            types={types}
            columns={columns}
            emptyState={emptyState}
            emptyAnnouncement="No musician"
            isLoading
          />,
        );

        rerender(
          <DataTable
            rows={[]}
            types={types}
            columns={columns}
            emptyState={emptyState}
            emptyAnnouncement="No musician"
          />,
        );

        expect(statusText()).toBe("No musician");
      });

      it("forgets the announcement once rows arrive or loading starts again", () => {
        const { rerender } = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);
        rerender(<DataTable rows={[]} types={types} columns={columns} />);

        rerender(<DataTable rows={rows} types={types} columns={columns} />);
        expect(statusText()).toBe("");

        rerender(<DataTable rows={[]} types={types} columns={columns} />);
        expect(statusText()).toBe("");

        rerender(<DataTable rows={[]} types={types} columns={columns} isLoading />);
        expect(statusText()).toBe("Loading");
      });

      it("keeps the announcement while the table stays empty and rerenders", () => {
        const { rerender } = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);
        rerender(<DataTable rows={[]} types={types} columns={columns} />);

        rerender(<DataTable rows={[]} types={types} columns={columns} className="x" />);

        expect(statusText()).toBe("No data");
      });
    });

    it("matches the snapshot when empty", () => {
      const { container } = render(<DataTable rows={[]} types={types} columns={columns} />);

      expect(container).toMatchSnapshot();
    });

    it("matches the snapshot when loading", () => {
      const { container } = render(<DataTable rows={[]} types={types} columns={columns} isLoading />);

      expect(container).toMatchSnapshot();
    });

    it("traps no focus: neither state has a tab stop", () => {
      const { container, rerender } = render(
        <DataTable rows={[]} types={types} columns={columns} onRowClick={() => undefined} />,
      );
      expect(container.querySelectorAll("[tabindex]")).toHaveLength(0);

      rerender(<DataTable rows={[]} types={types} columns={columns} onRowClick={() => undefined} isLoading />);
      expect(container.querySelectorAll("[tabindex]")).toHaveLength(0);
    });
  });

  describe("a column missing from types", () => {
    it("is skipped with one console.error instead of throwing", () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { rerender } = render(<DataTable types={types} columns={["firstName", "ghost"]} rows={rows} />);
      rerender(<DataTable types={types} columns={["firstName", "ghost"]} rows={rows} />);

      expect(screen.getAllByRole("columnheader")).toHaveLength(1);
      expect(screen.getAllByRole("row")[1].querySelectorAll("td")).toHaveLength(1);
      expect(error).toHaveBeenCalledTimes(1);
      expect(error.mock.calls[0][0]).toContain("ghost");
      error.mockRestore();
    });
  });

  describe("columnsFor", () => {
    interface Musician extends Record<string, unknown> {
      id: number;
      firstName: string;
      lastName: string;
    }

    const column = columnsFor<Musician>();

    it("builds columns the table reads like any other", () => {
      render(
        <DataTable<Musician>
          types={{
            name: column({
              label: "Name",
              get: (row) => `${row.firstName} ${row.lastName}`,
              format: (name) => name.toUpperCase(),
            }),
          }}
          columns={["name"]}
          rows={rows}
          rowKey="id"
        />,
      );

      expect(screen.getByText("JOHN COLTRANE")).toBeInTheDocument();
    });

    it("hands back the column it was given, adding nothing", () => {
      // An identity function, deliberately: it exists to give inference
      // somewhere to happen, and a helper that quietly filled in a default
      // would be doing something the type does not say.
      const spec = { label: "Name", get: (row: Musician) => row.firstName };

      expect(column(spec)).toBe(spec);
    });
  });
});
