import { type DatePresetKey, type DateRange, localToday, resolveDateRange } from "@msqd/lydia/Models/Filters";
import { filterTransactions } from "@msqd/lydia/Models/Transactions/filtering";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ComponentProps, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DateRangeSelector } from "./DateRangeSelector";
import { DATE_PRESET_LABELS } from "./presets";

describe("DateRangeSelector", () => {
  it("renders with default props", () => {
    const { container } = render(<DateRangeSelector />);
    const dateInputs = screen.getAllByLabelText(/date/i);

    expect(dateInputs).toHaveLength(2);
    expect(dateInputs[0]).toHaveAttribute("type", "date");
    expect(dateInputs[1]).toHaveAttribute("type", "date");

    // Snapshot test
    expect(container).toMatchSnapshot();
  });

  it("renders with label", () => {
    const label = "Date Range";
    render(<DateRangeSelector label={label} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("renders with initial values", () => {
    const initialValue = {
      startDate: "2025-05-01",
      endDate: "2025-05-10",
    };

    render(<DateRangeSelector value={initialValue} />);

    const dateInputs = screen.getAllByLabelText(/date/i);
    expect(dateInputs[0]).toHaveValue(initialValue.startDate);
    expect(dateInputs[1]).toHaveValue(initialValue.endDate);
  });

  it("calls onChange when start date changes", () => {
    const handleChange = vi.fn();
    render(<DateRangeSelector onChange={handleChange} />);

    const dateInputs = screen.getAllByLabelText(/date/i);
    const startDateInput = dateInputs[0]!;

    fireEvent.change(startDateInput, { target: { value: "2025-05-01" } });

    expect(handleChange).toHaveBeenCalledWith({
      startDate: "2025-05-01",
      endDate: "",
    });
  });

  it("calls onChange when end date changes", () => {
    const handleChange = vi.fn();
    render(<DateRangeSelector onChange={handleChange} />);

    const dateInputs = screen.getAllByLabelText(/date/i);
    const endDateInput = dateInputs[1]!;

    fireEvent.change(endDateInput, { target: { value: "2025-05-10" } });

    expect(handleChange).toHaveBeenCalledWith({
      startDate: "",
      endDate: "2025-05-10",
    });
  });

  it("preserves existing date when changing one date", () => {
    const initialValue = {
      startDate: "2025-05-01",
      endDate: "2025-05-10",
    };

    const handleChange = vi.fn();
    render(<DateRangeSelector value={initialValue} onChange={handleChange} />);

    const dateInputs = screen.getAllByLabelText(/date/i);
    const endDateInput = dateInputs[1]!;

    fireEvent.change(endDateInput, { target: { value: "2025-05-15" } });

    expect(handleChange).toHaveBeenCalledWith({
      startDate: "2025-05-01",
      endDate: "2025-05-15",
    });
  });

  it("applies custom className", () => {
    const { container } = render(<DateRangeSelector className="custom-class" />);

    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("handles aria labels correctly", () => {
    const startPlaceholder = "From";
    const endPlaceholder = "To";

    render(<DateRangeSelector startDatePlaceholder={startPlaceholder} endDatePlaceholder={endPlaceholder} />);

    const startInput = screen.getByLabelText(startPlaceholder);
    const endInput = screen.getByLabelText(endPlaceholder);

    expect(startInput).toHaveAttribute("aria-label", startPlaceholder);
    expect(endInput).toHaveAttribute("aria-label", endPlaceholder);
  });

  /**
   * Rendered without effects, which is what a server render gives and what the browser paints
   * before the first effect flushes. Anything derived from props has to be right here.
   */
  describe("first render, before any effect runs", () => {
    it("shows the range error", () => {
      const html = renderToStaticMarkup(
        <DateRangeSelector label="When" value={{ startDate: "2026-08-20", endDate: "2026-08-10" }} />,
      );

      expect(html).toContain("Start date cannot be after end date");
    });

    it("already forbids past dates when asked to", () => {
      const today = localToday();

      const html = renderToStaticMarkup(<DateRangeSelector disablePastDates />);

      expect(html).toContain(`min="${today}"`);
    });

    it("already forbids future dates when asked to", () => {
      const today = localToday();

      const html = renderToStaticMarkup(<DateRangeSelector disableFutureDates />);

      expect(html).toContain(`max="${today}"`);
    });
  });

  describe("validation", () => {
    it("reports a start date after the end date", () => {
      render(<DateRangeSelector label="When" value={{ startDate: "2026-08-20", endDate: "2026-08-10" }} />);

      expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
    });

    it("reports nothing for a valid range", () => {
      render(<DateRangeSelector label="When" value={{ startDate: "2026-08-10", endDate: "2026-08-20" }} />);

      expect(screen.queryByText("Start date cannot be after end date")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Start date")).toBeInTheDocument();
    });

    // Where main showed an error (the start string sorts after the end), the message is main's.
    it.each([
      ["2026-02-30", "2026-02-01", "Start date cannot be after end date"],
      ["2026-02-01", "2026-02-30", "Enter a valid date range"],
      ["zzz", "2026-02-01", "Start date cannot be after end date"],
      ["2026-02-01", "zzz", "Enter a valid date range"],
      ["2026-02-06", "2026-02-05T10:00", "Start date cannot be after end date"],
      ["2026-02-05T10:00", "2026-02-06", "Enter a valid date range"],
    ])("reports a range from %s to %s that does not resolve: %s", (startDate, endDate, message) => {
      render(<DateRangeSelector label="When" value={{ startDate, endDate }} />);

      expect(screen.getByText(message)).toBeInTheDocument();
    });

    it("reports nothing when only one date is set", () => {
      render(<DateRangeSelector label="When" value={{ startDate: "2026-08-20", endDate: "" }} />);

      expect(screen.queryByText("Start date cannot be after end date")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Start date")).toBeInTheDocument();
    });
  });

  describe("bounds", () => {
    afterEach(() => vi.useRealTimers());

    it("keeps a tighter explicit minDate rather than loosening it to today", () => {
      const tomorrow = localToday(new Date(Date.now() + 86_400_000));

      render(<DateRangeSelector disablePastDates minDate={tomorrow} />);

      expect(screen.getByLabelText("Start date")).toHaveAttribute("min", tomorrow);
    });

    it("uses the local day near midnight, not the UTC one", () => {
      const originalTimeZone = process.env.TZ;
      process.env.TZ = "America/New_York";
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-08-16T02:00:00Z"));

      try {
        render(<DateRangeSelector disablePastDates disableFutureDates />);

        expect(screen.getByLabelText("Start date")).toHaveAttribute("min", "2026-08-15");
        expect(screen.getByLabelText("Start date")).toHaveAttribute("max", "2026-08-15");
      } finally {
        process.env.TZ = originalTimeZone;
      }
    });

    it("follows the clock rather than freezing today at mount", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-08-15T23:59:00Z"));
      const { rerender } = render(<DateRangeSelector disablePastDates />);
      expect(screen.getByLabelText("Start date")).toHaveAttribute("min", "2026-08-15");

      vi.setSystemTime(new Date("2026-08-16T00:01:00Z"));
      rerender(<DateRangeSelector disablePastDates />);

      expect(screen.getByLabelText("Start date")).toHaveAttribute("min", "2026-08-16");
    });
  });
});

describe("DateRangeSelector error", () => {
  const reversed = { startDate: "2025-05-10", endDate: "2025-05-01" };

  it.each([
    ["with", "Period"],
    ["without", undefined],
  ])("shows and announces its error %s a label", (_, label) => {
    render(<DateRangeSelector label={label} value={reversed} />);
    const error = screen.getByText("Start date cannot be after end date");

    for (const input of screen.getAllByLabelText(/date/i)) {
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", error.id);
    }
  });

  it("names the pair of inputs by its label", () => {
    render(<DateRangeSelector label="Period" />);
    const group = screen.getByRole("group", { name: "Period" });
    expect(group.tagName).toBe("FIELDSET");
    expect(group.querySelector("legend")).toHaveTextContent("Period");
  });

  it("keeps the error out of the group's name, though the legend holds it", () => {
    render(<DateRangeSelector label="Period" value={reversed} />);
    const group = screen.getByRole("group", { name: "Period" });
    expect(group.querySelector("legend")).toHaveTextContent("Start date cannot be after end date");
  });

  it("leaves the group unnamed without a label", () => {
    render(<DateRangeSelector value={reversed} />);
    expect(screen.getByRole("group")).not.toHaveAccessibleName();
  });

  it("marks nothing invalid without an error", () => {
    render(<DateRangeSelector label="Period" />);
    for (const input of screen.getAllByLabelText(/date/i)) {
      expect(input).not.toHaveAttribute("aria-invalid");
      expect(input).not.toHaveAttribute("aria-describedby");
    }
  });
});

describe("DateRangeSelector presets and hour precision", () => {
  const originalTimeZone = process.env.TZ;
  const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTimeZone;
  });

  const at = (zone: string, instant: string) => {
    process.env.TZ = zone;
    vi.useFakeTimers();
    vi.setSystemTime(new Date(instant));
  };

  describe("without the new props", () => {
    it("shows neither presets nor time inputs", () => {
      render(<DateRangeSelector />);

      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Start date")).toHaveAttribute("type", "date");
    });

    it("emits the same shape as before, with no bounds", () => {
      const handleChange = vi.fn();
      render(<DateRangeSelector onChange={handleChange} />);

      fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2025-05-01" } });

      expect(handleChange.mock.calls[0]?.[0]).toStrictEqual({ startDate: "2025-05-01", endDate: "" });
    });
  });

  describe("presets", () => {
    it("offers 1 h, 24 h, 7 d, 30 d and Custom, with datetime inputs hidden", () => {
      render(<DateRangeSelector precision="hour" />);

      expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual([
        "1 h",
        "24 h",
        "7 d",
        "30 d",
        "Custom",
      ]);
      expect(screen.queryByLabelText(/date/i)).not.toBeInTheDocument();
    });

    it("offers the presets it is given, in order", () => {
      render(<DateRangeSelector precision="hour" presets={["30d", "1h"]} />);

      expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["30 d", "1 h", "Custom"]);
    });

    it("offers presets at day precision when asked, and none when the list is empty", () => {
      const { rerender } = render(<DateRangeSelector presets={["24h"]} />);
      expect(screen.getByRole("button", { name: "24 h" })).toBeInTheDocument();

      rerender(<DateRangeSelector precision="hour" presets={[]} />);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("type", "datetime-local");
    });

    it("marks the selected preset, and nothing else, as pressed", () => {
      render(<DateRangeSelector precision="hour" value={{ startDate: "", endDate: "", preset: "7d" }} />);

      expect(pressed("7 d")).toBe("true");
      expect(pressed("1 h")).toBe("false");
      expect(pressed("Custom")).toBe("false");
    });

    it("emits the range from now, with the local offset, and the preset", () => {
      at("Europe/Paris", "2026-12-05T13:00:00Z");
      const handleChange = vi.fn();
      render(<DateRangeSelector precision="hour" onChange={handleChange} />);

      fireEvent.click(screen.getByRole("button", { name: "24 h" }));

      expect(handleChange).toHaveBeenCalledWith({
        startDate: "2026-12-04T14:00",
        endDate: "2026-12-05T14:00",
        preset: "24h",
        from: "2026-12-04T14:00:00+01:00",
        to: "2026-12-05T14:00:00+01:00",
      });
    });

    it.each([
      ["1h", "2026-12-05T13:00:00+01:00"],
      ["24h", "2026-12-04T14:00:00+01:00"],
      ["7d", "2026-11-28T14:00:00+01:00"],
      ["30d", "2026-11-05T14:00:00+01:00"],
    ] as const)("starts %s before now", (preset, from) => {
      at("Europe/Paris", "2026-12-05T13:00:00Z");
      const handleChange = vi.fn();
      render(<DateRangeSelector precision="hour" onChange={handleChange} />);

      fireEvent.click(screen.getByRole("button", { name: DATE_PRESET_LABELS[preset] }));

      expect(handleChange.mock.calls[0]?.[0]).toMatchObject({ preset, from, to: "2026-12-05T14:00:00+01:00" });
    });

    describe("across a DST change in Europe/Paris", () => {
      it("24 h is 24 elapsed hours over the spring change, so the offset changes", () => {
        at("Europe/Paris", "2026-03-29T10:00:00Z");
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" onChange={handleChange} />);

        fireEvent.click(screen.getByRole("button", { name: "24 h" }));

        expect(handleChange.mock.calls[0]?.[0]).toMatchObject({
          from: "2026-03-28T11:00:00+01:00",
          to: "2026-03-29T12:00:00+02:00",
        });
      });

      it("1 h straddling the spring gap skips the missing hour", () => {
        at("Europe/Paris", "2026-03-29T01:30:00Z");
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" onChange={handleChange} />);

        fireEvent.click(screen.getByRole("button", { name: "1 h" }));

        expect(handleChange.mock.calls[0]?.[0]).toMatchObject({
          from: "2026-03-29T01:30:00+01:00",
          to: "2026-03-29T03:30:00+02:00",
        });
      });

      it("24 h is 24 elapsed hours over the autumn change", () => {
        at("Europe/Paris", "2026-10-25T11:00:00Z");
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" onChange={handleChange} />);

        fireEvent.click(screen.getByRole("button", { name: "24 h" }));

        expect(handleChange.mock.calls[0]?.[0]).toMatchObject({
          from: "2026-10-24T13:00:00+02:00",
          to: "2026-10-25T12:00:00+01:00",
        });
      });

      it("7 d keeps the wall-clock time over the spring change", () => {
        at("Europe/Paris", "2026-04-02T10:00:00Z");
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" onChange={handleChange} />);

        fireEvent.click(screen.getByRole("button", { name: "7 d" }));

        expect(handleChange.mock.calls[0]?.[0]).toMatchObject({
          from: "2026-03-26T12:00:00+01:00",
          to: "2026-04-02T12:00:00+02:00",
        });
      });
    });

    it("is operable from the keyboard", async () => {
      const user = userEvent.setup();
      const handleChange = vi.fn();
      render(<DateRangeSelector precision="hour" onChange={handleChange} />);

      await user.tab();
      await user.keyboard("{Tab}{Enter}");

      expect(screen.getByRole("button", { name: "24 h" })).toHaveFocus();
      expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ preset: "24h" }));
    });
  });

  describe("custom range", () => {
    it("reveals the datetime inputs under Custom only", () => {
      const { rerender } = render(
        <DateRangeSelector precision="hour" value={{ startDate: "", endDate: "", preset: "1h" }} />,
      );
      expect(screen.queryByLabelText("Start date and time")).not.toBeInTheDocument();

      rerender(<DateRangeSelector precision="hour" value={{ startDate: "", endDate: "", preset: "custom" }} />);

      expect(pressed("Custom")).toBe("true");
      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("type", "datetime-local");
      expect(screen.getByLabelText("End date and time")).toHaveAttribute("type", "datetime-local");
    });

    it.each([
      ["1h", "2026-12-05T13:37:12+01:00"],
      ["24h", "2026-12-04T14:37:12+01:00"],
      ["7d", "2026-11-28T14:37:12+01:00"],
      ["30d", "2026-11-05T14:37:12+01:00"],
    ] as const)("keeps the exact range of %s when Custom is selected at 14:37", (preset, from) => {
      at("Europe/Paris", "2026-12-05T13:37:12Z");
      const handleChange = vi.fn();
      const Harness = () => {
        const [range, setRange] = useState<DateRange>({ startDate: "", endDate: "" });
        return (
          <DateRangeSelector
            precision="hour"
            value={range}
            onChange={(next) => {
              handleChange(next);
              setRange(next);
            }}
          />
        );
      };
      render(<Harness />);
      fireEvent.click(screen.getByRole("button", { name: DATE_PRESET_LABELS[preset] }));

      fireEvent.click(screen.getByRole("button", { name: "Custom" }));

      expect(handleChange).toHaveBeenLastCalledWith({
        startDate: handleChange.mock.calls[0]![0].startDate,
        endDate: "2026-12-05T14:00",
        preset: "custom",
        from,
        to: "2026-12-05T14:37:12+01:00",
      });
      expect(screen.getByLabelText("End date and time")).toHaveValue("2026-12-05T14:00");
    });

    const Harness = ({
      precision,
      handleChange,
    }: {
      precision: "day" | "hour";
      handleChange: (r: DateRange) => void;
    }) => {
      const [range, setRange] = useState<DateRange>({ startDate: "", endDate: "" });
      return (
        <DateRangeSelector
          precision={precision}
          presets={["1h", "24h"]}
          value={range}
          onChange={(next) => {
            handleChange(next);
            setRange(next);
          }}
        />
      );
    };

    it.each([
      ["hour", "1 h"],
      ["hour", "24 h"],
      ["day", "1 h"],
      ["day", "24 h"],
    ] as const)(
      "restores the range of %s precision %s then Custom exactly from its stored from and to",
      (precision, name) => {
        at("Europe/Paris", "2026-12-05T00:30:00Z");
        const handleChange = vi.fn();
        render(<Harness precision={precision} handleChange={handleChange} />);
        fireEvent.click(screen.getByRole("button", { name }));
        fireEvent.click(screen.getByRole("button", { name: "Custom" }));

        const [change] = handleChange.mock.lastCall as [DateRange];
        const { startDate, endDate, preset, from, to } = change;

        expect(resolveDateRange({ preset, from, to })).toStrictEqual({ from, to });
        expect(resolveDateRange({ preset, startDate, endDate, from, to })).toStrictEqual({ from, to });
        expect(to).toBe("2026-12-05T01:30:00+01:00");
      },
    );

    it("does not show the repeated hour of a DST fall-back as an empty range", () => {
      at("Europe/Paris", "2026-10-25T01:37:00Z");
      const handleChange = vi.fn();
      render(<Harness precision="hour" handleChange={handleChange} />);

      fireEvent.click(screen.getByRole("button", { name: "1 h" }));
      fireEvent.click(screen.getByRole("button", { name: "Custom" }));

      const emitted = handleChange.mock.lastCall?.[0] as DateRange;
      expect(emitted.startDate).toBe(emitted.endDate);
      expect(emitted).toMatchObject({ from: "2026-10-25T02:37:00+02:00", to: "2026-10-25T02:37:00+01:00" });
      expect(screen.queryByText("End date and time must be after the start")).not.toBeInTheDocument();
    });

    describe("a custom range stored as its from and to", () => {
      const stored = {
        startDate: "",
        endDate: "",
        preset: "custom",
        from: "2026-12-04T14:37:12+01:00",
        to: "2026-12-05T14:37:12+01:00",
      } as const;

      it("restores with Custom pressed and the inputs filled, floored to the hour", () => {
        process.env.TZ = "Europe/Paris";
        render(<DateRangeSelector precision="hour" value={stored} />);

        expect(pressed("Custom")).toBe("true");
        expect(screen.getByLabelText("Start date and time")).toHaveValue("2026-12-04T14:00");
        expect(screen.getByLabelText("End date and time")).toHaveValue("2026-12-05T14:00");
        expect(screen.queryByText(/must be after|cannot be after/)).not.toBeInTheDocument();
      });

      it("keeps the other bound when the start is edited", () => {
        process.env.TZ = "Europe/Paris";
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" value={stored} onChange={handleChange} />);

        fireEvent.change(screen.getByLabelText("Start date and time"), { target: { value: "2026-12-04T15:20" } });

        expect(handleChange).toHaveBeenCalledWith({
          startDate: "2026-12-04T15:00",
          endDate: "2026-12-05T14:00",
          preset: "custom",
          from: "2026-12-04T15:00:00+01:00",
          to: "2026-12-05T14:37:12+01:00",
        });
      });

      it("keeps the other bound when the end is edited", () => {
        process.env.TZ = "Europe/Paris";
        const handleChange = vi.fn();
        render(<DateRangeSelector precision="hour" value={stored} onChange={handleChange} />);

        fireEvent.change(screen.getByLabelText("End date and time"), { target: { value: "2026-12-05T18:00" } });

        expect(handleChange).toHaveBeenCalledWith({
          startDate: "2026-12-04T14:00",
          endDate: "2026-12-05T18:00",
          preset: "custom",
          from: "2026-12-04T14:37:12+01:00",
          to: "2026-12-05T18:00:00+01:00",
        });
      });

      it.each([
        ["with presets", { presets: ["24h" as const] }],
        ["without presets", {}],
      ])("restores at day precision %s, the end being the day of the last instant", (_name, extra) => {
        process.env.TZ = "Europe/Paris";
        const handleChange = vi.fn();
        render(
          <DateRangeSelector
            {...extra}
            onChange={handleChange}
            value={{ ...stored, from: "2026-12-04T01:30:00+01:00", to: "2026-12-05T01:30:00+01:00" }}
          />,
        );

        expect(screen.getByLabelText("Start date")).toHaveValue("2026-12-04");
        expect(screen.getByLabelText("End date")).toHaveValue("2026-12-05");
        // Custom is pressed only where presets are shown.
        if ("presets" in extra) {
          expect(pressed("Custom")).toBe("true");
        } else {
          expect(screen.queryByRole("button", { name: "Custom" })).not.toBeInTheDocument();
        }

        fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-03" } });

        expect(handleChange).toHaveBeenCalledWith({
          startDate: "2026-12-03",
          endDate: "2026-12-05",
          preset: "custom",
          from: "2026-12-03T00:00:00+01:00",
          to: "2026-12-05T01:30:00+01:00",
        });
      });

      it("restores a day range that ends on a day boundary with that day as its end", () => {
        process.env.TZ = "Europe/Paris";
        render(
          <DateRangeSelector
            presets={["24h"]}
            value={{ ...stored, from: "2026-12-04T00:00:00+01:00", to: "2026-12-06T00:00:00+01:00" }}
          />,
        );

        expect(screen.getByLabelText("Start date")).toHaveValue("2026-12-04");
        expect(screen.getByLabelText("End date")).toHaveValue("2026-12-05");
      });

      it("leaves the inputs empty for stored bounds that are not valid", () => {
        render(<DateRangeSelector precision="hour" value={{ ...stored, from: "1", to: "2" }} />);

        expect(screen.getByLabelText("Start date and time")).toHaveValue("");
        expect(screen.getByLabelText("End date and time")).toHaveValue("");
      });

      it("shows the stored bounds, which apply, not other typed dates", () => {
        process.env.TZ = "Europe/Paris";
        render(
          <DateRangeSelector
            precision="hour"
            value={{ ...stored, startDate: "2026-12-01T08:00", endDate: "2026-12-02T08:00" }}
          />,
        );

        expect(screen.getByLabelText("Start date and time")).toHaveValue("2026-12-04T14:00");
        expect(screen.getByLabelText("End date and time")).toHaveValue("2026-12-05T14:00");
      });

      it("restores the repeated hour of a DST fall-back without an error", () => {
        process.env.TZ = "Europe/Paris";
        render(
          <DateRangeSelector
            precision="hour"
            value={{ ...stored, from: "2026-10-25T02:37:00+02:00", to: "2026-10-25T02:37:00+01:00" }}
          />,
        );

        expect(screen.getByLabelText("Start date and time")).toHaveValue("2026-10-25T02:00");
        expect(screen.getByLabelText("End date and time")).toHaveValue("2026-10-25T02:00");
        expect(screen.queryByText(/must be after|cannot be after|valid date range/)).not.toBeInTheDocument();
      });
    });

    describe("an edit of a range whose stored bounds no longer match the inputs", () => {
      // 1 to 5 March, inclusive, stored with its bounds as the `DateRange` JSDoc tells consumers to.
      const inputOf = (precision: "day" | "hour", day: string) => (precision === "hour" ? `${day}T00:00` : day);
      const storedRange = (precision: "day" | "hour"): DateRange => ({
        startDate: inputOf(precision, "2026-03-01"),
        endDate: inputOf(precision, "2026-03-05"),
        preset: "custom",
        from: "2026-03-01T00:00:00+00:00",
        to: "2026-03-06T00:00:00+00:00",
      });
      const Controlled = ({
        precision,
        presets,
        handleChange,
      }: {
        precision: "day" | "hour";
        presets?: DatePresetKey[];
        handleChange: (r: DateRange) => void;
      }) => {
        const [range, setRange] = useState<DateRange>(storedRange(precision));
        return (
          <DateRangeSelector
            precision={precision}
            presets={presets}
            value={range}
            onChange={(next) => {
              handleChange(next);
              setRange(next);
            }}
          />
        );
      };
      const configurations: ["day" | "hour", string, DatePresetKey[] | undefined][] = [
        ["day", "without presets", undefined],
        ["day", "with presets", ["24h"]],
        ["hour", "without presets", []],
        ["hour", "with presets", undefined],
      ];
      const startLabel = (precision: "day" | "hour") => (precision === "hour" ? "Start date and time" : "Start date");
      const endLabel = (precision: "day" | "hour") => (precision === "hour" ? "End date and time" : "End date");

      it.each(configurations)(
        "at %s precision %s, a start typed after the end emits no bounds and shows the error",
        (precision, _name, presets) => {
          process.env.TZ = "UTC";
          const handleChange = vi.fn();
          render(<Controlled precision={precision} presets={presets} handleChange={handleChange} />);

          fireEvent.change(screen.getByLabelText(startLabel(precision)), {
            target: { value: inputOf(precision, "2026-03-10") },
          });

          const emitted = handleChange.mock.lastCall?.[0] as DateRange;
          expect(emitted).toStrictEqual({
            startDate: inputOf(precision, "2026-03-10"),
            // The inputs show the stored bounds: at hour precision, the exclusive end of 5 March.
            endDate: precision === "hour" ? "2026-03-06T00:00" : "2026-03-05",
            preset: "custom",
          });
          expect(resolveDateRange(emitted)).toStrictEqual({});
          expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
        },
      );

      it.each(configurations)(
        "at %s precision %s, an end edit emits the bounds of the inputs",
        (precision, _name, presets) => {
          process.env.TZ = "UTC";
          const handleChange = vi.fn();
          render(<Controlled precision={precision} presets={presets} handleChange={handleChange} />);

          fireEvent.change(screen.getByLabelText(endLabel(precision)), {
            target: { value: inputOf(precision, "2026-03-12") },
          });

          expect(handleChange.mock.lastCall?.[0]).toStrictEqual({
            startDate: inputOf(precision, "2026-03-01"),
            endDate: inputOf(precision, "2026-03-12"),
            preset: "custom",
            from: "2026-03-01T00:00:00+00:00",
            to: precision === "hour" ? "2026-03-12T00:00:00+00:00" : "2026-03-13T00:00:00+00:00",
          });
        },
      );

      it("at day precision without presets, an edit of a value that carries a preset key emits a custom range", () => {
        process.env.TZ = "UTC";
        const handleChange = vi.fn();
        render(
          <DateRangeSelector onChange={handleChange} value={{ startDate: "2026-03-01", endDate: "", preset: "24h" }} />,
        );

        fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-03-05" } });

        expect(handleChange).toHaveBeenCalledWith({
          startDate: "2026-03-01",
          endDate: "2026-03-05",
          preset: "custom",
          from: "2026-03-01T00:00:00+00:00",
          to: "2026-03-06T00:00:00+00:00",
        });
      });

      it.each(configurations)(
        "at %s precision %s, shows the stored bounds of a value whose dates contradict them",
        (precision, _name, presets) => {
          process.env.TZ = "UTC";
          render(
            <DateRangeSelector
              precision={precision}
              presets={presets}
              value={{ ...storedRange(precision), startDate: inputOf(precision, "2026-03-10") }}
            />,
          );

          expect(screen.getByLabelText(startLabel(precision))).toHaveValue(inputOf(precision, "2026-03-01"));
          expect(screen.queryByText("Start date cannot be after end date")).not.toBeInTheDocument();
        },
      );
    });

    describe("the hour caps of a future-disabled range across a DST change", () => {
      it.each([
        ["Europe/Paris", "2026-10-25T01:37:00Z", "2026-10-25T02:00", "2026-10-25T03:00"],
        ["America/New_York", "2026-11-01T06:37:00Z", "2026-11-01T01:00", "2026-11-01T02:00"],
        // The next hour, 02:00 CET, reads back as 02:00 CEST, so the end goes on to 03:00 CET.
        ["Europe/Paris", "2026-10-25T00:37:00Z", "2026-10-25T02:00", "2026-10-25T03:00"],
        ["Australia/Lord_Howe", "2026-04-04T15:00:10Z", "2026-04-05T01:00", "2026-04-05T02:00"],
        ["Australia/Lord_Howe", "2026-10-03T15:36:00Z", "2026-10-04T01:00", "2026-10-04T03:00"],
        // The next hour, the second 03:00, reads back as the first, so the end goes on to 04:00.
        ["Pacific/Chatham", "2026-04-04T14:02:25Z", "2026-04-05T03:00", "2026-04-05T04:00"],
      ])("in %s at %s caps the start at the hour and the end at the next one", (zone, instant, startMax, endMax) => {
        at(zone, instant);
        render(
          <DateRangeSelector
            precision="hour"
            disableFutureDates
            value={{ startDate: "", endDate: "", preset: "custom" }}
          />,
        );

        expect(screen.getByLabelText("Start date and time")).toHaveAttribute("max", startMax);
        expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", endMax);
      });
    });

    it("caps the end at the next hour when no hour mark reads back as itself, under an offset with seconds", () => {
      // Africa/Abidjan kept its local mean time, -00:16:08, until 1912: its hour marks fall at 52 seconds.
      at("Africa/Abidjan", "1890-06-01T12:37:00Z");
      render(
        <DateRangeSelector
          precision="hour"
          disableFutureDates
          value={{ startDate: "", endDate: "", preset: "custom" }}
        />,
      );

      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("max", "1890-06-01T12:00");
      expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", "1890-06-01T13:00");
    });

    it("floors a start typed in the Lord Howe spring gap to the last hour before it", () => {
      process.env.TZ = "Australia/Lord_Howe";
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          precision="hour"
          value={{ startDate: "", endDate: "2026-10-04T05:00", preset: "custom" }}
          onChange={handleChange}
        />,
      );

      fireEvent.change(screen.getByLabelText("Start date and time"), { target: { value: "2026-10-04T02:15" } });

      expect(handleChange).toHaveBeenCalledWith({
        startDate: "2026-10-04T01:00",
        endDate: "2026-10-04T05:00",
        preset: "custom",
        from: "2026-10-04T01:00:00+10:30",
        to: "2026-10-04T05:00:00+11:00",
      });
    });

    it.each([
      ["2026-02-30T10:00", "2026-02-01T10:00", "Start date cannot be after end date"],
      ["2026-02-01T10:00", "2026-02-30T10:00", "Enter a valid date range"],
      ["zzz", "2026-02-01T10:00", "Start date cannot be after end date"],
      ["2026-02-01T10:00", "zzz", "Enter a valid date range"],
      ["2026-02-06", "2026-02-05T10:00", "Start date cannot be after end date"],
      ["2026-02-05T10:00", "2026-02-06", "Enter a valid date range"],
    ])("reports a range from %s to %s that does not resolve: %s", (startDate, endDate, message) => {
      render(<DateRangeSelector precision="hour" value={{ startDate, endDate, preset: "custom" }} />);

      expect(screen.getByText(message)).toBeInTheDocument();
    });

    it("reports a range that the Chatham spring gap empties", () => {
      process.env.TZ = "Pacific/Chatham";
      const value = { startDate: "2026-09-27T03:00", endDate: "2026-09-27T04:00", preset: "custom" } as const;
      render(<DateRangeSelector precision="hour" value={value} />);

      expect(resolveDateRange(value)).toStrictEqual({});
      expect(screen.getByText("End date and time must be after the start")).toBeInTheDocument();
    });

    it("floors a bound only when the user edits one", () => {
      process.env.TZ = "Europe/Paris";
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          precision="hour"
          onChange={handleChange}
          value={{
            startDate: "2026-12-04T14:00",
            endDate: "2026-12-05T14:00",
            preset: "custom",
            from: "2026-12-04T14:37:12+01:00",
            to: "2026-12-05T14:37:12+01:00",
          }}
        />,
      );

      fireEvent.change(screen.getByLabelText("Start date and time"), { target: { value: "2026-12-04T15:20" } });

      expect(handleChange).toHaveBeenCalledWith({
        startDate: "2026-12-04T15:00",
        endDate: "2026-12-05T14:00",
        preset: "custom",
        from: "2026-12-04T15:00:00+01:00",
        to: "2026-12-05T14:37:12+01:00",
      });
    });

    it.each([
      ["an empty range", "2026-12-05T14:30", "2026-12-05T14:00", "End date and time must be after the start"],
      ["a reversed range", "2026-12-05T16:00", "2026-12-05T14:00", "Start date cannot be after end date"],
    ])("shows the error and emits no bounds for %s", (_name, startDate, endDate, message) => {
      process.env.TZ = "Europe/Paris";
      const handleChange = vi.fn();
      const { rerender } = render(
        <DateRangeSelector
          precision="hour"
          onChange={handleChange}
          value={{ startDate: "", endDate, preset: "custom" }}
        />,
      );

      fireEvent.change(screen.getByLabelText("Start date and time"), { target: { value: startDate } });

      expect(handleChange.mock.calls[0]?.[0]).toStrictEqual({
        startDate: `${startDate.slice(0, 13)}:00`,
        endDate,
        preset: "custom",
      });

      rerender(
        <DateRangeSelector
          precision="hour"
          value={{ startDate: `${startDate.slice(0, 13)}:00`, endDate, preset: "custom" }}
        />,
      );
      expect(screen.getByText(message)).toBeInTheDocument();
    });

    it("rounds typed minutes down to the hour and emits [from, to) with the offset", () => {
      process.env.TZ = "Europe/Paris";
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          precision="hour"
          onChange={handleChange}
          value={{ startDate: "", endDate: "2026-12-05T18:00", preset: "custom" }}
        />,
      );

      fireEvent.change(screen.getByLabelText("Start date and time"), { target: { value: "2026-12-05T14:37" } });

      expect(handleChange).toHaveBeenCalledWith({
        startDate: "2026-12-05T14:00",
        endDate: "2026-12-05T18:00",
        preset: "custom",
        from: "2026-12-05T14:00:00+01:00",
        to: "2026-12-05T18:00:00+01:00",
      });
    });

    it("writes the summer offset for a summer range", () => {
      process.env.TZ = "Europe/Paris";
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          precision="hour"
          onChange={handleChange}
          value={{ startDate: "2026-07-05T10:00", endDate: "", preset: "custom" }}
        />,
      );

      fireEvent.change(screen.getByLabelText("End date and time"), { target: { value: "2026-07-05T12:59" } });

      expect(handleChange.mock.calls[0]?.[0]).toMatchObject({
        from: "2026-07-05T10:00:00+02:00",
        to: "2026-07-05T12:00:00+02:00",
      });
    });

    it("drops a bound when its input is cleared", () => {
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          precision="hour"
          onChange={handleChange}
          value={{
            startDate: "2026-12-05T10:00",
            endDate: "2026-12-05T12:00",
            preset: "custom",
            from: "2026-12-05T10:00:00+00:00",
            to: "2026-12-05T12:00:00+00:00",
          }}
        />,
      );

      fireEvent.change(screen.getByLabelText("End date and time"), { target: { value: "" } });

      expect(handleChange.mock.calls[0]?.[0]).toStrictEqual({
        startDate: "2026-12-05T10:00",
        endDate: "",
        preset: "custom",
        from: "2026-12-05T10:00:00+00:00",
      });
    });

    it("steps by the hour", () => {
      render(<DateRangeSelector precision="hour" value={{ startDate: "", endDate: "", preset: "custom" }} />);

      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("step", "3600");
    });

    it("reports a start after the end", () => {
      render(
        <DateRangeSelector
          precision="hour"
          value={{ startDate: "2026-12-05T14:00", endDate: "2026-12-05T10:00", preset: "custom" }}
        />,
      );

      expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
    });

    it("caps the end at the current hour when future dates are disabled", () => {
      at("Europe/Paris", "2026-12-05T13:37:12Z");
      render(
        <DateRangeSelector
          precision="hour"
          disableFutureDates
          value={{ startDate: "", endDate: "", preset: "custom" }}
        />,
      );

      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("max", "2026-12-05T14:00");
      expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", "2026-12-05T15:00");
    });

    it("lets the end reach the next midnight in the last hour of the day", () => {
      at("Europe/Paris", "2026-12-05T22:37:12Z");
      render(
        <DateRangeSelector
          precision="hour"
          disableFutureDates
          value={{ startDate: "", endDate: "", preset: "custom" }}
        />,
      );

      expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", "2026-12-06T00:00");
    });

    it("keeps an earlier maxDate to its last hour when future dates are disabled", () => {
      at("Europe/Paris", "2026-12-05T13:37:12Z");
      render(
        <DateRangeSelector
          precision="hour"
          disableFutureDates
          maxDate="2026-12-01"
          value={{ startDate: "", endDate: "", preset: "custom" }}
        />,
      );

      expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", "2026-12-01T23:00");
    });

    it("turns day bounds into the first and last hour of those days", () => {
      render(
        <DateRangeSelector
          precision="hour"
          minDate="2026-12-01"
          maxDate="2026-12-31"
          value={{ startDate: "", endDate: "", preset: "custom" }}
        />,
      );

      expect(screen.getByLabelText("Start date and time")).toHaveAttribute("min", "2026-12-01T00:00");
      expect(screen.getByLabelText("End date and time")).toHaveAttribute("max", "2026-12-31T23:00");
    });
  });

  describe("presets at day precision", () => {
    it("emits inclusive days, with the next midnight as the exclusive end", () => {
      process.env.TZ = "Europe/Paris";
      const handleChange = vi.fn();
      render(
        <DateRangeSelector
          presets={["24h"]}
          onChange={handleChange}
          value={{ startDate: "2026-03-28", endDate: "", preset: "custom" }}
        />,
      );

      fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-03-29" } });

      expect(handleChange).toHaveBeenCalledWith({
        startDate: "2026-03-28",
        endDate: "2026-03-29",
        preset: "custom",
        from: "2026-03-28T00:00:00+01:00",
        to: "2026-03-30T00:00:00+02:00",
      });
    });
  });

  describe("values without usable bounds", () => {
    const values = [
      { preset: "24h" },
      { preset: "custom" },
      {},
      { preset: "custom", from: "x", to: "y" },
    ] as unknown as DateRange[];

    it.each(
      values.flatMap((value) =>
        (["day", "hour"] as const).flatMap(
          (precision) =>
            [
              [value, precision, true],
              [value, precision, false],
            ] as const,
        ),
      ),
    )("renders %j at %s precision (presets: %s)", (value, precision, withPresets) => {
      expect(() =>
        render(<DateRangeSelector value={value} precision={precision} presets={withPresets ? ["24h"] : []} />),
      ).not.toThrow();
    });
  });

  describe("values that are not strings", () => {
    const from = "2026-12-01T10:00:00+00:00";
    const to = "2026-12-02T10:00:00+00:00";
    const shapes = [
      ["a number", 3],
      ["a boolean", true],
      ["null", null],
      ["an array", ["2026-12-05", "2026-12-06"]],
      ["an object", { a: "1" }],
    ] as const;
    const fields = ["startDate", "endDate", "preset", "from", "to"] as const;
    const cases = fields.flatMap((field) => shapes.map(([name, shape]) => [field, name, shape] as const));
    const renderings = (["day", "hour"] as const).flatMap((precision) => [
      [precision, ["24h"]] as const,
      [precision, []] as const,
    ]);

    it.each(cases)("renders with %s as %s", (field, _name, shape) => {
      const value = { startDate: "2026-12-01", endDate: "2026-12-02", preset: "custom", from, to, [field]: shape };

      for (const [precision, presets] of renderings) {
        const { unmount } = render(
          <DateRangeSelector value={value as unknown as DateRange} precision={precision} presets={[...presets]} />,
        );
        unmount();
      }
    });

    it.each(shapes)("shows %s as a start and an end bound as empty inputs", (_name, shape) => {
      const value = { startDate: shape, endDate: shape } as unknown as DateRange;

      render(<DateRangeSelector value={value} startDatePlaceholder="From" endDatePlaceholder="To" />);

      expect(screen.getByLabelText("From")).toHaveValue("");
      expect(screen.getByLabelText("To")).toHaveValue("");
    });

    it.each([
      ["null", null],
      ["a string", "2026-12-05"],
      ["a number", 3],
      ["an array", []],
    ])("renders with %s as the whole value", (_name, value) => {
      render(<DateRangeSelector value={value as unknown as DateRange} startDatePlaceholder="From" />);

      expect(screen.getByLabelText("From")).toHaveValue("");
    });

    it("keeps the other bound when one is not a string", () => {
      const value = { startDate: "2026-12-01", endDate: ["2026-12-05"] } as unknown as DateRange;

      render(<DateRangeSelector value={value} startDatePlaceholder="From" endDatePlaceholder="To" />);

      expect(screen.getByLabelText("From")).toHaveValue("2026-12-01");
      expect(screen.getByLabelText("To")).toHaveValue("");
    });

    it("does not emit a field that is not a string back", () => {
      const onChange = vi.fn();
      const value = { startDate: "", endDate: "", preset: 3, from: true, to: {} } as unknown as DateRange;
      render(<DateRangeSelector value={value} onChange={onChange} startDatePlaceholder="From" />);

      fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });

      expect(onChange).toHaveBeenCalledWith({ startDate: "2026-12-01", endDate: "" });
    });

    it("reads a non-empty array as the whole value as {}, without its index keys", () => {
      const onChange = vi.fn();
      const value = ["2026-12-05", "2026-12-06"] as unknown as DateRange;
      render(<DateRangeSelector value={value} onChange={onChange} startDatePlaceholder="From" />);

      fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });

      expect(onChange).toHaveBeenCalledWith({ startDate: "2026-12-01", endDate: "" });
    });

    it("reads each of the five fields once", () => {
      const reads: string[] = [];
      const value = {};
      for (const field of ["startDate", "endDate", "preset", "from", "to"]) {
        Object.defineProperty(value, field, {
          enumerable: true,
          get: () => {
            reads.push(field);
            return reads.filter((read) => read === field).length === 1 ? "2026-12-01" : 3;
          },
        });
      }

      expect(() => renderToStaticMarkup(<DateRangeSelector value={value as DateRange} />)).not.toThrow();

      expect([...reads].sort()).toStrictEqual(["endDate", "from", "preset", "startDate", "to"]);
    });
  });

  describe("keys other than the five fields", () => {
    const changeFrom = (value: unknown) => {
      const onChange = vi.fn();
      render(<DateRangeSelector value={value as DateRange} onChange={onChange} startDatePlaceholder="From" />);
      fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });
      return onChange;
    };

    it("passes them through to onChange", () => {
      expect(changeFrom({ startDate: "", endDate: "", extra: "kept" })).toHaveBeenCalledWith({
        startDate: "2026-12-01",
        endDate: "",
        extra: "kept",
      });
    });

    it("drops an own __proto__ key and leaves the prototype alone", () => {
      const emitted = changeFrom(JSON.parse('{"startDate":"","endDate":"","__proto__":{"polluted":true},"extra":1}'))
        .mock.calls[0]?.[0];

      expect(Object.hasOwn(emitted, "__proto__")).toBe(false);
      expect(Object.getPrototypeOf(emitted)).toBe(Object.prototype);
      expect(emitted).toStrictEqual({ startDate: "2026-12-01", endDate: "", extra: 1 });
    });

    it("reads an object without a prototype", () => {
      const value = Object.assign(Object.create(null), { startDate: "", endDate: "", extra: 1 });

      expect(changeFrom(value)).toHaveBeenCalledWith({ startDate: "2026-12-01", endDate: "", extra: 1 });
    });

    it("reads a frozen object", () => {
      const value = Object.freeze({ startDate: "", endDate: "", extra: 1 });

      expect(changeFrom(value)).toHaveBeenCalledWith({ startDate: "2026-12-01", endDate: "", extra: 1 });
    });
  });
});

