import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TransactionsExplorerSidebar } from "../../Elements/Transactions/TransactionsExplorerSidebar";
import { AlertsPage } from "../../Pages/Alerts/AlertsPage";
import { sampleAlerts } from "../../Pages/Alerts/AlertsPage.samples";
import { FacetResetLink } from "../Facets/FacetResetLink";
import { JsonTreeView } from "../Formatter/JsonTreeView";
import { Select } from "../Inputs/Select";
import { Menu } from "../Menu";

/** Buttons added or changed since v0.10.0 must not submit a form they sit in: no `type` means `submit`. */
const inForm = (children: ReactNode) => {
  const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
  render(<form onSubmit={onSubmit}>{children}</form>);
  return onSubmit;
};

const everyButtonIsNonSubmitting = () => {
  const buttons = Array.from(document.querySelectorAll("button"));
  expect(buttons.length).toBeGreaterThan(0);
  expect(buttons.filter((button) => button.type !== "button")).toEqual([]);
};

describe("buttons inside a form", () => {
  it("AlertsPage row buttons", async () => {
    const onSelectAlert = vi.fn();
    const onSubmit = inForm(<AlertsPage alerts={sampleAlerts} onSelectAlert={onSelectAlert} />);
    await userEvent.click(screen.getByRole("button", { name: sampleAlerts[0]!.name }));
    expect(onSelectAlert).toHaveBeenCalledWith(sampleAlerts[0]!.id);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("TransactionsExplorerSidebar row and toggle buttons", async () => {
    const onSubmit = inForm(
      <TransactionsExplorerSidebar
        endpoints={[
          { apiName: "users-api", segments: ["users"], count: 2 },
          { apiName: "users-api", segments: ["users", "profile"], count: 1 },
        ]}
      />,
    );
    everyButtonIsNonSubmitting();
    for (const button of screen.getAllByRole("button")) {
      await userEvent.click(button);
    }
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("FacetResetLink", async () => {
    const onReset = vi.fn();
    const onSubmit = inForm(
      <FacetResetLink title="Filter" onReset={onReset}>
        reset
      </FacetResetLink>,
    );
    await userEvent.click(screen.getByRole("button", { name: /reset filter/i }));
    expect(onReset).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("JsonTreeView toggles", async () => {
    const onSubmit = inForm(<JsonTreeView data={{ a: { b: 1 }, list: [1, 2] }} initiallyExpanded={false} />);
    for (const button of screen.getAllByRole("button")) {
      await userEvent.click(button);
    }
    everyButtonIsNonSubmitting();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Menu trigger and items, as Headless UI renders them", async () => {
    const onClick = vi.fn();
    const onSubmit = inForm(<Menu trigger="Actions" items={[{ label: "Rename", onClick }]} />);
    const trigger = screen.getByRole("button", { name: "Actions" });
    expect(trigger).toHaveAttribute("type", "button");
    await userEvent.click(trigger);
    const item = await screen.findByRole("menuitem", { name: "Rename" });
    expect(item).toHaveAttribute("type", "button");
    await userEvent.click(item);
    expect(onClick).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("Select trigger, as Headless UI renders it", async () => {
    const onChange = vi.fn();
    const onSubmit = inForm(
      <Select
        label="State"
        options={[
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ]}
        value="a"
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole("button", { name: /State/ });
    expect(trigger).toHaveAttribute("type", "button");
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "B" }));
    expect(onChange).toHaveBeenCalledWith("b");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
