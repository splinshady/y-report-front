import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { ShiftSwitch } from "./shift-switch";

function Harness() {
  const [shift, setShift] = useState<"day" | "night">("day");
  return <ShiftSwitch value={shift} onChange={setShift} dayLabel="День" nightLabel="Ночь" />;
}

describe("ShiftSwitch", () => {
  it("ставит ночь переключателем и показывает подписи по сторонам", () => {
    render(<Harness />);

    expect(screen.getByText("День")).toBeTruthy();
    expect(screen.getByText("Ночь")).toBeTruthy();
    const control = screen.getByRole("switch", { name: "День / Ночь" });
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(control.closest("div")?.className).toContain("min-h-touch");

    fireEvent.click(control);
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });
});
