import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InsightsCatalogue } from "@/components/insights/InsightsCatalogue";
import { insightFeatures } from "@/lib/insights/registry";

describe("InsightsCatalogue", () => {
  it("renders workbenches and filters by category and chain", () => {
    render(<InsightsCatalogue />);

    expect(screen.getByRole("search", { name: /filter research workbenches/i })).toBeTruthy();
    expect(screen.getByRole("listbox", { name: /research workbenches/i })).toBeTruthy();
    expect(screen.getByText(insightFeatures[0].title)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/^category$/i), { target: { value: "Bridges" } });
    const afterCategory = screen.getByRole("listbox");
    expect(within(afterCategory).getByText(/cctp transfer tracker/i)).toBeTruthy();
    expect(within(afterCategory).queryByText(insightFeatures.find((f) => f.category !== "Bridges")!.title)).toBeNull();

    fireEvent.change(screen.getByLabelText(/^chain family$/i), { target: { value: "evm" } });
    expect(screen.getByText(/no workbenches match/i)).toBeTruthy();
  });

  it("supports keyboard selection of a result", () => {
    render(<InsightsCatalogue />);
    const listbox = screen.getByRole("listbox", { name: /research workbenches/i });
    listbox.focus();
    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    const options = within(listbox).getAllByRole("option");
    expect(options[0].getAttribute("aria-selected")).toBe("false");
    expect(options[1].getAttribute("aria-selected")).toBe("true");
  });
});