describe("DateRangeSelector bar and labelled inputs", () => {
  const names = () => screen.queryAllByRole("button").map((button) => button.textContent);
  const props = (value: unknown) => value as DatePresetKey[];

  describe("visible labels", () => {
    const custom = { startDate: "", endDate: "", preset: "custom" as const };

    it.each([
      ["hour precision", { precision: "hour" as const }, ["Start date and time", "End date and time"]],
      [
        "hour precision without presets",
        { precision: "hour" as const, presets: [] },
        ["Start date and time", "End date and time"],
      ],
      ["day precision with presets", { presets: ["24h" as const] }, ["Start date", "End date"]],
    ])("labels both inputs at %s", (_name, extra, labels) => {
      const { container } = render(<DateRangeSelector value={custom} {...extra} />);

      expect([...container.querySelectorAll("label")].map((label) => label.textContent?.trim())).toEqual(labels);
      for (const label of labels) {
        expect(screen.getByLabelText(label)).toBeInstanceOf(HTMLInputElement);
      }
    });

    it("draws no label at day precision without presets", () => {
      const { container } = render(<DateRangeSelector />);

      expect(container.querySelectorAll("label")).toHaveLength(0);
    });

    it("takes a given placeholder as the label", () => {
      render(<DateRangeSelector precision="hour" presets={[]} startDatePlaceholder="From" />);

      expect(screen.getByLabelText("From")).toBeInstanceOf(HTMLInputElement);
    });

    it.each([null, "", "   ", 3])("falls back to the default label for a placeholder of %j", (placeholder) => {
      render(<DateRangeSelector precision="hour" presets={[]} startDatePlaceholder={placeholder as string} />);

      expect(screen.getByLabelText("Start date and time")).toBeInstanceOf(HTMLInputElement);
    });

    it("draws Lydia's calendar icon once on each hour input", () => {
      const { container } = render(<DateRangeSelector precision="hour" presets={[]} />);

      expect(container.querySelectorAll("input + div > svg[aria-hidden]")).toHaveLength(2);
      for (const input of container.querySelectorAll("input")) {
        expect(input).toHaveClass("calendar-icon-right");
      }
    });
  });

  describe("presets prop", () => {
    const all = ["1 h", "24 h", "7 d", "30 d", "Custom"];

    it.each([undefined, null, "24h", "", 3, {}])("reads %j as missing", (presets) => {
      const { unmount } = render(<DateRangeSelector precision="hour" presets={props(presets)} />);
      expect(names()).toEqual(all);
      unmount();

      render(<DateRangeSelector presets={props(presets)} />);
      expect(names()).toEqual([]);
    });

    it("leaves unknown entries out", () => {
      render(<DateRangeSelector presets={props(["99y", null, 3, "", "7d"])} />);

      expect(names()).toEqual(["7 d", "Custom"]);
    });

    it("shows no bar when no entry is known", () => {
      render(<DateRangeSelector precision="hour" presets={props(["99y"])} />);

      expect(names()).toEqual([]);
    });

    it("offers a range listed twice, or seven entries, once each", () => {
      render(<DateRangeSelector presets={["24h", "24h", "1h", "7d", "30d", "1h", "7d"]} />);

      expect(names()).toEqual(["24 h", "1 h", "7 d", "30 d", "Custom"]);
    });
  });

  it.each([null, "", "minute", 3])("reads a precision of %j as day", (precision) => {
    const handleChange = vi.fn();
    render(<DateRangeSelector precision={precision as "day"} onChange={handleChange} />);

    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-05" } });

    expect(screen.getByLabelText("Start date")).toHaveAttribute("type", "date");
    expect(handleChange).toHaveBeenCalledWith({ startDate: "2026-12-05", endDate: "" });
  });

  it("keeps the toggles apart for the keyboard: Tab moves, only Enter or Space picks", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(<DateRangeSelector precision="hour" onChange={handleChange} />);

    await user.tab();
    expect(screen.getByRole("button", { name: "1 h" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    await user.tab();
    expect(screen.getByRole("button", { name: "24 h" })).toHaveFocus();
    expect(handleChange).not.toHaveBeenCalled();

    await user.keyboard(" ");
    expect(handleChange).toHaveBeenCalledWith(expect.objectContaining({ preset: "24h" }));
  });
});

describe("DateRangeSelector shows the range that applies", () => {
  const originalTimeZone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTimeZone;
  });

  const custom = (startDate: string, endDate: string, from: string, to: string): DateRange => ({
    startDate,
    endDate,
    preset: "custom",
    from,
    to,
  });
  // 08:00 on 21 December to 18:00 on the 22nd, picked in Paris and stored with all five fields.
  const paris = custom(
    "2026-12-21T08:00",
    "2026-12-22T18:00",
    "2026-12-21T08:00:00+01:00",
    "2026-12-22T18:00:00+01:00",
  );

  /** A consumer that keeps the value and gives back every change, in a zone set before the first render. */
  const open = (zone: string, initial: DateRange, props: Partial<ComponentProps<typeof DateRangeSelector>> = {}) => {
    process.env.TZ = zone;
    const spy = vi.fn<(range: DateRange) => void>();
    const Consumer = () => {
      const [range, setRange] = useState(initial);
      return (
        <DateRangeSelector
          precision="hour"
          {...props}
          value={range}
          onChange={(next) => {
            spy(next);
            setRange(next);
          }}
        />
      );
    };
    render(<Consumer />);
    return () => spy.mock.lastCall?.[0] as DateRange;
  };
  const start = () => screen.getByLabelText(/^Start date/);
  const end = () => screen.getByLabelText(/^End date/);
  const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
  const instant = (bound: string | undefined) => new Date(bound ?? "").getTime();
  const noError = () => expect(screen.queryByText(/after|valid date range/)).not.toBeInTheDocument();

  it("shows the five fields of the viewer's own zone as stored", () => {
    open("Europe/Paris", paris);

    expect(start()).toHaveValue(paris.startDate);
    expect(end()).toHaveValue(paris.endDate);
  });

  it.each([
    ["all five fields", paris],
    ["from and to alone", { ...paris, startDate: "", endDate: "" }],
    ["no preset", { ...paris, preset: undefined }],
  ])("shows the instants of %s in another zone", (_name, stored) => {
    open("America/New_York", stored);

    expect(start()).toHaveValue("2026-12-21T02:00");
    expect(end()).toHaveValue("2026-12-22T12:00");
    noError();
  });

  it("does not move the start when the end is edited in another zone, nor the end when the start is", () => {
    const last = open("America/New_York", paris);

    type(end(), "2026-12-22T15:00");
    expect(instant(last().from)).toBe(instant(paris.from));
    expect(last().to).toBe("2026-12-22T15:00:00-05:00");
    expect(start()).toHaveValue("2026-12-21T02:00");

    type(start(), "2026-12-21T04:00");
    expect(last().from).toBe("2026-12-21T04:00:00-05:00");
    expect(last().to).toBe("2026-12-22T15:00:00-05:00");
    expect(start()).toHaveValue("2026-12-21T04:00");
    expect(end()).toHaveValue("2026-12-22T15:00");
  });

  it("keeps the minutes of the bound left untouched, through ten edits", () => {
    const from = "2026-12-21T08:37:12+01:00";
    const last = open("Europe/Paris", { ...paris, startDate: "", endDate: "", from });

    for (let hour = 10; hour < 20; hour++) {
      type(end(), `2026-12-22T${hour}:00`);
      expect(last().from).toBe(from);
      expect(last().to).toBe(`2026-12-22T${hour}:00:00+01:00`);
    }
    expect(start()).toHaveValue("2026-12-21T08:00");
  });

  it("applies the hour left untouched when the edited bound is typed within it", () => {
    const last = open("Europe/Paris", { ...paris, from: "2026-12-21T08:37:00+01:00" });

    type(end(), "2026-12-21T09:00");
    expect(last()).toMatchObject({ from: "2026-12-21T08:37:00+01:00", to: "2026-12-21T09:00:00+01:00" });
    noError();
  });

  it("emits no bounds and shows the error for an end typed before the start, then recovers", () => {
    const last = open("America/New_York", paris);

    type(end(), "2026-12-21T01:00");
    expect(last()).toEqual({ startDate: "2026-12-21T02:00", endDate: "2026-12-21T01:00", preset: "custom" });
    expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();

    type(end(), "2026-12-21T05:00");
    expect(last()).toMatchObject({ from: "2026-12-21T02:00:00-05:00", to: "2026-12-21T05:00:00-05:00" });
  });

  it("leaves a year of five digits in the input, without bounds", () => {
    const last = open("Europe/Paris", paris, { precision: "day" });

    type(end(), "20265-12-22");
    expect(end()).toHaveValue("20265-12-22");
    expect(last()).toEqual({ startDate: "2026-12-21", endDate: "20265-12-22", preset: "custom" });
  });

  it.each([
    ["start", start, "from"],
    ["end", end, "to"],
  ] as const)("shows the other bound's instant once the %s is emptied", (_name, input, emptied) => {
    const last = open("America/New_York", paris);

    type(input(), "");
    const kept = emptied === "from" ? "to" : "from";
    expect(last()[emptied]).toBeUndefined();
    expect(instant(last()[kept])).toBe(instant(paris[kept]));
    expect(input()).toHaveValue("");
  });

  it.each([
    // The night Paris leaves summer time, stored there: 02:30 happens twice.
    ["America/New_York", "2026-10-25T02:30:00+02:00", "2026-10-25T02:30:00+01:00"],
    // The night New York leaves summer time, stored there: 01:30 happens twice.
    ["Europe/Paris", "2026-11-01T01:30:00-04:00", "2026-11-01T01:30:00-05:00"],
    // The nights each zone enters summer time, seen from the other one.
    ["America/New_York", "2026-03-29T01:30:00+01:00", "2026-03-29T03:30:00+02:00"],
    ["Europe/Paris", "2026-03-08T01:30:00-05:00", "2026-03-08T03:30:00-04:00"],
    // And seen from the zone that is changing.
    ["Europe/Paris", "2026-10-25T02:30:00+02:00", "2026-10-25T02:30:00+01:00"],
    ["America/New_York", "2026-11-01T01:30:00-04:00", "2026-11-01T01:30:00-05:00"],
  ])("in %s, keeps the instant of the untouched bound of a daylight saving night, %s to %s", (zone, from, to) => {
    const stored = custom("", "", from, to);
    const later = localToday(new Date(instant(to) + 3 * 86_400_000));
    const earlier = localToday(new Date(instant(from) - 3 * 86_400_000));
    const last = open(zone, stored);
    noError();

    type(end(), `${later}T12:00`);
    expect(instant(last().from)).toBe(instant(from));

    type(start(), `${earlier}T12:00`);
    expect(instant(last().to)).toBeGreaterThan(instant(to));
    expect(end()).toHaveValue(`${later}T12:00`);
  });

  it.each([
    ["with", { presets: ["24h" as const] }],
    ["without", {}],
  ])("shows the days that apply of a day range stored in another zone, %s presets", (_name, extra) => {
    const stored = custom("2026-03-01", "2026-03-05", "2026-03-01T00:00:00+01:00", "2026-03-06T00:00:00+01:00");
    const last = open("America/New_York", stored, { precision: "day", ...extra });

    expect(start()).toHaveValue("2026-02-28");
    expect(end()).toHaveValue("2026-03-05");

    type(end(), "2026-03-08");
    expect(instant(last().from)).toBe(instant(stored.from));
    expect(last()).toMatchObject({ startDate: "2026-02-28", to: "2026-03-09T00:00:00-04:00" });
  });

  describe("a year typed key by key", () => {
    // What an input reports as 2025 is typed over 2026.
    const years = ["0002", "0020", "0202", "2025"];
    const ranges = {
      day: custom("2026-12-21", "2026-12-22", "2026-12-21T00:00:00+01:00", "2026-12-23T00:00:00+01:00"),
      hour: custom("2026-12-21T09:00", "2026-12-22T17:00", "2026-12-21T09:00:00+01:00", "2026-12-22T17:00:00+01:00"),
    };
    const consumers: Record<string, (range: DateRange) => DateRange> = {
      "every field": (range) => range,
      // As "Keeping the time filter" does in `TransactionsListPage.mdx`.
      "the bounds, else the dates": ({ from, to, ...dates }) =>
        from && to ? ({ preset: "custom", from, to } as DateRange) : dates,
      "the dates alone": ({ startDate, endDate }) => ({ startDate, endDate }),
    };
    const invalid = "Enter a valid date range";
    const reversed = "Start date cannot be after end date";
    const cases = (["day", "hour"] as const).flatMap((precision) =>
      Object.keys(consumers).flatMap((consumer) => [
        { precision, consumer, field: "startDate" as const, errors: [invalid, invalid, "", ""] },
        { precision, consumer, field: "endDate" as const, errors: [reversed, reversed, reversed, reversed] },
      ]),
    );
    const transactions = ["2025-12-22T12:00:00+01:00", "2026-12-21T12:00:00+01:00", "2027-01-01T12:00:00+01:00"].map(
      (timestamp) => ({ id: timestamp.slice(0, 4), timestamp }) as Transaction,
    );

    it.each(cases)("$field at $precision precision, stored as $consumer", ({ precision, consumer, field, errors }) => {
      process.env.TZ = "Europe/Paris";
      // An unusable range is reported there.
      vi.spyOn(console, "error").mockImplementation(() => {});
      const stored = ranges[precision];
      const store = consumers[consumer]!;
      let emitted = stored;
      const Consumer = () => {
        const [range, setRange] = useState(store(stored));
        const handleChange = (next: DateRange) => {
          emitted = next;
          setRange(store(next));
        };
        return <DateRangeSelector precision={precision} presets={["24h"]} value={range} onChange={handleChange} />;
      };
      render(<Consumer />);

      for (const [index, year] of years.entries()) {
        const typed = { ...stored, [field]: stored[field].replace("2026", year) };
        type(field === "startDate" ? start() : end(), typed[field]);

        expect(start()).toHaveValue(typed.startDate);
        expect(end()).toHaveValue(typed.endDate);
        expect(screen.queryByText(/after|valid date range/)?.textContent ?? "").toBe(errors[index]);
        const complete = year === "2025" && field === "startDate";
        const { startDate, endDate, preset } = typed;
        expect(emitted).toEqual(
          complete ? { ...typed, from: stored.from?.replace("2026", year) } : { startDate, endDate, preset }, // half typed, or an end before the start
        );
        const matched = filterTransactions(transactions, { filters: { time: { ...store(emitted) } } });
        expect(matched.map(({ id }) => id)).toEqual(complete ? ["2025", "2026"] : []);
      }
    });

    it.each(["day", "hour"] as const)(
      "emits no bounds while the other input holds a half-typed year, %s",
      (precision) => {
        const stored = ranges[precision];
        const last = open("Europe/Paris", stored, { precision });
        const halfTyped = (date: string) => date.replace("2026", "0202");

        type(start(), halfTyped(stored.startDate));
        type(end(), stored.endDate.replace("-22", "-25"));
        expect(last()).toEqual({
          startDate: halfTyped(stored.startDate),
          endDate: stored.endDate.replace("-22", "-25"),
          preset: "custom",
        });

        type(end(), halfTyped(stored.endDate));
        type(start(), "");
        expect(last()).toEqual({ startDate: "", endDate: halfTyped(stored.endDate), preset: "custom" });
      },
    );
  });

  it.each(["2026-12-05T10:00", ""])("shows the typed dates, %j first, beside a preset key", (startDate) => {
    open("Europe/Paris", { ...paris, startDate, endDate: "2026-12-05T12:00", preset: "24h" }, { presets: [] });

    expect(start()).toHaveValue(startDate);
    expect(end()).toHaveValue("2026-12-05T12:00");
  });

  describe("a range stored at the other precision", () => {
    const days = { startDate: "2026-03-01", endDate: "2026-03-05" };
    const hours = { startDate: "2026-03-01T14:00", endDate: "2026-03-05T09:00" };

    it.each([
      ["as typed", { ...days }, undefined],
      ["as a custom range", { ...days, preset: "custom" as const }, undefined],
      ["without presets", { ...days }, [] as DatePresetKey[]],
    ])("shows stored days at hour precision, %s, and an edit gives a range", (_name, stored, presets) => {
      const last = open("Europe/Paris", stored, presets ? { presets } : {});

      expect(start()).toHaveValue("2026-03-01T00:00");
      expect(end()).toHaveValue("2026-03-06T00:00");

      type(end(), "2026-03-04T12:00");
      expect(last()).toEqual({
        startDate: "2026-03-01T00:00",
        endDate: "2026-03-04T12:00",
        preset: "custom",
        from: "2026-03-01T00:00:00+01:00",
        to: "2026-03-04T12:00:00+01:00",
      });
    });

    it("shows stored hours as days at day precision, and an edit gives a day range", () => {
      const last = open("Europe/Paris", hours, { precision: "day" });

      expect(start()).toHaveValue("2026-03-01");
      expect(end()).toHaveValue("2026-03-05");

      type(end(), "2026-03-08");
      expect(last()).toEqual({ startDate: "2026-03-01", endDate: "2026-03-08" });
    });

    it("ends a day range on the day before a midnight end", () => {
      open("Europe/Paris", { startDate: "2026-03-01T00:00", endDate: "2026-03-05T00:00" }, { precision: "day" });

      expect(end()).toHaveValue("2026-03-04");
    });

    it("keeps the error of a reversed range", () => {
      open("Europe/Paris", { startDate: "2026-03-05", endDate: "2026-03-01" });

      expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
    });

    it("converts a single stored bound", () => {
      open("Europe/Paris", { startDate: "", endDate: "2026-03-05" });

      expect(start()).toHaveValue("");
      expect(end()).toHaveValue("2026-03-06T00:00");
    });
  });
});
